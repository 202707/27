  🚧 Please note that development mode is slower than production.
warning: unused import: `crate::db::turso::TursoConn`
  --> src/db/subscribers.rs:31:5
   |
31 | use crate::db::turso::TursoConn;
   |     ^^^^^^^^^^^^^^^^^^^^^^^^^^^
   |
   = note: `#[warn(unused_imports)]` (part of `#[warn(unused)]`) on by default

warning: unused import: `TursoRow`
 --> src/db/user.rs:7:35
  |
7 | use crate::db::turso::{TursoConn, TursoRow};
  |                                   ^^^^^^^^

warning: variable does not need to be mutable
   --> src/commands/analytics.rs:808:13
    |
808 |         let mut throttle_stmt = conn
    |             ----^^^^^^^^^^^^^
    |             |
    |             help: remove this `mut`
    |
    = note: `#[warn(unused_mut)]` (part of `#[warn(unused)]`) on by default

warning: variable does not need to be mutable
    --> src/commands/analytics.rs:1285:13
     |
1285 |         let mut throttle_stmt = conn
     |             ----^^^^^^^^^^^^^
     |             |
     |             help: remove this `mut`

warning: variable does not need to be mutable
    --> src/commands/analytics.rs:1427:13
     |
1427 |         let mut throttle_stmt = conn
     |             ----^^^^^^^^^^^^^
     |             |
     |             help: remove this `mut`

warning: variable does not need to be mutable
   --> src/commands/content.rs:886:9
    |
886 |     let mut stmt = conn.prepare("SELECT id, title, icon, description, parent_id, slug, type, category_id, is_default FROM collections WHERE...
    |         ----^^^^
    |         |
    |         help: remove this `mut`

warning: variable does not need to be mutable
   --> src/commands/content.rs:923:9
    |
923 |     let mut stmt = conn
    |         ----^^^^
    |         |
    |         help: remove this `mut`

warning: variable does not need to be mutable
   --> src/commands/fin/accounts.rs:263:9
    |
263 |     let mut stmt = conn
    |         ----^^^^
    |         |
    |         help: remove this `mut`

warning: variable does not need to be mutable
   --> src/commands/fin/bank.rs:124:9
    |
124 |     let mut stmt = conn
    |         ----^^^^
    |         |
    |         help: remove this `mut`

warning: variable does not need to be mutable
   --> src/commands/fin/bank.rs:333:9
    |
333 |     let mut stmt = conn.prepare(&sql).await.map_err(|e| e.to_string())?;
    |         ----^^^^
    |         |
    |         help: remove this `mut`

warning: variable does not need to be mutable
  --> src/commands/fin/einvoice.rs:80:9
   |
80 |     let mut stmt = conn
   |         ----^^^^
   |         |
   |         help: remove this `mut`

warning: variable does not need to be mutable
   --> src/commands/fin/expenses.rs:209:9
    |
209 |     let mut stmt = conn.prepare(sql).await.map_err(|e| e.to_string())?;
    |         ----^^^^
    |         |
    |         help: remove this `mut`

warning: variable does not need to be mutable
  --> src/commands/fin/gst.rs:65:9
   |
65 |     let mut stmt = conn
   |         ----^^^^
   |         |
   |         help: remove this `mut`

warning: variable does not need to be mutable
   --> src/commands/fin/gst.rs:100:9
    |
100 |     let mut ret_stmt = conn
    |         ----^^^^^^^^
    |         |
    |         help: remove this `mut`

warning: variable does not need to be mutable
   --> src/commands/fin/journal.rs:112:9
    |
112 |     let mut stmt = conn
    |         ----^^^^
    |         |
    |         help: remove this `mut`

warning: variable does not need to be mutable
   --> src/commands/fin/journal.rs:138:9
    |
138 |     let mut stmt = conn
    |         ----^^^^
    |         |
    |         help: remove this `mut`

warning: variable does not need to be mutable
   --> src/commands/fin/journal.rs:175:13
    |
175 |         let mut lstmt = conn
    |             ----^^^^^
    |             |
    |             help: remove this `mut`

warning: variable does not need to be mutable
  --> src/commands/fin/reports.rs:88:9
   |
88 |     let mut stmt = conn.prepare(&sql).await.map_err(|e| e.to_string())?;
   |         ----^^^^
   |         |
   |         help: remove this `mut`

warning: variable does not need to be mutable
   --> src/commands/fin/reports.rs:129:9
    |
129 |     let mut stmt = conn.prepare(&sql).await.map_err(|e| e.to_string())?;
    |         ----^^^^
    |         |
    |         help: remove this `mut`

warning: variable does not need to be mutable
   --> src/commands/fin/reports.rs:225:9
    |
225 |     let mut stmt = conn
    |         ----^^^^
    |         |
    |         help: remove this `mut`

warning: variable does not need to be mutable
  --> src/commands/fin/tax.rs:79:9
   |
79 |     let mut stmt = conn
   |         ----^^^^
   |         |
   |         help: remove this `mut`

warning: variable does not need to be mutable
   --> src/commands/fin/tax.rs:307:9
    |
307 |     let mut stmt = conn
    |         ----^^^^
    |         |
    |         help: remove this `mut`

warning: variable does not need to be mutable
   --> src/commands/fin/tds.rs:102:9
    |
102 |     let mut stmt = conn.prepare(sql).await.map_err(|e| e.to_string())?;
    |         ----^^^^
    |         |
    |         help: remove this `mut`

warning: variable does not need to be mutable
   --> src/commands/jobs.rs:211:9
    |
211 |     let mut stmt = conn
    |         ----^^^^
    |         |
    |         help: remove this `mut`

warning: variable does not need to be mutable
  --> src/commands/sales.rs:73:9
   |
73 |     let mut stmt = conn.prepare(sql).await.map_err(|e| e.to_string())?;
   |         ----^^^^
   |         |
   |         help: remove this `mut`

warning: variable does not need to be mutable
  --> src/commands/shop/shop_analytics.rs:57:9
   |
57 |     let mut stmt = conn
   |         ----^^^^
   |         |
   |         help: remove this `mut`

warning: variable does not need to be mutable
   --> src/commands/shop/shop_analytics.rs:282:9
    |
282 |     let mut stmt = conn.prepare(
    |         ----^^^^
    |         |
    |         help: remove this `mut`

warning: variable does not need to be mutable
    --> src/db/crm.rs:1189:13
     |
1189 |         let mut stmt = conn
     |             ----^^^^
     |             |
     |             help: remove this `mut`

warning: `businesskit` (lib) generated 28 warnings (run `cargo fix --lib -p businesskit` to apply 28 suggestions)
    Finished `dev` profile [unoptimized + debuginfo] target(s) in 0.99s
     Running `target/debug/businesskit`
