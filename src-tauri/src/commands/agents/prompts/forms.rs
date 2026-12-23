// src-tauri/src/commands/agents/prompts/forms.rs
//
// WHAT:  Domain prompt directives, command directory, and slash-command prompts for the Forms domain.
// HOW:   Emits instructions for autonomous form creation/updating, funnel & per-question analytics synthesis,
//        and CRM lead promotion via `form_submission_to_crm`.
// FLOW:  prompts/mod.rs -> forms::forms_domain_prompt / forms_commands_directory / forms_command_directive.

/// Forms domain module prompt appended when the Forms app or `/forms*` command is active.
pub fn forms_domain_prompt() -> &'static str {
    "=== FORMS & SUBMISSIONS MODULE ===\n\
     - FORM CREATION & EDITING: Call `form_create` or `form_update` to create or update forms with ordered `questions` (`short_text`, `long_text`, `email`, `url`, `phone`, `number`, `multiple_choice`, `single_select`, `multi_select`, `dropdown`, `checkbox`, `rating`, `nps`, `yes_no`, `date`). Set `published: true` only when the user asks to publish or make the form live.\n\
     - ANALYTICS & SUMMARY: Always call `form_get_summary(form_id)` first when asked about performance, drop-off, completion rate, NPS, option breakdowns, UTM/device segments, or qualitative takeaways. Summarize key insights and quote representative sample responses.\n\
     - SUBMISSION TRIAGE & CRM SYNC: Use `form_list_submissions` and `form_get_submission` to inspect responses, and `form_submission_to_crm` to promote qualified leads into CRM contacts with form tags and timeline notes.\n\
     - APPEND-ONLY SUBMISSIONS: Form submissions cannot be deleted (`submissions` is append-only). Archive obsolete forms with `form_update(form_id, archived: true)`.\n\
     - TOOLS: `form_list`, `form_get`, `form_create`, `form_update`, `form_list_submissions`, `form_get_submission`, `form_get_summary`, `form_submission_to_crm`.\n\
     ==================================\n\n"
}

/// Commands directory entries for the Forms domain.
pub fn forms_commands_directory() -> &'static str {
    "- `/forms`: List all forms with live response counts and view/start stats\n\
     - `/create-form`: Design and create a new form with tailored questions\n\
     - `/form-submissions`: Review recent submissions and optionally promote leads to CRM\n\
     - `/form-analytics`: Analyze form funnel conversion, question breakdowns, and respondent insights\n"
}

/// Active command directive when the user invokes a Forms slash command.
pub fn forms_command_directive(trimmed: &str) -> Option<&'static str> {
    if trimmed.starts_with("/create-form") {
        Some(
            "=== ACTIVE COMMAND DIRECTIVE: /create-form ===\n\
             The user invoked `/create-form`. Design a clear, high-converting form with well-typed `questions` matching their goal, pick a clean URL `slug`, call `form_create`, and report the resulting `form_id`, `slug`, and question summary.\n\
             ==============================================\n\n",
        )
    } else if trimmed.starts_with("/form-analytics") {
        Some(
            "=== ACTIVE COMMAND DIRECTIVE: /form-analytics ===\n\
             The user invoked `/form-analytics`. Call `form_list` if no form is specified, then call `form_get_summary` on the target form(s). Present funnel conversion (views -> starts -> completed), segment trends (device/country/UTM), per-question breakdowns, and actionable recommendations.\n\
             =================================================\n\n",
        )
    } else if trimmed.starts_with("/form-submissions") {
        Some(
            "=== ACTIVE COMMAND DIRECTIVE: /form-submissions ===\n\
             The user invoked `/form-submissions`. Call `form_list` if the target form is unspecified, then call `form_list_submissions` (and `form_get_submission` for detailed review). Highlight notable answers and offer or execute `form_submission_to_crm` for qualified leads.\n\
             ===================================================\n\n",
        )
    } else if trimmed == "/forms" || trimmed.starts_with("/forms ") {
        Some(
            "=== ACTIVE COMMAND DIRECTIVE: /forms ===\n\
             The user invoked `/forms`. Call `form_list` to show all forms with published state, question counts, views, starts, and submission totals.\n\
             ========================================\n\n",
        )
    } else {
        None
    }
}
