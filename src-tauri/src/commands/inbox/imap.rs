// src-tauri/src/commands/inbox/imap.rs
//
// Minimal async IMAP-over-TLS client for Custom IMAP/SMTP and Gmail App Password mailboxes.
// Uses tokio-rustls + webpki-roots (no OpenSSL / native cert dependencies).

use rustls::pki_types::ServerName;
use std::collections::HashSet;
use std::sync::Arc;
use tokio::io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader};
use tokio::net::TcpStream;
use tokio_rustls::client::TlsStream;
use tokio_rustls::TlsConnector;

pub struct ImapFetchedMessage {
    pub uid: String,
    pub is_read: bool,
    pub raw_eml: Vec<u8>,
}

fn imap_quote(s: &str) -> String {
    let escaped = s.replace('\\', "\\\\").replace('"', "\\\"");
    format!("\"{escaped}\"")
}

async fn connect_imap_tls(host: &str, port: u16) -> Result<BufReader<TlsStream<TcpStream>>, String> {
    let addr = format!("{host}:{port}");
    let tcp = tokio::time::timeout(
        std::time::Duration::from_secs(12),
        TcpStream::connect(&addr),
    )
    .await
    .map_err(|_| format!("Timed out connecting to IMAP server {addr}"))?
    .map_err(|e| format!("Failed to connect to IMAP server {addr}: {e}"))?;

    let mut root_store = rustls::RootCertStore::empty();
    root_store.extend(webpki_roots::TLS_SERVER_ROOTS.iter().cloned());

    let provider = Arc::new(rustls::crypto::ring::default_provider());
    let config = rustls::ClientConfig::builder_with_provider(provider)
        .with_safe_default_protocol_versions()
        .map_err(|e| format!("TLS version setup error: {e}"))?
        .with_root_certificates(root_store)
        .with_no_client_auth();

    let connector = TlsConnector::from(Arc::new(config));
    let server_name = ServerName::try_from(host.to_string())
        .map_err(|_| format!("Invalid IMAP hostname '{host}'"))?;

    let tls = tokio::time::timeout(
        std::time::Duration::from_secs(12),
        connector.connect(server_name, tcp),
    )
    .await
    .map_err(|_| format!("TLS handshake timed out for {addr}"))?
    .map_err(|e| format!("TLS handshake failed for {addr}: {e}"))?;

    let mut reader = BufReader::new(tls);
    // Consume initial untagged server greeting (* OK ...)
    let mut greeting = String::new();
    read_line_crlf(&mut reader, &mut greeting).await?;
    if greeting.trim_start().starts_with("* BYE") {
        return Err(format!("IMAP server closed connection: {}", greeting.trim()));
    }
    Ok(reader)
}

async fn read_line_crlf(
    reader: &mut BufReader<TlsStream<TcpStream>>,
    buf: &mut String,
) -> Result<usize, String> {
    buf.clear();
    tokio::time::timeout(
        std::time::Duration::from_secs(20),
        reader.read_line(buf),
    )
    .await
    .map_err(|_| "IMAP read timed out".to_string())?
    .map_err(|e| format!("IMAP read error: {e}"))
}

fn parse_literal_size(line: &str) -> Option<usize> {
    let trimmed = line.trim_end_matches(&['\r', '\n'][..]);
    if !trimmed.ends_with('}') {
        return None;
    }
    let open = trimmed.rfind('{')?;
    trimmed[open + 1..trimmed.len() - 1].trim().parse::<usize>().ok()
}

struct ImapCommandResponse {
    lines: Vec<String>,
    literals: Vec<Vec<u8>>,
}

