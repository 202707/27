use libsql::{Builder, Connection};

#[tokio::main]
async fn main() {
    let db = Builder::new_local("Library/Application Support/io.businesskit.app/user.db").build().await.unwrap();
    let conn = db.connect().unwrap();
    
    let mut rows = conn.query("SELECT id, typeof(scheduled_for), typeof(published_at), typeof(likes), typeof(comments), typeof(shares), typeof(impressions) FROM social_posts", ()).await.unwrap();
    while let Some(row) = rows.next().await.unwrap() {
        println!("row: id={}, sched={}, pub={}, likes={}, comm={}, shares={}, imp={}",
            row.get::<String>(0).unwrap(),
            row.get::<String>(1).unwrap(),
            row.get::<String>(2).unwrap(),
            row.get::<String>(3).unwrap(),
            row.get::<String>(4).unwrap(),
            row.get::<String>(5).unwrap(),
            row.get::<String>(6).unwrap()
        );
    }
}
