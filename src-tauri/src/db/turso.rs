// src/db/turso.rs
// Turso HTTP API client — replaces libsql for the CentralDB remote connection.
//
// WHY: libsql's internal HTTP client uses rustls-native-certs which fails on iOS
// ("no valid native root CA certificates found"). reqwest with rustls-tls uses
// bundled webpki-roots (Mozilla CA bundle) and works everywhere including iOS.
//
// API: https://docs.turso.tech/sdk/http/reference

use anyhow::{anyhow, Result};
use serde_json::{json, Value};

// ── Connection ────────────────────────────────────────────────────────────────

#[derive(Clone)]
pub struct TursoConn {
    pipeline_url: String,
    auth_header: String,
    client: reqwest::Client,
}

impl TursoConn {
    pub fn new(url: &str, token: &str) -> Self {
        Self {
            pipeline_url: format!("{}/v2/pipeline", url),
            auth_header: format!("Bearer {}", token),
            client: reqwest::Client::new(),
        }
    }

    pub async fn query(&self, sql: &str, params: Vec<TursoParam>) -> Result<TursoRows> {
        let args: Vec<Value> = params.iter().map(|p| p.to_json()).collect();
        let body = json!({
            "requests": [
                {
                    "type": "execute",
                    "stmt": { "sql": sql, "args": args }
                },
                { "type": "close" }
            ]
        });

        let resp: Value = self
            .client
            .post(&self.pipeline_url)
            .header("Authorization", &self.auth_header)
            .json(&body)
            .send()
            .await
            .map_err(|e| anyhow!("Turso HTTP request failed: {}", e))?
            .json()
            .await
            .map_err(|e| anyhow!("Turso response parse failed: {}", e))?;

        // Check for error
        let first = &resp["results"][0];
        if first["type"] == "error" {
            let msg = first["error"]["message"]
                .as_str()
                .unwrap_or("unknown Turso error");
            return Err(anyhow!("Turso query error: {}", msg));
        }

        let result = &first["response"]["result"];
        let raw_rows = result["rows"].as_array().cloned().unwrap_or_default();

        let rows: Vec<TursoRow> = raw_rows
            .iter()
            .map(|row| {
                let cells = row.as_array().map(|a| a.as_slice()).unwrap_or(&[]);
                TursoRow {
                    cells: cells.iter().map(parse_cell).collect(),
                }
            })
            .collect();

        Ok(TursoRows { rows, idx: 0 })
    }

    pub async fn execute(&self, sql: &str, params: Vec<TursoParam>) -> Result<u64> {
        // Reuse query — we don't need the rows
        let _ = self.query(sql, params).await?;
        Ok(0)
    }
}

// ── Cell value ────────────────────────────────────────────────────────────────

#[derive(Debug, Clone)]
pub enum CellValue {
    Text(String),
    Integer(i64),
    Float(f64),
    Null,
}

fn parse_cell(cell: &Value) -> CellValue {
    match cell["type"].as_str() {
        Some("text") => cell["value"]
            .as_str()
            .map(|s| CellValue::Text(s.to_string()))
            .unwrap_or(CellValue::Null),
        Some("integer") => cell["value"]
            .as_str()
            .and_then(|s| s.parse::<i64>().ok())
            .map(CellValue::Integer)
            .unwrap_or(CellValue::Null),
        Some("float") => cell["value"]
            .as_f64()
            .map(CellValue::Float)
            .unwrap_or(CellValue::Null),
        _ => CellValue::Null,
    }
}

// ── Rows ──────────────────────────────────────────────────────────────────────

pub struct TursoRows {
    rows: Vec<TursoRow>,
    idx: usize,
}

impl TursoRows {
    pub async fn next(&mut self) -> Result<Option<TursoRow>> {
        if self.idx < self.rows.len() {
            let row = self.rows[self.idx].clone();
            self.idx += 1;
            Ok(Some(row))
        } else {
            Ok(None)
        }
    }
}

// ── Row ───────────────────────────────────────────────────────────────────────

#[derive(Debug, Clone)]
pub struct TursoRow {
    cells: Vec<CellValue>,
}

impl TursoRow {
    /// Get the value at column index as type T.
    /// Compatible with libsql's Row::get::<T>(idx) call pattern.
    pub fn get<T: FromCell>(&self, idx: i32) -> Result<T> {
        let cell = self
            .cells
            .get(idx as usize)
            .ok_or_else(|| anyhow!("column index {} out of range", idx))?;
        T::from_cell(cell)
    }
}

// ── Type conversion ───────────────────────────────────────────────────────────

pub trait FromCell: Sized {
    fn from_cell(c: &CellValue) -> Result<Self>;
}

