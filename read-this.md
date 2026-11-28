How an Agent Works Across Multiple Profiles

The BusinessKit MCP server has two tools for profile management:

profile_list: Inspects all available profile IDs on your system and reports which one is currently active_profile.
profile_switch(profile_id="..."): Instantly switches the target profile database for the current MCP session.
Multi-Profile Agent Workflow:
Switch-and-Execute: Before performing any operation (creating a post, creating an invoice, or fetching pages), the agent checks or calls profile_switch with the target profile ID:
5d1fcfb6-99d4-4831-979a-ef05b97e9c1b for SuperConsole
4628a5b1-ac05-4156-9d76-04bbd71119a1 for BusinessKit
Parallel Window Safety: Because each profile connects to its own dedicated Turso database, your open desktop windows will never collide or overwrite each other. As long as the MCP agent is switched to the correct profile ID before posting, commands land in the correct window's database.

1. Does the agent have to switch before every call?

No. You only have to switch once per session.

Looking directly at the MCP server implementation (mcp_server.rs):

rust
turso_conn = Some(TursoConn::new(&normalized, &token));
profile_id = target.to_string();
profile_locked = true; // <-- Locks in memory for this session

Once profile_switch runs, the MCP process sets profile_locked = true and keeps all subsequent tool calls routed to that profile. You do not need to call profile_switch before every single write—it stays locked on SuperConsole until the MCP process restarts or an explicit switch is requested.

1. Can it run multiple profiles in parallel?

Because the current MCP server binary holds a single active turso_conn in process memory, two simultaneous calls against different profiles in the same process would conflict.

Here is how multi-profile parallel work is handled:

1. Per-Call profile_id Override (NOW SUPPORTED in mcp_server.rs):
   All MCP tools now accept an optional `profile_id?: string` in their input schema. When passed, `mcp_server.rs` uses an internal connection pool (`conn_pool: HashMap<String, TursoConn>`) to lazily connect to and execute against that specific organization's database without mutating the default session state. An agent can fire calls to different profiles in the exact same turn!

2. Sequential Batches: Complete all tasks for Profile A, call profile_switch, then complete all tasks for Profile B.

3. Two Dedicated MCP Entries (Best for true parallel multi-window agents): Define two MCP servers in your configuration:
   - mcp-businesskit (pinned to BusinessKit DB via `--profile <id1>`)
   - mcp-superconsole (pinned to SuperConsole DB via `--profile <id2>`)
   With this, each server runs as its own OS process, allowing agents to fire tool calls to both profiles simultaneously across open desktop windows.
