// src-tauri/src/commands/agents/tools/domains.rs
//
// WHAT:  AI Agent tools for Domain Portfolio management.
//        Enables agents to query expiring domains and record agent notes.
//
// HOW:   Accepts `ToolCtx` containing strictly `&TursoConn` for active profile's UserDB.
//        Zero references or connectivity to Central DB (enforced by `ToolCtx`).
//
// FLOW:  Dispatched by `execute()` in `src-tauri/src/commands/agents/tools/mod.rs`.
//
// RULES: UserDB only. Operates on `my_domains` table.

use super::ToolCtx;
use crate::turso_params;
use chrono::Utc;
use serde_json::{json, Value};

/// List domains that are expired or expiring within `days` days.
pub async fn domain_list_expiring(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let days = args.get("days").and_then(Value::as_i64).unwrap_or(30);
    let now = Utc::now().timestamp();
    let threshold = now + (days * 86400);

    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;

    let mut rows = conn
        .query(
            "SELECT id, domain, tld, source, registrar_name, expires_at, auto_renew,
                    renew_price, price_currency, notes, agent_notes, updated_by
             FROM my_domains
             WHERE profile_id = ?1 AND expires_at IS NOT NULL AND expires_at <= ?2
             ORDER BY expires_at ASC",
            turso_params![profile_id.clone(), threshold],
        )
        .await
        .map_err(|e| format!("Query failed: {}", e))?;

    let mut list = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let id: String = row.get(0).unwrap_or_default();
        let domain: String = row.get(1).unwrap_or_default();
        let tld: String = row.get(2).unwrap_or_default();
        let source: String = row.get(3).unwrap_or_default();
        let registrar_name: Option<String> = row.get(4).unwrap_or(None);
        let expires_at: Option<i64> = row.get(5).unwrap_or(None);
        let auto_renew: i64 = row.get(6).unwrap_or(0);
        let renew_price: Option<i64> = row.get(7).unwrap_or(None);
        let price_currency: Option<String> = row.get(8).unwrap_or(None);
        let notes: Option<String> = row.get(9).unwrap_or(None);
        let agent_notes: Option<String> = row.get(10).unwrap_or(None);
        let updated_by: String = row.get(11).unwrap_or_default();

        let days_left = expires_at.map(|exp| (exp - now) / 86400);
        let state = match days_left {
            Some(d) if d <= 0 => "expired",
            Some(d) if d <= 30 => "expiring",
            _ => "active",
        };

        list.push(json!({
            "id": id,
            "domain": domain,
            "tld": tld,
            "source": source,
            "registrar_name": registrar_name,
            "expires_at": expires_at,
            "days_left": days_left,
            "state": state,
            "auto_renew": auto_renew != 0,
            "renew_price_cents": renew_price,
            "currency": price_currency,
            "user_notes": notes,
            "agent_notes": agent_notes,
            "updated_by": updated_by,
        }));
    }

    Ok(json!({
        "expiring_count": list.len(),
        "query_days": days,
        "domains": list,
    }))
}

/// Set or update the agent's notes on a domain without overwriting the user's personal notes.
pub async fn domain_set_agent_notes(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let id_or_domain = args
        .get("id")
        .or_else(|| args.get("domain"))
        .and_then(Value::as_str)
        .ok_or("Missing required field: id or domain")?;

    let text = args
        .get("text")
        .or_else(|| args.get("notes"))
        .and_then(Value::as_str)
        .ok_or("Missing required field: text")?;

    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let now = Utc::now().timestamp();

    conn.execute(
        "UPDATE my_domains SET
            agent_notes = ?1,
            updated_by = 'agent',
            updated_at = ?2
         WHERE (id = ?3 OR domain = ?3) AND profile_id = ?4",
        turso_params![text, now, id_or_domain, profile_id.clone()],
    )
    .await
    .map_err(|e| format!("Failed to update agent notes: {}", e))?;

    Ok(json!({
        "success": true,
        "domain_id_or_name": id_or_domain,
        "agent_notes": text,
        "updated_by": "agent"
    }))
}
