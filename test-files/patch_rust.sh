sed -i '' '/pub struct UpdateFormData/!b;n;c\
    pub title: Option<String>,\
    pub slug: Option<String>,\
    pub description: Option<String>,\
    pub layout: Option<String>,\
    pub background: Option<String>,\
    pub image_url: Option<String>,\
    pub email_notification: Option<bool>,\
    pub accepting_responses: Option<bool>,\
    pub published: Option<bool>,\
    pub hidden: Option<bool>,\
    pub thank_you_settings: Option<String>,\
    pub collection_id: Option<String>,
' src-tauri/src/commands/forms.rs
