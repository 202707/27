import { component$ } from "@builder.io/qwik";
import { useAppContext } from "~/lib/app-context";

interface TitleBarProps {
  title?: string;
}

export default component$<TitleBarProps>(({ title }) => {
  const ctx = useAppContext();
  const activeProfile = ctx.profiles.value.find((p: any) => p.id === ctx.activeProfileId.value);
  const profileName = activeProfile?.title ?? ctx.org.value?.name ?? "";

  return (
    <div
      data-tauri-drag-region
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        height: "2rem",
        zIndex: 9999,
        background: "transparent",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        pointerEvents: "none",
      }}
    >
      {profileName && title && (
        <span style="font-size:0.75rem;font-weight:500;color:var(--text-secondary);display:flex;align-items:center;gap:0.375rem;white-space:nowrap;user-select:none;">
          <span>{profileName}</span>
          <span style="opacity:0.5;">—</span>
          <span>{title}</span>
        </span>
      )}
    </div>
  );
});
