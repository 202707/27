 🚧 Please note that development mode is slower than production.
   Compiling businesskit v0.0.5 (/Users/2.o/businesskit/src-tauri)
warning: unused import: `crate::db::turso::TursoConn`
 --> src/db/crm.rs:7:5
  |
7 | use crate::db::turso::TursoConn;
  |     ^^^^^^^^^^^^^^^^^^^^^^^^^^^
  |
  = note: `#[warn(unused_imports)]` (part of `#[warn(unused)]`) on by default

warning: unused import: `crate::db::turso::TursoConn`
  --> src/db/subscribers.rs:31:5
   |
31 | use crate::db::turso::TursoConn;
   |     ^^^^^^^^^^^^^^^^^^^^^^^^^^^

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

error[E0308]: mismatched types
    --> src/commands/social.rs:1022:144
     |
1022 | ...rows) = conn.query("SELECT COALESCE(access_token, client_id) FROM connections WHERE service = 'zernio' LIMIT 1", ()).await {
     |                 ----- arguments to this method are incorrect                                                        ^^ expected `Vec<TursoParam>`, found `()`
     |
     = note: expected struct `Vec<TursoParam>`
             found unit type `()`
note: method defined here
    --> src/db/turso.rs:28:18
     |
  28 |     pub async fn query(&self, sql: &str, params: Vec<TursoParam>) -> Result<TursoRows> {
     |                  ^^^^^                   -----------------------

error[E0308]: mismatched types
    --> src/commands/social.rs:1861:40
     |
1861 |             let name = row.column_name(i).unwrap_or("").to_string();
     |                            ----------- ^ expected `i32`, found `usize`
     |                            |
     |                            arguments to this method are incorrect
     |
note: method defined here
    --> src/db/turso.rs:217:12
     |
 217 |     pub fn column_name(&self, idx: i32) -> Option<&str> {
     |            ^^^^^^^^^^^        --------
help: you can convert a `usize` to an `i32` and panic if the converted value doesn't fit
     |
1861 |             let name = row.column_name(i.try_into().unwrap()).unwrap_or("").to_string();
     |                                         ++++++++++++++++++++

error[E0308]: mismatched types
    --> src/commands/social.rs:1864:17
     |
1862 |             let val = match row.get_value(i) {
     |                             ---------------- this expression has type `&CellValue`
1863 |                 crate::db::turso::CellValue::Null => serde_json::Value::Null,
1864 |                 crate::db::turso::TursoParam::Integer(i) => serde_json::json!(i),
     |                 ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ expected `CellValue`, found `TursoParam`

error[E0308]: mismatched types
    --> src/commands/social.rs:1865:17
     |
1862 |             let val = match row.get_value(i) {
     |                             ---------------- this expression has type `&CellValue`
...
1865 |                 crate::db::turso::TursoParam::Float(f) => serde_json::json!(f),
     |                 ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ expected `CellValue`, found `TursoParam`

error[E0308]: mismatched types
    --> src/commands/social.rs:1866:17
     |
1862 |             let val = match row.get_value(i) {
     |                             ---------------- this expression has type `&CellValue`
...
1866 |                 crate::db::turso::TursoParam::Text(t) => {
     |                 ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ expected `CellValue`, found `TursoParam`

error[E0308]: mismatched types
    --> src/commands/social.rs:1913:40
     |
1913 |             let name = row.column_name(i).unwrap_or("").to_string();
     |                            ----------- ^ expected `i32`, found `usize`
     |                            |
     |                            arguments to this method are incorrect
     |
note: method defined here
    --> src/db/turso.rs:217:12
     |
 217 |     pub fn column_name(&self, idx: i32) -> Option<&str> {
     |            ^^^^^^^^^^^        --------
help: you can convert a `usize` to an `i32` and panic if the converted value doesn't fit
     |
1913 |             let name = row.column_name(i.try_into().unwrap()).unwrap_or("").to_string();
     |                                         ++++++++++++++++++++

error[E0308]: mismatched types
    --> src/commands/social.rs:1916:17
     |
1914 |             let val = match row.get_value(i) {
     |                             ---------------- this expression has type `&CellValue`
1915 |                 crate::db::turso::CellValue::Null => serde_json::Value::Null,
1916 |                 crate::db::turso::TursoParam::Integer(v) => serde_json::json!(v),
     |                 ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ expected `CellValue`, found `TursoParam`

error[E0308]: mismatched types
    --> src/commands/social.rs:1917:17
     |
1914 |             let val = match row.get_value(i) {
     |                             ---------------- this expression has type `&CellValue`
...
1917 |                 crate::db::turso::TursoParam::Float(f) => serde_json::json!(f),
     |                 ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ expected `CellValue`, found `TursoParam`

error[E0308]: mismatched types
    --> src/commands/social.rs:1918:17
     |
1914 |             let val = match row.get_value(i) {
     |                             ---------------- this expression has type `&CellValue`
...
1918 |                 crate::db::turso::TursoParam::Text(t) => {
     |                 ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ expected `CellValue`, found `TursoParam`

error[E0308]: mismatched types
    --> src/commands/social.rs:1961:40
     |
1961 |             let name = row.column_name(i).unwrap_or("").to_string();
     |                            ----------- ^ expected `i32`, found `usize`
     |                            |
     |                            arguments to this method are incorrect
     |
note: method defined here
    --> src/db/turso.rs:217:12
     |
 217 |     pub fn column_name(&self, idx: i32) -> Option<&str> {
     |            ^^^^^^^^^^^        --------
help: you can convert a `usize` to an `i32` and panic if the converted value doesn't fit
     |
1961 |             let name = row.column_name(i.try_into().unwrap()).unwrap_or("").to_string();
     |                                         ++++++++++++++++++++

error[E0308]: mismatched types
    --> src/commands/social.rs:1964:17
     |
1962 |             let val = match row.get_value(i) {
     |                             ---------------- this expression has type `&CellValue`
1963 |                 crate::db::turso::CellValue::Null => serde_json::Value::Null,
1964 |                 crate::db::turso::TursoParam::Integer(v) => serde_json::json!(v),
     |                 ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ expected `CellValue`, found `TursoParam`

error[E0308]: mismatched types
    --> src/commands/social.rs:1965:17
     |
1962 |             let val = match row.get_value(i) {
     |                             ---------------- this expression has type `&CellValue`
...
1965 |                 crate::db::turso::TursoParam::Float(f) => serde_json::json!(f),
     |                 ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ expected `CellValue`, found `TursoParam`

error[E0308]: mismatched types
    --> src/commands/social.rs:1966:17
     |
1962 |             let val = match row.get_value(i) {
     |                             ---------------- this expression has type `&CellValue`
...
1966 |                 crate::db::turso::TursoParam::Text(t) => {
     |                 ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ expected `CellValue`, found `TursoParam`

error[E0308]: mismatched types
    --> src/db/crm.rs:1198:44
     |
1198 |                 let name = row.column_name(i).unwrap_or("").to_string();
     |                                ----------- ^ expected `i32`, found `usize`
     |                                |
     |                                arguments to this method are incorrect
     |
note: method defined here
    --> src/db/turso.rs:217:12
     |
 217 |     pub fn column_name(&self, idx: i32) -> Option<&str> {
     |            ^^^^^^^^^^^        --------
help: you can convert a `usize` to an `i32` and panic if the converted value doesn't fit
     |
1198 |                 let name = row.column_name(i.try_into().unwrap()).unwrap_or("").to_string();
     |                                             ++++++++++++++++++++

error[E0308]: mismatched types
    --> src/db/crm.rs:1200:21
     |
1199 |                 let val: serde_json::Value = match row.get_cell(i as usize) {
     |                                                    ------------------------ this expression has type `&CellValue`
1200 |                     crate::db::turso::TursoParam::Integer(n) => serde_json::json!(n),
     |                     ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ expected `CellValue`, found `TursoParam`

error[E0308]: mismatched types
    --> src/db/crm.rs:1201:21
     |
1199 |                 let val: serde_json::Value = match row.get_cell(i as usize) {
     |                                                    ------------------------ this expression has type `&CellValue`
1200 |                     crate::db::turso::TursoParam::Integer(n) => serde_json::json!(n),
1201 |                     crate::db::turso::TursoParam::Float(f) => serde_json::json!(f),
     |                     ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ expected `CellValue`, found `TursoParam`

error[E0308]: mismatched types
    --> src/db/crm.rs:1202:21
     |
1199 |                 let val: serde_json::Value = match row.get_cell(i as usize) {
     |                                                    ------------------------ this expression has type `&CellValue`
...
1202 |                     crate::db::turso::TursoParam::Text(s) => serde_json::json!(s),
     |                     ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ expected `CellValue`, found `TursoParam`

For more information about this error, try `rustc --explain E0308`.
warning: `businesskit` (lib) generated 28 warnings
error: could not compile `businesskit` (lib) due to 17 previous errors; 28 warnings emitted
