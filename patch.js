const fs = require('fs');
let code = fs.readFileSync('src-tauri/src/commands/organization.rs', 'utf8');

code = code.replace(
    /pub async fn get_projects\(state: State\<'_, Arc\<AppState\>\>\) -\> Result\<Vec\<Profile\>, String\> \{[\s\S]*?Ok\(Vec::new\(\)\)\n\}/,
    `pub async fn get_projects(state: State<'_, Arc<AppState>>) -> Result<Vec<Profile>, String> {
    let db = state.cdb().await?;
    let (org_id, users_id) = if let Some(org) = state.organization.read().await.clone() {
        let mut uid = crate::license::load_cached_user_id().unwrap_or_default();
        if uid.is_empty() {
            if let Ok(Some(auth_info)) = crate::commands::auth::auth_status_native(&state).await {
                if let Ok(resolved) = db.get_user_id_by_workos_id(&auth_info.user.workos_id).await {
                    uid = resolved.clone();
                    crate::license::save_user_id(&resolved);
                }
            }
        }
        (org.id, uid)
    } else if let Some(cached_user_id) = crate::license::load_cached_user_id() {
        if let Ok(org) = db.get_organization_by_owner(&cached_user_id).await {
            let org_id = org.id.clone();
            *state.organization.write().await = Some(org);
            (org_id, cached_user_id)
        } else {
            let auth_info = crate::commands::auth::auth_status_native(&state).await
                .map_err(|e| e.to_string())?
                .ok_or_else(|| "Not authenticated".to_string())?;

            let user_id = db
                .get_user_id_by_workos_id(&auth_info.user.workos_id)
                .await
                .map_err(|e| format!("get_user_id_by_workos_id failed: {}", e))?;

            let orgs = db
                .get_user_organizations(&user_id)
                .await
                .map_err(|e| format!("get_user_organizations failed: {}", e))?;

            match orgs.into_iter().next() {
                Some(o) => {
                    let id = o.id.clone();
                    *state.organization.write().await = Some(o);
                    (id, user_id)
                }
                None => return Ok(Vec::new()),
            }
        }
    } else {
        return Ok(Vec::new());
    };

    match db.get_profiles_for_org_and_invites(&org_id, &users_id).await {
        Ok(p) => Ok(p),
        Err(e) => Err(format!("get_profiles_for_org_and_invites failed: {}", e))
    }
}`
);

fs.writeFileSync('src-tauri/src/commands/organization.rs', code);
console.log("Patched get_projects");
