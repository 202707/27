# Design Principles & Coding Standards

## File Header Documentation Convention

Every source file (Rust and TypeScript) MUST start with a 5–20 line comment banner explaining:
- What the file is and what it does.
- High-level execution flow.
- Dependencies or entry points calling it.

---

## Code Conventions & Naming

### Rust (Backend)
- **Functions & Fields**: `snake_case` (e.g. `get_userdb_creds`, `active_profile_id`).
- **Structs & Enums**: `PascalCase` (e.g. `TursoConn`, `AppState`, `UserDb`).
- **Commands**: Annotated with `#[tauri::command]`. Return types must be `Result<T, String>` for serializable IPC responses.

### TypeScript / Qwik (Frontend)
- **Files & Components**: `PascalCase.tsx` for components (e.g. `AppSidebar.tsx`), `kebab-case.ts` for utilities (e.g. `design-system.ts`).
- **IPC Function Names**: Match Rust command names in `camelCase` (e.g. `switchProject` invoking `switch_project`).
- **Strict Typing**: All IPC inputs and return values must use explicit types defined in `src/lib/types.ts`.

---

## Layout & Styling Rules

- **Design System**: Use tokens from [`src/lib/design-system.ts`](file:///Users/2.o/businesskit/src/lib/design-system.ts) for colors, fonts, shadows, and borders.
- **Strict Spacing Standard**: All dashboard pages enforce `2rem` (`p-8`) padding and `3rem` (`m-12` or top/left equivalent) layout margins.
- **No Arbitrary Padding/Margins**: Avoid ad-hoc utility classes that break alignment with `businesskit-web` reference styling.
- **Responsive Layout**: Mobile-first design using Tailwind breakpoints (`sm:`, `md:`, `lg:`). Tables collapse into card views on small screens; sidebars collapse into bottom nav.

---

## State Management

- **Frontend Component State**: Use `useSignal()` for local state.
- **Global UI Context**: Store active profile ID, organization info, and user session in [`AppContext`](file:///Users/2.o/businesskit/src/lib/app-context.tsx).
- **Backend Thread Safety**: Wrap all shared state in `AppState` inside `tokio::sync::RwLock` or std `RwLock` to enable multi-threaded IPC command handling without lock contention.

---

## Error Handling Patterns

1. **Rust Error Propagation**: Convert internal errors into user-friendly `String` error messages using `anyhow` or `thiserror`:
   ```rust
   pub async fn query(...) -> Result<TursoRows, String> {
       conn.query(sql, params).await.map_err(|e| e.to_string())
   }
   ```
2. **Frontend Graceful Fallbacks**: Wrap `invoke()` IPC calls in `try...catch` blocks. Show user toast notifications for non-fatal errors rather than crashing the UI context.

---

## Explicit Anti-Patterns (DO NOT DO)

- ❌ **No Qwik Server Directives**: Never add `routeLoader$`, `routeAction$`, or `server$`.
- ❌ **No `window.location.href`**: Always use `useNavigate()` (`nav()`).
- ❌ **No Hardcoded Localhost**: Use Tauri custom protocol for local asset loading.
- ❌ **No Captured Closures in Handlers**: Avoid binding prop references inside inline event handlers (prevents `QWIK ERROR Code(14)` serialization failures).
- ❌ **No Direct Code Modifications to `businesskit-web/`**: Keep `businesskit-web` untouched as the golden reference.