async fn run_imap_cmd(
    stream: &mut BufReader<TlsStream<TcpStream>>,
    tag: &str,
    cmd: &str,
) -> Result<ImapCommandResponse, String> {
    let wire = format!("{tag} {cmd}\r\n");
    stream
        .get_mut()
        .write_all(wire.as_bytes())
        .await
        .map_err(|e| format!("IMAP write failed: {e}"))?;
    stream
        .get_mut()
        .flush()
        .await
        .map_err(|e| format!("IMAP flush failed: {e}"))?;

    let mut lines = Vec::new();
    let mut literals = Vec::new();
    let mut line = String::new();

    loop {
        let n = read_line_crlf(stream, &mut line).await?;
        if n == 0 {
            return Err("IMAP server disconnected unexpectedly".to_string());
        }

        if let Some(lit_len) = parse_literal_size(&line) {
            // Cap single literal at 15 MiB to protect memory
            if lit_len > 15 * 1024 * 1024 {
                return Err(format!("IMAP message exceeds 15 MiB sync limit ({lit_len} bytes)"));
            }
            lines.push(line.trim_end().to_string());
            let mut raw = vec![0u8; lit_len];
            tokio::time::timeout(
                std::time::Duration::from_secs(30),
                stream.read_exact(&mut raw),
            )
            .await
            .map_err(|_| "IMAP literal read timed out".to_string())?
            .map_err(|e| format!("IMAP literal read failed: {e}"))?;
            literals.push(raw);

            // Read trailing line up to CRLF after literal (e.g. ")" )
            let mut tail = String::new();
            let _ = read_line_crlf(stream, &mut tail).await?;
            lines.push(tail.trim_end().to_string());
            continue;
        }

        let trimmed = line.trim_end().to_string();
        if let Some(rest) = trimmed.strip_prefix(tag) {
            let status_line = rest.trim_start();
            if status_line.starts_with("OK") {
                return Ok(ImapCommandResponse { lines, literals });
            }
            return Err(format!("IMAP {tag} failed: {trimmed}"));
        }
        lines.push(trimmed);
    }
}

pub async fn verify_imap_login(
    host: &str,
    port: u16,
    username: &str,
    password: &str,
) -> Result<(), String> {
    let mut stream = connect_imap_tls(host.trim(), port).await?;
    let login_cmd = format!("LOGIN {} {}", imap_quote(username.trim()), imap_quote(password));
    run_imap_cmd(&mut stream, "A1", &login_cmd).await?;
    run_imap_cmd(&mut stream, "A2", "SELECT INBOX").await?;
    let _ = run_imap_cmd(&mut stream, "A3", "LOGOUT").await;
    Ok(())
}

pub async fn fetch_recent_imap_messages(
    host: &str,
    port: u16,
    username: &str,
    password: &str,
    known_uids: &HashSet<String>,
    limit: usize,
) -> Result<Vec<ImapFetchedMessage>, String> {
    let mut stream = connect_imap_tls(host.trim(), port).await?;
    let login_cmd = format!("LOGIN {} {}", imap_quote(username.trim()), imap_quote(password));
    run_imap_cmd(&mut stream, "A1", &login_cmd).await?;
    run_imap_cmd(&mut stream, "A2", "SELECT INBOX").await?;

    let search_res = run_imap_cmd(&mut stream, "A3", "UID SEARCH ALL").await?;
    let mut uids: Vec<String> = Vec::new();
    for line in &search_res.lines {
        if let Some(rest) = line.strip_prefix("* SEARCH") {
            for tok in rest.split_whitespace() {
                if tok.chars().all(|c| c.is_ascii_digit()) {
                    uids.push(tok.to_string());
                }
            }
        }
    }

    // Check newest `limit` UIDs, skipping any already synced
    let to_fetch: Vec<String> = uids
        .into_iter()
        .rev()
        .take(limit)
        .filter(|u| !known_uids.contains(u))
        .collect();

    let mut fetched = Vec::new();
    let mut seq = 4usize;
    for uid in to_fetch {
        let tag = format!("A{seq}");
        seq += 1;
        let cmd = format!("UID FETCH {uid} (FLAGS BODY.PEEK[])");
        match run_imap_cmd(&mut stream, &tag, &cmd).await {
            Ok(resp) => {
                let is_seen = resp
                    .lines
                    .iter()
                    .any(|l| l.contains("\\Seen"));
                if let Some(raw_eml) = resp.literals.into_iter().next() {
                    fetched.push(ImapFetchedMessage {
                        uid,
                        is_read: is_seen,
                        raw_eml,
                    });
                }
            }
            Err(e) => {
                eprintln!("[imap] UID FETCH {uid} error: {e}");
            }
        }
    }

    let _ = run_imap_cmd(&mut stream, &format!("A{seq}"), "LOGOUT").await;
    Ok(fetched)
}