impl FromCell for String {
    fn from_cell(c: &CellValue) -> Result<Self> {
        match c {
            CellValue::Text(s) => Ok(s.clone()),
            CellValue::Integer(i) => Ok(i.to_string()),
            CellValue::Float(f) => Ok(f.to_string()),
            CellValue::Null => Err(anyhow!("expected String, got null")),
        }
    }
}

impl FromCell for Option<String> {
    fn from_cell(c: &CellValue) -> Result<Self> {
        match c {
            CellValue::Null => Ok(None),
            CellValue::Text(s) => Ok(Some(s.clone())),
            CellValue::Integer(i) => Ok(Some(i.to_string())),
            CellValue::Float(f) => Ok(Some(f.to_string())),
        }
    }
}

impl FromCell for i64 {
    fn from_cell(c: &CellValue) -> Result<Self> {
        match c {
            CellValue::Integer(i) => Ok(*i),
            CellValue::Text(s) => s.parse::<i64>().map_err(|e| anyhow!("parse i64: {}", e)),
            CellValue::Float(f) => Ok(*f as i64),
            CellValue::Null => Err(anyhow!("expected i64, got null")),
        }
    }
}

impl FromCell for Option<i64> {
    fn from_cell(c: &CellValue) -> Result<Self> {
        match c {
            CellValue::Null => Ok(None),
            CellValue::Integer(i) => Ok(Some(*i)),
            CellValue::Text(s) => Ok(s.parse::<i64>().ok()),
            CellValue::Float(f) => Ok(Some(*f as i64)),
        }
    }
}

impl FromCell for f64 {
    fn from_cell(c: &CellValue) -> Result<Self> {
        match c {
            CellValue::Float(f) => Ok(*f),
            CellValue::Integer(i) => Ok(*i as f64),
            CellValue::Text(s) => s.parse::<f64>().map_err(|e| anyhow!("parse f64: {}", e)),
            CellValue::Null => Err(anyhow!("expected f64, got null")),
        }
    }
}

impl FromCell for u64 {
    fn from_cell(c: &CellValue) -> Result<Self> {
        match c {
            CellValue::Integer(i) => Ok(*i as u64),
            CellValue::Text(s) => s.parse::<u64>().map_err(|e| anyhow!("parse u64: {}", e)),
            CellValue::Null => Err(anyhow!("expected u64, got null")),
            CellValue::Float(f) => Ok(*f as u64),
        }
    }
}

impl FromCell for bool {
    fn from_cell(c: &CellValue) -> Result<Self> {
        match c {
            CellValue::Integer(i) => Ok(*i != 0),
            CellValue::Text(s) => Ok(s == "1" || s == "true"),
            _ => Ok(false),
        }
    }
}

// ── Parameters ────────────────────────────────────────────────────────────────

pub enum TursoParam {
    Text(String),
    Integer(i64),
    Float(f64),
    Null,
}

impl TursoParam {
    fn to_json(&self) -> Value {
        match self {
            TursoParam::Text(s) => json!({ "type": "text", "value": s }),
            TursoParam::Integer(i) => json!({ "type": "integer", "value": i.to_string() }),
            TursoParam::Float(f) => json!({ "type": "float", "value": f }),
            TursoParam::Null => json!({ "type": "null" }),
        }
    }
}

impl From<String> for TursoParam {
    fn from(s: String) -> Self { TursoParam::Text(s) }
}
impl From<&str> for TursoParam {
    fn from(s: &str) -> Self { TursoParam::Text(s.to_string()) }
}
impl From<i64> for TursoParam {
    fn from(i: i64) -> Self { TursoParam::Integer(i) }
}
impl From<i32> for TursoParam {
    fn from(i: i32) -> Self { TursoParam::Integer(i as i64) }
}
impl From<u64> for TursoParam {
    fn from(i: u64) -> Self { TursoParam::Integer(i as i64) }
}
impl From<f64> for TursoParam {
    fn from(f: f64) -> Self { TursoParam::Float(f) }
}
impl From<Option<String>> for TursoParam {
    fn from(o: Option<String>) -> Self {
        match o {
            Some(s) => TursoParam::Text(s),
            None => TursoParam::Null,
        }
    }
}
impl From<Option<i64>> for TursoParam {
    fn from(o: Option<i64>) -> Self {
        match o {
            Some(i) => TursoParam::Integer(i),
            None => TursoParam::Null,
        }
    }
}

/// Drop-in replacement for libsql::params![...]
#[macro_export]
macro_rules! turso_params {
    () => { vec![] };
    ($($x:expr),* $(,)?) => {
        vec![$($crate::db::turso::TursoParam::from($x)),*]
    };
}


