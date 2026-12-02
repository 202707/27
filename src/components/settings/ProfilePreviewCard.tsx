// src/components/settings/ProfilePreviewCard.tsx
//
// Sticky live profile preview card rendered alongside Profile Info / Social Links / Profile Theme tabs.

import { component$, useStylesScoped$ } from "@builder.io/qwik";
import { LuUser } from "@qwikest/icons/lucide";
import { PROFILE_THEME_DEFAULT, normalizeProfileTheme, resolvePatternStyle } from "~/lib/profile-theme";
import { SOCIAL_LINK_DEFINITIONS, type ProfileFormStore } from "./profile-form";

interface ProfilePreviewCardProps {
  form: ProfileFormStore;
  isThemeMode: boolean;
}

const PREVIEW_STYLES = `
.preview-card {
  background: transparent;
  color: var(--text-primary);
  display: flex;
  flex-direction: column;
  gap: 1rem;
  position: sticky;
  top: 2.5rem;
}

.preview-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.9rem;
  text-align: center;
}

.preview-avatar {
  width: 5.5rem;
  height: 5.5rem;
  border-radius: 50%;
  overflow: hidden;
  border: 2px solid rgba(255, 255, 255, 0.2);
  background: rgba(148, 163, 184, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
}

.preview-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.preview-username {
  margin: 0;
  font-size: 1rem;
  color: var(--text-secondary);
}

.preview-bio {
  font-size: 0.92rem;
  line-height: 1.6;
  color: var(--text-secondary);
}

.social-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  justify-content: center;
}

.social-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.35rem 0.75rem;
  border-radius: 999px;
  font-size: 0.78rem;
  background: var(--muted);
  color: var(--text-primary);
}
`;

function buildThemeContainerStyle(form: ProfileFormStore): string {
  const previewTheme = normalizeProfileTheme({ ...PROFILE_THEME_DEFAULT, ...form.themeForm });
  const patternStyle = resolvePatternStyle(previewTheme.backgroundPattern, previewTheme);
  const backgroundImages: string[] = [];
  if (previewTheme.backgroundImageUrl) backgroundImages.push(`url(${previewTheme.backgroundImageUrl})`);
  if (patternStyle.backgroundImage) backgroundImages.push(patternStyle.backgroundImage);

  const containerStyle: Record<string, string> = {
    backgroundColor: previewTheme.backgroundColor,
    color: previewTheme.textColor,
    borderColor: previewTheme.borderColor,
    "--card-button-bg": previewTheme.cardButtonColor,
    backgroundImage: backgroundImages.length > 0 ? backgroundImages.join(", ") : "none",
  };
  if (patternStyle.backgroundSize) containerStyle.backgroundSize = patternStyle.backgroundSize;
  if (patternStyle.backgroundPosition) containerStyle.backgroundPosition = patternStyle.backgroundPosition;
  if (patternStyle.backgroundRepeat) containerStyle.backgroundRepeat = patternStyle.backgroundRepeat;

  return Object.entries(containerStyle)
    .map(([k, v]) => `${k.startsWith("--") ? k : k.replace(/([A-Z])/g, "-$1").toLowerCase()}:${v}`)
    .join(";");
}

export const ProfilePreviewCard = component$<ProfilePreviewCardProps>((props) => {
  useStylesScoped$(PREVIEW_STYLES);

  const containerStyleStr = props.isThemeMode ? buildThemeContainerStyle(props.form) : "";
  const socialPreview = SOCIAL_LINK_DEFINITIONS
    .map((d) => {
      const v = props.form.socialLinks[d.key];
      if (!v) return null;
      return { key: d.key, label: d.label };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  return (
    <div style={`position:sticky; top:2.5rem; ${containerStyleStr}`}>
      <div class="preview-card">
        <div class="preview-header">
          <div class="preview-avatar">
            {props.form.avatarPreview
              ? <img src={props.form.avatarPreview} alt="Profile" width="32" height="32" />
              : <LuUser class="w-8 h-8" />}
          </div>
          <h2 class="preview-username">@{props.form.slug || "your-username"}</h2>
        </div>
        {props.form.bio && <p class="preview-bio" style="text-align: center;">{props.form.bio}</p>}

        <div class="social-chips">
          {socialPreview.map((item) => (
            <span key={item.key} class="social-chip">
              {item.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
});
