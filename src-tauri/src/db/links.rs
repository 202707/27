// src-tauri/src/db/links.rs
use super::user::UserDb;
use anyhow::{anyhow, Result};
use serde::{Deserialize, Serialize};

// ── Data Types ───────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LinkRow {
    pub id: String,
    pub profile_id: String,
    pub category_id: String,
    pub title: String,
    pub url: String,
    pub description: Option<String>,
    pub image_url: Option<String>,
    pub order_index: Option<i64>,
    pub is_active: bool,
    pub keywords: Option<String>,
    pub hidden_from_profile: bool,
    pub sale_price: Option<String>,
    pub price: Option<String>,
    pub button_text: Option<String>,
    pub location: Option<String>,
    pub date: Option<String>,
    pub collection_name: Option<String>,
    pub slug: Option<String>,
    pub platform_name: Option<String>,
    pub logo_url: Option<String>,
    pub in_app: bool,
    pub category_slug: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateLinkData {
    pub profile_id: String,
    pub category_id: String,
    pub title: String,
    pub url: String,
    pub description: Option<String>,
    pub image_url: Option<String>,
    pub logo_url: Option<String>,
    pub video_url: Option<String>,
    pub keywords: Option<String>,
    pub platform_name: Option<String>,
    pub slug: Option<String>,
    pub order_index: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateLinkData {
    pub title: Option<String>,
    pub url: Option<String>,
    pub description: Option<String>,
    pub image_url: Option<String>,
    pub order_index: Option<i64>,
    pub is_active: Option<bool>,
}

// ── Row Helper ───────────────────────────────────────────────────────────────

pub fn link_from_row(row: &libsql::Row) -> Result<LinkRow> {
    Ok(LinkRow {
        id: row.get(0)?,
        profile_id: row.get(1)?,
        category_id: row.get(2)?,
        title: row.get(3)?,
        url: row.get(4)?,
        description: row.get(5)?,
        image_url: row.get(6)?,
        order_index: row.get(7)?,
        // Use Option<i64> to gracefully handle NULLs in SQLite without crashing
        is_active: row.get::<Option<i64>>(8)?.unwrap_or(1) != 0,
        keywords: row.get(9)?,
        hidden_from_profile: row.get::<Option<i64>>(10)?.unwrap_or(0) != 0,
        sale_price: row.get(11)?,
        price: row.get(12)?,
        button_text: row.get(13)?,
        location: row.get(14)?,
        date: row.get(15)?,
        collection_name: row.get(16)?,
        slug: row.get(17)?,
        platform_name: row.get(18)?,
        logo_url: row.get(19)?,
        in_app: row.get::<Option<i64>>(20)?.unwrap_or(0) != 0,
        category_slug: row.get(21).unwrap_or(None),
    })
}

// ── UserDb Impl ───────────────────────────────────────────────────────────────

impl UserDb {
    pub async fn get_links(&self, profile_id: &str) -> Result<Vec<LinkRow>> {
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT l.id, l.profile_id, l.category_id, l.title, l.url, l.description,
                        l.image_url, l.order_index, l.is_active, l.keywords,
                        l.hidden_from_profile, l.sale_price, l.price, l.button_text,
                        l.location, l.date, l.collection_name, l.slug, l.platform_name,
                        l.logo_url, l.in_app, c.slug as category_slug
                 FROM links l
                 LEFT JOIN categories c ON l.category_id = c.id
                 WHERE l.profile_id = ?1 ORDER BY l.order_index ASC",
                libsql::params![profile_id],
            )
            .await?;

        let mut links = Vec::new();
        while let Some(row) = rows.next().await? {
            links.push(link_from_row(&row)?);
        }
        Ok(links)
    }

    pub async fn create_link(&self, data: &CreateLinkData) -> Result<LinkRow> {
        let id = uuid::Uuid::new_v4().to_string();
        let conn = self.conn()?;
        conn.execute(
            "INSERT INTO links
               (id, profile_id, category_id, title, url, description, image_url,
                order_index, is_active, keywords, slug, platform_name, logo_url,
                created_at, updated_at)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8,1,?9,?10,?11,?12, unixepoch(), unixepoch())",
            libsql::params![
                id.clone(),
                data.profile_id.clone(),
                data.category_id.clone(),
                data.title.clone(),
                data.url.clone(),
                data.description.clone(),
                data.image_url.clone(),
                data.order_index,
                data.keywords.clone(),
                data.slug.clone(),
                data.platform_name.clone(),
                data.logo_url.clone()
            ],
        )
        .await?;
        self.get_link(&id).await
    }

    pub async fn get_link(&self, link_id: &str) -> Result<LinkRow> {
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT l.id, l.profile_id, l.category_id, l.title, l.url, l.description,
                        l.image_url, l.order_index, l.is_active, l.keywords,
                        l.hidden_from_profile, l.sale_price, l.price, l.button_text,
                        l.location, l.date, l.collection_name, l.slug, l.platform_name,
                        l.logo_url, l.in_app, c.slug as category_slug
                 FROM links l
                 LEFT JOIN categories c ON l.category_id = c.id
                 WHERE l.id = ?1",
                libsql::params![link_id],
            )
            .await?;

        if let Some(row) = rows.next().await? {
            link_from_row(&row)
        } else {
            Err(anyhow!("Link not found: {}", link_id))
        }
    }

    pub async fn update_link(&self, link_id: &str, data: &UpdateLinkData) -> Result<()> {
        let conn = self.conn()?;
        conn.execute(
            "UPDATE links SET
               title = COALESCE(?1, title),
               url = COALESCE(?2, url),
               description = COALESCE(?3, description),
               image_url = COALESCE(?4, image_url),
               order_index = COALESCE(?5, order_index),
               is_active = COALESCE(?6, is_active),
               updated_at = unixepoch()
             WHERE id = ?7",
            libsql::params![
                data.title.clone(),
                data.url.clone(),
                data.description.clone(),
                data.image_url.clone(),
                data.order_index,
                data.is_active.map(|b| if b { 1i64 } else { 0i64 }),
                link_id
            ],
        )
        .await?;
        Ok(())
    }

    pub async fn delete_link(&self, link_id: &str) -> Result<()> {
        let conn = self.conn()?;
        conn.execute("DELETE FROM links WHERE id = ?1", libsql::params![link_id])
            .await?;
        Ok(())
    }
}
