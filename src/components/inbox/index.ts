// src/components/inbox/index.ts
//
// Barrel export for all Inbox components.
// Import from "~/components/inbox" in page routes.

export { MailboxSidebar } from "./MailboxSidebar";
export type { MailboxSidebarProps } from "./MailboxSidebar";

export { ThreadList } from "./ThreadList";
export type { ThreadListProps } from "./ThreadList";

export { ThreadSlideOver } from "./ThreadSlideOver";
export type { ThreadSlideOverProps } from "./ThreadSlideOver";

export { ComposeModal } from "./ComposeModal";
export type { ComposeModalProps } from "./ComposeModal";

export { RulesSlideOver } from "./RulesSlideOver";
export type { RulesSlideOverProps } from "./RulesSlideOver";

export { MailboxSetupWizard } from "./MailboxSetupWizard";
export type { MailboxSetupWizardProps } from "./MailboxSetupWizard";

export { InboxSelectPopover } from "./InboxSelectPopover";
export type { InboxSelectPopoverProps, InboxSelectOption, InboxOptionIcon } from "./InboxSelectPopover";

