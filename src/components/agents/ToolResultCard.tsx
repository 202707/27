// src/components/agents/ToolResultCard.tsx
// Visual card displaying agent tool executions (in-flight, completed, failed) and structured data.

import { component$ } from "@builder.io/qwik";
import {
  LuPackage,
  LuFileText,
  LuUserCheck,
  LuPenTool,
  LuLayers,
  LuLoader,
  LuMail,
  LuPaperclip,
} from "@qwikest/icons/lucide";

export interface UiToolAction {
  id: string;
  tool: string;
  args?: any;
  result?: any;
  status: "executing" | "completed" | "failed";
}

export interface ToolResultCardProps {
  tool: UiToolAction;
}

export const ToolResultCard = component$<ToolResultCardProps>(({ tool }) => {
  const isCompleted = tool.status === "completed";
  const isExecuting = tool.status === "executing";
  const isFailed = tool.status === "failed";

  const getToolIcon = () => {
    switch (tool.tool) {
      case "inventory_receive_purchase_invoice":
      case "inventory_add_stock":
      case "inventory_get_levels":
      case "product_update_pricing":
        return <LuPackage style="width:0.875rem;height:0.875rem;color:var(--text-secondary);" />;
      case "invoice_create":
      case "invoice_send":
        return <LuFileText style="width:0.875rem;height:0.875rem;color:var(--text-secondary);" />;
      case "contact_create":
      case "contact_update":
        return <LuUserCheck style="width:0.875rem;height:0.875rem;color:var(--text-secondary);" />;
      case "blog_post_create":
      case "content_update":
        return <LuPenTool style="width:0.875rem;height:0.875rem;color:var(--text-secondary);" />;
      case "content_list":
      case "content_get":
        return <LuFileText style="width:0.875rem;height:0.875rem;color:var(--text-secondary);" />;
      case "inbox_tool_save_attachments":
        return <LuPaperclip style="width:0.875rem;height:0.875rem;color:var(--text-secondary);" />;
      default:
        if (tool.tool.startsWith("inbox_tool_")) {
          return <LuMail style="width:0.875rem;height:0.875rem;color:var(--text-secondary);" />;
        }
        return <LuLayers style="width:0.875rem;height:0.875rem;color:var(--text-secondary);" />;
    }
  };

  const getTitle = () => {
    switch (tool.tool) {
      case "inventory_receive_purchase_invoice":
        return "Purchase Invoice Received";
      case "product_update_pricing":
        return "Product Pricing Updated";
      case "inventory_add_stock":
        return "Stock Inventory Updated";
      case "inventory_get_levels":
        return "Stock Levels Query";
      case "invoice_create":
        return "Invoice Created";
      case "invoice_send":
        return "Invoice Sent";
      case "contact_create":
        return "CRM Contact Created";
      case "contact_update":
        return "CRM Contact Updated";
      case "blog_post_create":
        return "Article Created";
      case "content_list":
        return "Articles Listed";
      case "content_get":
        return "Article Loaded";
      case "content_update":
        return "Article Updated";
      case "inbox_tool_get_digest":
        return "Inbox Digest";
      case "inbox_tool_list_mailboxes":
        return "Mailboxes Listed";
      case "inbox_tool_search_threads":
        return "Searched Email Threads";
      case "inbox_tool_get_thread":
        return "Loaded Email Thread";
      case "inbox_tool_list_drafts":
        return "Pending Drafts";
      case "inbox_tool_list_rules":
        return "Inbox Rules";
      case "inbox_tool_set_category":
        return "Thread Categorized";
      case "inbox_tool_set_state":
        return "Thread State Updated";
      case "inbox_tool_add_label":
        return "Label Added";
      case "inbox_tool_remove_label":
        return "Label Removed";
      case "inbox_tool_mark_read":
        return "Read Status Updated";
      case "inbox_tool_snooze":
        return "Thread Snoozed";
      case "inbox_tool_link_entity":
        return "Linked to CRM Entity";
      case "inbox_tool_save_summary":
        return "Thread Summary Saved";
      case "inbox_tool_draft_reply":
        return "Reply Draft Saved";
      case "inbox_tool_compose_draft":
        return "New Draft Composed";
      case "inbox_tool_propose_send":
        return "Send Queued for Approval";
      case "inbox_tool_schedule_send":
        return "Scheduled Send";
      case "inbox_tool_archive":
        return "Thread Archived";
      case "inbox_tool_extract_verification_code":
        return "Extracted Verification Code";
      case "inbox_tool_save_attachments":
        return "Attachments Filed to R2";
      case "inbox_tool_create_rule":
        return "Inbox Rule Created";
      case "inbox_tool_add_address_rule":
        return "Address Rule Added";
      case "artifact_get":
        return "Loaded Artifact";
      case "artifact_list":
        return "Listed Artifacts";
      case "artifact_create":
        return "Artifact Created";
      case "artifact_edit":
        return "Artifact Updated";
      case "artifact_publish":
        return "Publish Queued";
      case "artifact_unpublish":
        return "Unpublished";
      case "artifact_render":
        return "Video Rendered";
      default:
        return tool.tool;
    }
  };

  const formatValue = (v: any): string => {
    if (v === null || v === undefined) return "—";
    if (Array.isArray(v)) {
      if (v.length === 0) return "[]";
      if (typeof v[0] === "object") {
        return v
          .map((item) => {
            const name = item.item_name || item.name || item.sku || "Item";
            const qty = item.quantity_received ?? item.quantity_delta ?? item.quantity_on_hand ?? item.qty;
            const cost = item.unit_cost ?? item.unit_price;
            const selling = item.selling_price;
            if (qty !== undefined && cost !== undefined && cost > 0) {
              const spStr = selling ? ` · Selling ₹${selling}` : "";
              return `${name} (+${qty} @ ₹${cost}${spStr})`;
            } else if (qty !== undefined) {
              return `${name} (${qty >= 0 ? "+" : ""}${qty})`;
            }
            return name;
          })
          .join(", ");
      }
      return v.join(", ");
    }
    if (typeof v === "object") return JSON.stringify(v);
    return String(v);
  };

  const showBody = Boolean(
    tool.result &&
      (!tool.tool.startsWith("artifact_") ||
        (typeof tool.result === "object" && tool.result.error)),
  );

  return (
    <div style="border-radius:0.5rem;border:1px solid var(--border);background:var(--surface-2);overflow:hidden;display:flex;flex-direction:column;user-select:text;-webkit-user-select:text;box-shadow:0 1px 3px rgba(0,0,0,0.04);">
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.5rem",
          padding: "0.5rem 0.75rem",
          background: "var(--surface-3)",
          borderBottom: showBody ? "1px solid var(--border)" : "none",
          userSelect: "none",
        }}
      >
        <div style="display:flex;align-items:center;gap:0.4rem;font-size:0.75rem;font-weight:600;color:var(--text-primary);">
          {getToolIcon()}
          <span>{getTitle()}</span>
        </div>

        <div>
          {isExecuting && (
            <span style="font-size:0.6875rem;color:var(--warning, #f59e0b);display:flex;align-items:center;gap:0.25rem;">
              <LuLoader style="width:0.625rem;height:0.625rem;animation:spin 1s linear infinite;" />
              Running
            </span>
          )}
          {isCompleted && (
            <span style="font-size:0.6875rem;font-weight:500;padding:1px 6px;border-radius:9999px;background:var(--success-soft, rgba(16,185,129,0.1));color:var(--success);border:1px solid rgba(16,185,129,0.2);">
              Applied
            </span>
          )}
          {isFailed && (
            <span style="font-size:0.6875rem;font-weight:500;padding:1px 6px;border-radius:9999px;background:var(--error-soft, rgba(239,68,68,0.1));color:var(--error);border:1px solid rgba(239,68,68,0.2);">
              Failed
            </span>
          )}
        </div>
      </div>

      {tool.result && !tool.tool.startsWith("artifact_") && (
        <div style="padding:0.5rem 0.75rem;font-family:monospace;font-size:0.6875rem;color:var(--text-secondary);overflow-x:auto;user-select:text;-webkit-user-select:text;line-height:1.55;">
          {typeof tool.result === "object" ? (
            <div style="display:flex;flex-direction:column;gap:3px;">
              {Object.entries(tool.result).map(([k, v]) => (
                <div key={k} style="display:flex;align-items:baseline;gap:0.5rem;">
                  <span style="color:var(--text-secondary);flex-shrink:0;">{k}:</span>
                  <span style="color:var(--text-primary);font-weight:500;word-break:break-word;">{formatValue(v)}</span>
                </div>
              ))}
            </div>
          ) : (
            String(tool.result)
          )}
        </div>
      )}
      {tool.result && tool.tool.startsWith("artifact_") && (typeof tool.result === "object" ? tool.result.error : null) && (
        <div style="padding:0.4rem 0.75rem;font-size:0.7rem;color:var(--error,#ef4444);">
          {String(tool.result.error)}
        </div>
      )}
    </div>
  );
});
