import { component$, useSignal, useTask$, useVisibleTask$, useStylesScoped$, $, type Signal } from "@builder.io/qwik";
import type { PropFunction } from "@builder.io/qwik";
import { designSystem } from "~/lib/design-system";
import { SlideOver } from "~/components/SlideOver";
import {
  LuFolder,
  LuUpload,
  LuChevronDown,
  LuChevronRight,
  LuTrash2,
  LuPlus,
  LuX,
  LuPalette,
  LuImage,
  LuLink,
  LuLayers,
  LuDownload,
  LuFileText,
  LuUsers,
  LuSparkles,
  LuType,
  LuCopy,
  LuCheck,
} from "@qwikest/icons/lucide";
import { ComponentSchemas, ComponentDefaultData } from "~/components/page/SectionSchemas";
import { buildResourceShareLink } from "~/components/pagex/LeadCapture";
import { TipTapEditor } from "~/components/TipTapEditor";
import { CATEGORY_GROUPS } from "~/components/PageTypesModal";
import { getProfile } from "~/lib/ipc";
import { MediaPickerModal, type MediaItem } from "~/components/media/MediaPickerModal";
import { MediaModal } from "~/components/media/MediaModal";

const { typography } = designSystem;
const RADIUS = "0.5rem";

const ALL_CATEGORIES = Object.values(CATEGORY_GROUPS).flat().filter(
  (c, i, self) => c.slug !== "all" && c.slug !== "about" && self.findIndex((t) => t.slug === c.slug) === i
);

interface SectionEditorModalProps {
  sectionKey: string;
  isOpen: boolean;
  onClose$: PropFunction<() => void>;
  onUpdate$?: PropFunction<(data: any) => void>;
  sectionData?: any;
  customSchema?: any[];
  customTitle?: string;
  pageShareBaseUrl?: string;
  children?: any;
}

export const SectionEditorModal = component$<SectionEditorModalProps>((props) => {
  const localOpen = useSignal(false);
  const formData = useSignal<any>({});
  const lastKey = useSignal('');
  const mediaPickerOpen = useSignal(false);
  const mediaUploadOpen = useSignal(false);
  const activeImagePath = useSignal<string>("");

  useTask$(({ track }) => {
    const propOpen = track(() => props.isOpen);
    const key      = track(() => props.sectionKey);

    localOpen.value = propOpen;

    if (propOpen) {
      lastKey.value = key;
      const defaultData = ComponentDefaultData[key] || ComponentDefaultData[key.toLowerCase()] || {};
      let rawData = props.sectionData;
      if (Array.isArray(rawData)) rawData = { images: rawData };
      const initial = (rawData && typeof rawData === 'object' && Object.keys(rawData).length > 0)
        ? { ...defaultData, ...rawData }
        : defaultData;
      formData.value = JSON.parse(JSON.stringify(initial));
    }
  });

  const handleFormChange$ = $(async (newData: any) => {
    formData.value = newData;
    if (props.onUpdate$) {
      await props.onUpdate$(JSON.parse(JSON.stringify(newData)));
    }
  });

  const handleClose$ = $(async () => {
    const snapshot = JSON.parse(JSON.stringify(formData.value));
    localOpen.value = false;

    if (props.onUpdate$) {
      await props.onUpdate$(snapshot);
    }

    if (props.onClose$) {
      await props.onClose$();
    }
  });

  const schema = (props.customSchema && Array.isArray(props.customSchema) && props.customSchema.length > 0)
    ? props.customSchema
    : (ComponentSchemas[props.sectionKey] || ComponentSchemas[props.sectionKey.toLowerCase()]);

  const keyDisplayMap: Record<string, string> = {
    skill_drop: "Drops & Files",
    skillDrop: "Drops & Files",
    skill_gate: "Drops & Files",
    skillGate: "Drops & Files",
    drops_showcase: "Drops & Files (Full)",
    dropsShowcase: "Drops & Files (Full)",
    skill_drop_full: "Drops & Files (Full)",
    skillDropFull: "Drops & Files (Full)",
    chat_drop: "Chat Drop",
    chatDrop: "Chat Drop",
    chat_gate: "Chat Drop",
    chatGate: "Chat Drop",
    resource_vault: "Resource Vault",
    resourceVault: "Resource Vault",
    vault: "Resource Vault",
  };

  const modalTitle = props.customTitle
    ? props.customTitle
    : keyDisplayMap[props.sectionKey] ||
      props.sectionKey.replace(/_/g, ' ').replace(/([A-Z])/g, ' $1').replace(/\b\w/g, (c) => c.toUpperCase()).trim();

  return (
    <>
      <SlideOver
        open={localOpen}
        title={modalTitle}
        subtitle="Inspector"
        width="500px"
        noPadding={true}
        onClose$={handleClose$}
      >
        {schema ? (
          <DynamicFormRenderer
            schema={schema}
            data={formData.value}
            pageShareBaseUrl={props.pageShareBaseUrl}
            onUpdate$={handleFormChange$}
            onOpenMediaPicker$={$((path: string) => {
              activeImagePath.value = path;
              mediaPickerOpen.value = true;
            })}
            onOpenMediaUpload$={$((path: string) => {
              activeImagePath.value = path;
              mediaUploadOpen.value = true;
            })}
          />
        ) : (
          <p style={{ padding: "1.25rem", margin: 0, color: "var(--text-secondary)", fontSize: typography.sizes.sm }}>
            Specific form fields for <strong>{props.sectionKey}</strong> will appear here. You can edit text and images directly on the canvas.
          </p>
        )}

        <div
          q:slot="footer"
          style={{
            padding: "0.75rem 1rem",
            borderTop: "1px solid var(--border)",
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            background: "var(--surface-2)",
          }}
        >
          <button
            type="button"
            onClick$={handleClose$}
            style={{
              height: "2.125rem",
              padding: "0 1.25rem",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              background: "var(--button-primary-bg)",
              color: "var(--button-primary-text)",
              border: "none",
              borderRadius: RADIUS,
              fontSize: "0.8125rem",
              fontWeight: "600",
              cursor: "pointer",
            }}
          >
            Done
          </button>
        </div>
      </SlideOver>

      {/* Mounted outside SectionEditorModal's transformed SlideOver so positioning & z-index are clean */}
      <MediaPickerModal
        open={mediaPickerOpen}
        filterType="all"
        zIndex={100020}
        onSelected$={$((media: MediaItem) => {
          const selectedUrl = media.url || media.local_url || "";
          if (activeImagePath.value && selectedUrl) {
            handleFormChange$(setValueByPath(formData.value, activeImagePath.value, selectedUrl));
          }
        })}
      />

      <MediaModal
        open={mediaUploadOpen}
        zIndex={100040}
        onUploaded$={$((media: MediaItem) => {
          const uploadedUrl = media.url || media.local_url || "";
          if (activeImagePath.value && uploadedUrl) {
            handleFormChange$(setValueByPath(formData.value, activeImagePath.value, uploadedUrl));
          }
        })}
      />
    </>
  );
});

const inspectorRowStyle = {
  display: "grid",
  gridTemplateColumns: "112px minmax(0, 1fr)",
  alignItems: "center",
  gap: "0.625rem",
  minHeight: "2.125rem",
};

const inspectorRowLabelStyle = {
  fontSize: "0.78125rem",
  fontWeight: "500" as const,
  color: "var(--text-secondary)",
  lineHeight: 1.3,
  display: "inline-flex",
  alignItems: "center",
  gap: "0.375rem",
  minWidth: 0,
};

export const FieldLabel = component$<{ label: string; name?: string; type?: string }>(({ label }) => {
  return (
    <label
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.375rem",
        fontSize: "0.78125rem",
        fontWeight: 500,
        color: "var(--text-secondary)",
        marginBottom: "0.375rem",
      }}
    >
      {label}
    </label>
  );
});

const isImageFieldName = (name?: string, type?: string) => {
  if (type === 'array' || type === 'select' || type === 'richtext' || type === 'html' || type === 'textarea' || type === 'category_toggles') {
    return false;
  }
  if (type === 'image' || type === 'media') return true;
  const n = (name || '').toLowerCase();
  if (n === 'images' || n === 'photos' || n === 'items' || n === 'slides' || n === 'list') return false;
  return (
    n.includes('image') ||
    n.includes('photo') ||
    n.includes('avatar') ||
    n.includes('logo') ||
    n.includes('banner') ||
    n.includes('cover') ||
    n.includes('thumb')
  );
};

const isUrlFieldName = (name?: string, type?: string) => {
  if (type === 'array' || type === 'select' || type === 'richtext' || type === 'html' || type === 'textarea' || type === 'category_toggles' || type === 'color') {
    return false;
  }
  if (isImageFieldName(name, type)) return false;
  if (type === 'url' || type === 'file' || type === 'link') return true;
  const n = (name || '').toLowerCase();
  if (n.includes('post')) return false;
  return n === 'url' || n.endsWith('url') || n.endsWith('link') || n === 'href';
};

const isColorField = (name?: string, type?: string) => {
  if (type === 'color') return true;
  if (type === 'array' || type === 'select' || type === 'richtext' || type === 'html' || type === 'textarea' || type === 'category_toggles') {
    return false;
  }
  const n = (name || '').toLowerCase();
  return (
    n.endsWith('color') ||
    n.endsWith('colour') ||
    n.includes('color') ||
    n.includes('colour') ||
    n.includes('highlight') ||
    n.includes('bgcolor') ||
    n.endsWith('bg')
  );
};

export const cleanTextValue = (val: any): string => {
  if (typeof val !== 'string') return typeof val === 'number' ? String(val) : '';
  return val
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<br\s*\/?[^>]*>/gi, '<br>')
    .replace(/<\/?(?:span|div|p)[^>]*>/gi, '')
    .replace(/<(?!\/?br\b)[^>]*>/gi, '')
    .trim();
};

const cleanInlineInputValue = (val: any): string => {
  if (typeof val !== 'string') return typeof val === 'number' ? String(val) : '';
  return val
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<br\s*\/?[^>]*>/gi, '<br>')
    .replace(/<\/?(?:span|div|p)[^>]*>/gi, '')
    .replace(/<(?!\/?br\b)[^>]*>/gi, '');
};

const setValueByPath = (obj: any, path: string, value: any): any => {
  const parts = path.split('.');
  const clone = Array.isArray(obj) ? [...obj] : { ...(obj || {}) };
  let cur: any = clone;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    const nextIsIdx = !isNaN(Number(parts[i + 1]));
    const existing = cur[key];
    cur[key] = Array.isArray(existing)
      ? [...existing]
      : existing && typeof existing === 'object'
        ? { ...existing }
        : nextIsIdx
          ? []
          : {};
    cur = cur[key];
  }
  cur[parts[parts.length - 1]] = value;
  return clone;
};

const renderGroupIcon = (title: string) => {
  const t = title.toLowerCase();
  if (t.includes("appearance") || t.includes("color")) {
    return <LuPalette style={{ width: "0.8125rem", height: "0.8125rem", color: "var(--text-secondary)", flexShrink: 0 }} />;
  }
  if (t.includes("download") || t.includes("pack")) {
    return <LuDownload style={{ width: "0.8125rem", height: "0.8125rem", color: "var(--text-secondary)", flexShrink: 0 }} />;
  }
  if (t.includes("inside") || t.includes("prompt") || t.includes("use") || t.includes("file")) {
    return <LuFileText style={{ width: "0.8125rem", height: "0.8125rem", color: "var(--text-secondary)", flexShrink: 0 }} />;
  }
  if (t.includes("creator") || t.includes("action") || t.includes("gate")) {
    return <LuUsers style={{ width: "0.8125rem", height: "0.8125rem", color: "var(--text-secondary)", flexShrink: 0 }} />;
  }
  if (t.includes("card") || t.includes("step")) {
    return <LuSparkles style={{ width: "0.8125rem", height: "0.8125rem", color: "var(--text-secondary)", flexShrink: 0 }} />;
  }
  return <LuLayers style={{ width: "0.8125rem", height: "0.8125rem", color: "var(--text-secondary)", flexShrink: 0 }} />;
};

const renderInlineFieldIcon = (name?: string, type?: string) => {
  const n = (name || "").toLowerCase();
  if (isColorField(name, type)) {
    return <LuPalette style={{ width: "0.75rem", height: "0.75rem", opacity: 0.7, flexShrink: 0 }} />;
  }
  if (isImageFieldName(name, type)) {
    return <LuImage style={{ width: "0.75rem", height: "0.75rem", opacity: 0.7, flexShrink: 0 }} />;
  }
  if (n.includes("url") || n.includes("link") || n.includes("href")) {
    return <LuLink style={{ width: "0.75rem", height: "0.75rem", opacity: 0.7, flexShrink: 0 }} />;
  }
  return null;
};

const InspectorGroupHeader = component$<{ title: string; first?: boolean }>(({ title, first = false }) => {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        paddingTop: first ? "0.125rem" : "0.75rem",
        marginTop: first ? "0" : "0.25rem",
        borderTop: first ? "none" : "1px solid var(--border)",
        marginBottom: "0.125rem",
      }}
    >
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "0.375rem",
          fontSize: "0.75rem",
          fontWeight: 600,
          color: "var(--text-primary)",
          letterSpacing: "0.01em",
        }}
      >
        {renderGroupIcon(title)}
        <span>{title}</span>
      </span>
    </div>
  );
});

const ImageControl = component$<{
  label: string;
  value: string;
  isImage?: boolean;
  onUpdate$: PropFunction<(val: string) => void>;
  onBrowse$: PropFunction<() => void>;
  onUpload$: PropFunction<() => void>;
}>(({ label, value, isImage = true, onUpdate$, onBrowse$, onUpload$ }) => {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
      <div style={inspectorRowStyle}>
        <span style={inspectorRowLabelStyle} title={label}>
          {isImage ? (
            <LuImage style={{ width: "0.75rem", height: "0.75rem", opacity: 0.7, flexShrink: 0 }} />
          ) : (
            <LuLink style={{ width: "0.75rem", height: "0.75rem", opacity: 0.7, flexShrink: 0 }} />
          )}
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
        </span>
        <div style={{ display: "flex", gap: "0.375rem", alignItems: "center", minWidth: 0 }}>
          <input
            type="text"
            class="bk-field-box bk-input"
            value={value}
            onInput$={(e) => {
              onUpdate$((e.target as HTMLInputElement).value);
            }}
            placeholder="https://"
            style={{ flex: 1, minWidth: 0 }}
          />
          <button
            type="button"
            class="bk-icon-btn"
            title="Browse Media Library"
            onClick$={onBrowse$}
          >
            <LuFolder style={{ width: "0.9375rem", height: "0.9375rem" }} />
          </button>
          <button
            type="button"
            class="bk-icon-btn bk-icon-btn-primary"
            title="Upload New File"
            onClick$={onUpload$}
          >
            <LuUpload style={{ width: "0.9375rem", height: "0.9375rem" }} />
          </button>
        </div>
      </div>

      {isImage && value && (
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", paddingLeft: "122px" }}>
          <img
            src={value}
            alt="Preview"
            width={24}
            height={24}
            onError$={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
            style={{ width: "1.5rem", height: "1.5rem", borderRadius: RADIUS, objectFit: "cover", border: "1px solid var(--border)", background: "var(--surface-1)", flexShrink: 0 }}
          />
          <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {value}
          </span>
        </div>
      )}
    </div>
  );
});

const ColorControl = component$<{
  label: string;
  value: string;
  onUpdate$: PropFunction<(val: string) => void>;
}>(({ label, value, onUpdate$ }) => {
  const rawVal = value || '';
  let hexValue = '#000000';
  if (rawVal.startsWith('#') && (rawVal.length === 4 || rawVal.length === 7)) {
    hexValue = rawVal.length === 4
      ? `#${rawVal[1]}${rawVal[1]}${rawVal[2]}${rawVal[2]}${rawVal[3]}${rawVal[3]}`
      : rawVal;
  } else if (rawVal.startsWith('rgb')) {
    const match = rawVal.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (match) {
      hexValue = '#' +
        ('0' + parseInt(match[1], 10).toString(16)).slice(-2) +
        ('0' + parseInt(match[2], 10).toString(16)).slice(-2) +
        ('0' + parseInt(match[3], 10).toString(16)).slice(-2);
    }
  }

  const displayBg = rawVal && rawVal !== 'transparent'
    ? rawVal
    : 'repeating-linear-gradient(45deg, rgba(150,150,150,0.3) 0, rgba(150,150,150,0.3) 25%, transparent 0, transparent 50%)';

  return (
    <div style={inspectorRowStyle}>
      <span style={inspectorRowLabelStyle} title={label}>
        <LuPalette style={{ width: "0.75rem", height: "0.75rem", opacity: 0.7, flexShrink: 0 }} />
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
      </span>
      <div class="bk-field-box bk-color-wrap">
        <label
          title="Pick color"
          style={{
            width: "1.25rem",
            height: "1.25rem",
            borderRadius: RADIUS,
            border: "1px solid var(--border)",
            background: displayBg,
            cursor: "pointer",
            position: "relative",
            overflow: "hidden",
            flexShrink: 0,
          }}
        >
          <input
            type="color"
            value={hexValue}
            onInput$={(e) => {
              onUpdate$((e.target as HTMLInputElement).value);
            }}
            style={{
              opacity: 0,
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              cursor: "pointer",
              border: "none",
              padding: 0,
            }}
          />
        </label>
        <input
          type="text"
          class="bk-field-inner"
          value={rawVal}
          onInput$={(e) => {
            onUpdate$((e.target as HTMLInputElement).value);
          }}
          placeholder="var(--surface-1)"
          style={{
            flex: 1,
            minWidth: 0,
            background: "transparent",
            border: "none",
            outline: "none",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            fontSize: "0.78125rem",
            padding: 0,
          }}
        />
        {rawVal && (
          <button
            type="button"
            title="Clear color"
            onClick$={() => onUpdate$("")}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "1.25rem",
              height: "1.25rem",
              background: "transparent",
              color: "var(--text-secondary)",
              border: "none",
              borderRadius: RADIUS,
              cursor: "pointer",
              padding: 0,
              flexShrink: 0,
            }}
          >
            <LuX style={{ width: "0.75rem", height: "0.75rem" }} />
          </button>
        )}
      </div>
    </div>
  );
});

const ArrayFieldEditor = component$<{
  field: any;
  items: any[];
  pathPrefix: string;
  expandedItems: Signal<Record<string, boolean>>;
  activeSubTabs: Signal<Record<string, string>>;
  onArrayUpdate$: PropFunction<(newItems: any[]) => void>;
  onOpenImagePicker$: PropFunction<(path: string) => void>;
  onOpenImageUpload$: PropFunction<(path: string) => void>;
  shareBaseUrl?: string;
  depth?: number;
}>(({
  field,
  items,
  pathPrefix,
  expandedItems,
  activeSubTabs,
  onArrayUpdate$,
  onOpenImagePicker$,
  onOpenImageUpload$,
  shareBaseUrl,
  depth = 0,
}) => {
  const copiedShareKey = useSignal<string | null>(null);
  const isShareableDropList = field.name === "resources" || field.name === "drops";
  const subfields = field.fields || field.subfields || [];
  const subTabs: string[] = [];
  for (const sf of subfields) {
    if (sf.tab && !subTabs.includes(sf.tab)) subTabs.push(sf.tab);
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "0.5rem",
        paddingTop: depth > 0 ? "0.25rem" : "0.5rem",
      }}
    >
      {/* Header Row with inline Add button */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.5rem",
        }}
      >
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.375rem",
            fontSize: "0.78125rem",
            fontWeight: 600,
            color: "var(--text-primary)",
          }}
        >
          <LuLayers style={{ width: "0.8125rem", height: "0.8125rem", color: "var(--text-secondary)" }} />
          <span>{field.label}</span>
        </span>
        <button
          type="button"
          class="bk-add-btn"
          onClick$={() => {
            const nextIdx = items.length;
            const blankItem: Record<string, any> = {};
            for (const sf of subfields) {
              blankItem[sf.name] = sf.type === 'array' ? [] : '';
            }
            const newItems = [...items, blankItem];
            expandedItems.value = {
              ...expandedItems.value,
              [`${pathPrefix}-${nextIdx}`]: true,
            };
            onArrayUpdate$(newItems);
          }}
        >
          <LuPlus style={{ width: "0.75rem", height: "0.75rem" }} />
          <span>{field.addLabel ? field.addLabel.replace(/^\+\s*/, '') : "Add"}</span>
        </button>
      </div>

      {items.length === 0 ? (
        <div
          style={{
            padding: "0.75rem",
            borderRadius: RADIUS,
            background: "var(--field-fill, var(--surface-1))",
            color: "var(--text-secondary)",
            fontSize: "0.75rem",
            textAlign: "center",
          }}
        >
          No items yet. Click Add above to create one.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
          {items.map((rawItem: any, idx: number) => {
            const item = typeof rawItem === 'string' ? { text: rawItem } : (rawItem || {});
            const itemKey = `${pathPrefix}-${idx}`;
            const isExpanded = !!expandedItems.value[itemKey];
            const itemTitle =
              item.title ||
              item.name ||
              item.headline ||
              item.label ||
              item.text ||
              item.value ||
              item.eyebrow ||
              item.breadcrumb ||
              `Item ${idx + 1}`;

            const currentSubTab = subTabs.length > 0
              ? (subTabs.includes(activeSubTabs.value[itemKey]) ? activeSubTabs.value[itemKey] : subTabs[0])
              : "";
            const visibleSubfields = subTabs.length > 0
              ? subfields.filter((sf: any) => (sf.tab || subTabs[0]) === currentSubTab)
              : subfields;

            return (
              <div
                key={`item-${pathPrefix}-${idx}`}
                class={`bk-array-card ${isExpanded ? "expanded" : ""}`}
                style={{
                  background: "var(--surface-1)",
                }}
              >
                {/* Compact Row Header */}
                <div
                  class="bk-array-header"
                  style={{
                    background: isExpanded ? "var(--field-fill, var(--surface-1))" : "transparent",
                  }}
                  onClick$={() => {
                    expandedItems.value = {
                      ...expandedItems.value,
                      [itemKey]: !isExpanded,
                    };
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", minWidth: 0, flex: 1, overflow: "hidden" }}>
                    {isExpanded ? (
                      <LuChevronDown style={{ width: "0.875rem", height: "0.875rem", color: "var(--text-secondary)", flexShrink: 0 }} />
                    ) : (
                      <LuChevronRight style={{ width: "0.875rem", height: "0.875rem", color: "var(--text-secondary)", flexShrink: 0 }} />
                    )}
                    <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)", flexShrink: 0 }}>
                      #{idx + 1}
                    </span>
                    <span
                      style={{
                        fontSize: "0.8125rem",
                        fontWeight: 500,
                        color: "var(--text-primary)",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {itemTitle}
                    </span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.25rem", flexShrink: 0 }}>
                    {isShareableDropList && (() => {
                      const rowShareUrl = buildResourceShareLink(shareBaseUrl, item.slug, item.title || item.name, idx);
                      if (!rowShareUrl) return null;
                      const isRowCopied = copiedShareKey.value === itemKey;
                      return (
                        <button
                          type="button"
                          title={`Copy share link: ${rowShareUrl}`}
                          onClick$={async (e) => {
                            e.stopPropagation();
                            try {
                              if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
                                await navigator.clipboard.writeText(rowShareUrl);
                              }
                              copiedShareKey.value = itemKey;
                              setTimeout(() => {
                                if (copiedShareKey.value === itemKey) copiedShareKey.value = null;
                              }, 1800);
                            } catch {
                              // Ignore clipboard errors
                            }
                          }}
                          style={{
                            background: "transparent",
                            border: "none",
                            color: isRowCopied ? "var(--success, #10B981)" : "var(--text-secondary)",
                            cursor: "pointer",
                            padding: "4px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            borderRadius: RADIUS,
                            flexShrink: 0,
                          }}
                        >
                          {isRowCopied ? (
                            <LuCheck style={{ width: "0.8125rem", height: "0.8125rem" }} />
                          ) : (
                            <LuCopy style={{ width: "0.8125rem", height: "0.8125rem" }} />
                          )}
                        </button>
                      );
                    })()}
                    <button
                      type="button"
                      title="Delete item"
                      onClick$={(e) => {
                        e.stopPropagation();
                        const newItems = [...items];
                        newItems.splice(idx, 1);
                        onArrayUpdate$(newItems);
                      }}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: "var(--text-secondary)",
                        cursor: "pointer",
                        padding: "4px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        borderRadius: RADIUS,
                        flexShrink: 0,
                      }}
                    >
                      <LuTrash2 style={{ width: "0.8125rem", height: "0.8125rem" }} />
                    </button>
                  </div>
                </div>

                {/* Expanded Body */}
                {isExpanded && (
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "0.5rem",
                      padding: "0.75rem",
                      borderTop: "1px solid var(--border)",
                      background: "var(--surface-2)",
                    }}
                  >
                    {isShareableDropList && (() => {
                      const shareUrl = buildResourceShareLink(shareBaseUrl, item.slug, item.title || item.name, idx);
                      const isCopied = copiedShareKey.value === itemKey;
                      return (
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "0.375rem",
                            padding: "0.375rem 0.5rem",
                            borderRadius: RADIUS,
                            background: "var(--surface-1)",
                            border: "1px solid var(--border)",
                          }}
                        >
                          <LuLink style={{ width: "0.75rem", height: "0.75rem", color: "var(--text-secondary)", flexShrink: 0 }} />
                          {shareUrl ? (
                            <>
                              <span
                                title={shareUrl}
                                style={{
                                  flex: 1,
                                  minWidth: 0,
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                  fontSize: "0.71875rem",
                                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                                  color: "var(--text-secondary)",
                                }}
                              >
                                {shareUrl}
                              </span>
                              <button
                                type="button"
                                onClick$={async () => {
                                  try {
                                    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
                                      await navigator.clipboard.writeText(shareUrl);
                                    }
                                    copiedShareKey.value = itemKey;
                                    setTimeout(() => {
                                      if (copiedShareKey.value === itemKey) copiedShareKey.value = null;
                                    }, 1800);
                                  } catch {
                                    // Ignore clipboard errors
                                  }
                                }}
                                style={{
                                  border: "none",
                                  background: isCopied ? "var(--surface-2)" : "var(--surface-2)",
                                  color: isCopied ? "var(--success, #10B981)" : "var(--text-primary)",
                                  boxShadow: "0 1px 2px rgba(0, 0, 0, 0.08)",
                                  borderRadius: "0.375rem",
                                  padding: "0.1875rem 0.5rem",
                                  fontSize: "0.6875rem",
                                  fontWeight: 600,
                                  cursor: "pointer",
                                  flexShrink: 0,
                                }}
                              >
                                {isCopied ? "Copied" : "Copy"}
                              </button>
                            </>
                          ) : (
                            <span
                              style={{
                                flex: 1,
                                minWidth: 0,
                                fontSize: "0.71875rem",
                                color: "var(--text-secondary)",
                              }}
                            >
                              Deploy to get link
                            </span>
                          )}
                        </div>
                      );
                    })()}
                    {/* Per-item Sub-tabs matching StoreTabs */}
                    {subTabs.length > 0 && (
                      <div
                        role="tablist"
                        aria-label={`${itemTitle} tabs`}
                        style={{
                          display: "grid",
                          gridTemplateColumns: `repeat(${subTabs.length}, minmax(0, 1fr))`,
                          gap: "0.25rem",
                          padding: "2px",
                          marginBottom: "0.25rem",
                          borderRadius: RADIUS,
                          background: "var(--surface-3)",
                        }}
                      >
                        {subTabs.map((st) => {
                          const active = currentSubTab === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              role="tab"
                              aria-selected={active}
                              onClick$={() => {
                                activeSubTabs.value = {
                                  ...activeSubTabs.value,
                                  [itemKey]: st,
                                };
                              }}
                              style={{
                                padding: "0.375rem 0.5rem",
                                border: "none",
                                borderRadius: "0.375rem",
                                background: active ? "var(--surface-2)" : "transparent",
                                color: active ? "var(--text-primary)" : "var(--text-secondary)",
                                boxShadow: active ? "0 1px 3px rgba(0, 0, 0, 0.1)" : "none",
                                fontWeight: 500,
                                fontSize: "0.75rem",
                                cursor: "pointer",
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                              }}
                            >
                              {st}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {visibleSubfields.map((subField: any, subIdx: number) => {
                      const subPath = `${pathPrefix}.${idx}.${subField.name}`;
                      const prevGroup = subIdx > 0 ? visibleSubfields[subIdx - 1]?.group : undefined;
                      const showGroupHeader = Boolean(subField.group && subField.group !== prevGroup);

                      const renderSubControl = () => {
                        if (subField.type === 'array') {
                          const nestedItems = Array.isArray(item[subField.name]) ? item[subField.name] : [];
                          return (
                            <ArrayFieldEditor
                              field={subField}
                              items={nestedItems}
                              pathPrefix={subPath}
                              expandedItems={expandedItems}
                              activeSubTabs={activeSubTabs}
                              depth={depth + 1}
                              onArrayUpdate$={$((newNested: any[]) => {
                                const newItems = [...items];
                                newItems[idx] = { ...item, [subField.name]: newNested };
                                onArrayUpdate$(newItems);
                              })}
                              onOpenImagePicker$={onOpenImagePicker$}
                              onOpenImageUpload$={onOpenImageUpload$}
                            />
                          );
                        }

                        if (isColorField(subField.name, subField.type)) {
                          return (
                            <ColorControl
                              label={subField.label}
                              value={item[subField.name] || ''}
                              onUpdate$={$((val: string) => {
                                const newItems = [...items];
                                newItems[idx] = { ...item, [subField.name]: val };
                                onArrayUpdate$(newItems);
                              })}
                            />
                          );
                        }

                        if (isImageFieldName(subField.name, subField.type) || isUrlFieldName(subField.name, subField.type)) {
                          const isImg = isImageFieldName(subField.name, subField.type);
                          return (
                            <ImageControl
                              label={subField.label}
                              value={item[subField.name] || ''}
                              isImage={isImg}
                              onUpdate$={$((val: string) => {
                                const newItems = [...items];
                                newItems[idx] = { ...item, [subField.name]: val };
                                onArrayUpdate$(newItems);
                              })}
                              onBrowse$={$(() => onOpenImagePicker$(subPath))}
                              onUpload$={$(() => onOpenImageUpload$(subPath))}
                            />
                          );
                        }

                        if (subField.type === 'richtext' || subField.type === 'html') {
                          return (
                            <div style={{ display: "flex", flexDirection: "column" }}>
                              <FieldLabel label={subField.label} />
                              <TipTapEditor
                                value={item[subField.name] || ''}
                                onChange$={$((html: string) => {
                                  const newItems = [...items];
                                  newItems[idx] = { ...item, [subField.name]: html };
                                  onArrayUpdate$(newItems);
                                })}
                              />
                            </div>
                          );
                        }

                        if (subField.type === 'textarea') {
                          const rawVal = item[subField.name] ?? (subField.name === 'code' ? item['codeText'] : (subField.name === 'codeText' ? item['code'] : ''));
                          const formatLine = (line: any) => {
                            if (typeof line === 'string') return cleanTextValue(line);
                            if (!line || typeof line !== 'object') return '';
                            if (line.type === 'header') return [line.left, line.right].filter(Boolean).join('  ');
                            if (line.type === 'divider') return '─────────────────────────────────────────────────────────────';
                            if (line.type === 'field') return [line.key, line.typeStr, line.req].filter(Boolean).join('  ');
                            if (line.text) return cleanTextValue(line.text.replace(/\n+$/, ''));
                            return JSON.stringify(line);
                          };
                          const textVal = Array.isArray(rawVal) ? rawVal.map(formatLine).join('\n') : cleanTextValue(rawVal);

                          return (
                            <div style={{ display: "flex", flexDirection: "column" }}>
                              <FieldLabel label={subField.label} />
                              <textarea
                                class="bk-field-box bk-textarea"
                                value={textVal}
                                onInput$={(e) => {
                                  const inputVal = cleanInlineInputValue((e.target as HTMLTextAreaElement).value);
                                  const newItems = [...items];
                                  const updatedItem = { ...item, [subField.name]: inputVal };
                                  if (subField.name === 'code' || subField.name === 'codeText') {
                                    updatedItem.code = inputVal.split('\n');
                                    updatedItem.codeText = inputVal;
                                  }
                                  newItems[idx] = updatedItem;
                                  onArrayUpdate$(newItems);
                                }}
                                style={{ minHeight: '76px', resize: 'vertical' }}
                              />
                            </div>
                          );
                        }

                        if (subField.type === 'select') {
                          return (
                            <div style={inspectorRowStyle}>
                              <span style={inspectorRowLabelStyle} title={subField.label}>
                                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{subField.label}</span>
                              </span>
                              <select
                                class="bk-field-box bk-input"
                                value={item[subField.name] || ''}
                                onChange$={(e) => {
                                  const newItems = [...items];
                                  newItems[idx] = { ...item, [subField.name]: (e.target as HTMLSelectElement).value };
                                  onArrayUpdate$(newItems);
                                }}
                              >
                                <option value="">{`-- Select ${subField.label} --`}</option>
                                {(subField.options || []).map((opt: string) => (
                                  <option key={opt} value={opt}>{String(opt)}</option>
                                ))}
                              </select>
                            </div>
                          );
                        }

                        const icon = renderInlineFieldIcon(subField.name, subField.type);
                        return (
                          <div style={inspectorRowStyle}>
                            <span style={inspectorRowLabelStyle} title={subField.label}>
                              {icon}
                              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{subField.label}</span>
                            </span>
                            <input
                              type="text"
                              class="bk-field-box bk-input"
                              value={cleanTextValue(item[subField.name])}
                              placeholder={subField.placeholder || undefined}
                              onInput$={(e) => {
                                const val = cleanInlineInputValue((e.target as HTMLInputElement).value);
                                const newItems = [...items];
                                newItems[idx] = { ...item, [subField.name]: val };
                                onArrayUpdate$(newItems);
                              }}
                            />
                          </div>
                        );
                      };

                      return (
                        <div key={`subfield-${currentSubTab}-${subField.name}-${subIdx}`} style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
                          {showGroupHeader && <InspectorGroupHeader title={subField.group} first={subIdx === 0} />}
                          {renderSubControl()}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});

export const DynamicFormRenderer = component$<{
  schema: any[];
  data: any;
  pageShareBaseUrl?: string;
  onUpdate$?: PropFunction<(data: any) => void>;
  onOpenMediaPicker$?: PropFunction<(path: string) => void>;
  onOpenMediaUpload$?: PropFunction<(path: string) => void>;
}>((props) => {
  useStylesScoped$(`
    :global(.bk-field-box) {
      border: 1px solid transparent !important;
      background: var(--field-fill, var(--surface-1));
      color: color-mix(in srgb, var(--text-primary) 80%, transparent);
      border-radius: 0.5rem;
      box-sizing: border-box;
      outline: none;
      transition: border-color 140ms ease, background-color 140ms ease;
    }

    :global(.bk-field-box:hover) {
      border-color: var(--border) !important;
    }

    :global(.bk-field-box:focus),
    :global(.bk-field-box:focus-within) {
      border-color: var(--accent, var(--text-secondary)) !important;
    }

    :global(.bk-input) {
      width: 100%;
      height: 2.125rem;
      padding: 0 0.6875rem;
      font-size: 0.8125rem;
    }

    :global(.bk-textarea) {
      width: 100%;
      padding: 0.5rem 0.6875rem;
      font-size: 0.8125rem;
      line-height: 1.5;
      font-family: inherit;
    }

    :global(.bk-color-wrap) {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      height: 2.125rem;
      padding: 0 0.5rem;
      min-width: 0;
    }

    :global(.bk-field-inner) {
      color: color-mix(in srgb, var(--text-primary) 80%, transparent);
    }

    :global(.bk-field-box::placeholder),
    :global(.bk-field-inner::placeholder) {
      color: var(--text-secondary);
      opacity: 0.65;
    }

    :global(.bk-icon-btn) {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.125rem;
      height: 2.125rem;
      padding: 0;
      background: var(--field-fill, var(--surface-1));
      color: var(--text-primary);
      border: 1px solid transparent;
      border-radius: 0.5rem;
      cursor: pointer;
      flex-shrink: 0;
      transition: border-color 140ms ease;
    }

    :global(.bk-icon-btn:hover) {
      border-color: var(--border);
    }

    :global(.bk-icon-btn-primary) {
      background: var(--button-primary-bg);
      color: var(--button-primary-text);
    }

    :global(.bk-add-btn) {
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
      padding: 0.25rem 0.625rem;
      background: var(--surface-1);
      color: var(--text-primary);
      border: 1px solid var(--border);
      border-radius: 0.5rem;
      cursor: pointer;
      font-size: 0.75rem;
      font-weight: 500;
      transition: background-color 140ms ease, border-color 140ms ease;
    }

    :global(.bk-add-btn:hover) {
      background: var(--field-fill, var(--surface-1));
      border-color: var(--text-secondary);
    }

    :global(.bk-array-card) {
      display: flex;
      flex-direction: column;
      border: 1px solid var(--border);
      border-radius: 0.5rem;
      overflow: hidden;
      transition: border-color 140ms ease;
    }

    :global(.bk-array-card.expanded) {
      border-color: var(--text-secondary);
    }

    :global(.bk-array-header) {
      display: flex;
      justify-content: space-between;
      align-items: center;
      height: 2.25rem;
      padding: 0 0.625rem;
      cursor: pointer;
      user-select: none;
    }
  `);

  const enabledCats = useSignal<string[]>(["links"]);
  const expandedItems = useSignal<Record<string, boolean>>({});
  const activeSubTabs = useSignal<Record<string, string>>({});

  const tabs: string[] = [];
  for (const f of props.schema) {
    if (f.tab && !tabs.includes(f.tab)) {
      tabs.push(f.tab);
    }
  }
  const activeTab = useSignal<string>(tabs[0] || "");
  useTask$(({ track }) => {
    const schema = track(() => props.schema);
    const nextTabs: string[] = [];
    for (const f of schema) {
      if (f.tab && !nextTabs.includes(f.tab)) nextTabs.push(f.tab);
    }
    if (!nextTabs.includes(activeTab.value)) {
      activeTab.value = nextTabs[0] || "";
    }
  });
  const currentTab = tabs.includes(activeTab.value) ? activeTab.value : (tabs[0] || "");
  const visibleFields = tabs.length > 0
    ? props.schema.filter((f) => (f.tab || tabs[0]) === currentTab)
    : props.schema;

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    try {
      const profile = await getProfile();
      if (profile?.enabled_categories) {
        const parsed = JSON.parse(profile.enabled_categories) as string[];
        enabledCats.value = [...new Set(["links", ...parsed])];
      }
    } catch { /* keep default */ }
  });

  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      {/* Top Tabs keep surface-3 for tab container and active tab item */}
      {tabs.length > 0 && (
        <div
          role="tablist"
          aria-label="Section inspector tabs"
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))`,
            gap: "0.25rem",
            padding: "0.625rem 1rem",
            borderBottom: "1px solid var(--border)",
            background: "var(--surface-3)",
            position: "sticky",
            top: "0",
            zIndex: 10,
          }}
        >
          {tabs.map((tabName) => {
            const isActive = currentTab === tabName;
            return (
              <button
                key={tabName}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick$={() => {
                  activeTab.value = tabName;
                }}
                style={{
                  padding: "0.4375rem 0.625rem",
                  border: "none",
                  borderRadius: "0.375rem",
                  background: isActive ? "var(--surface-2)" : "transparent",
                  color: isActive ? "var(--text-primary)" : "var(--text-secondary)",
                  boxShadow: isActive ? "0 1px 3px rgba(0, 0, 0, 0.1)" : "none",
                  fontWeight: 500,
                  fontSize: "0.8125rem",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  transition: "all 0.15s ease",
                }}
              >
                {tabName}
              </button>
            );
          })}
        </div>
      )}

      <div style={{ padding: "0.875rem 1rem", display: "flex", flexDirection: "column", gap: "0.5rem" }}>
        {visibleFields.map((field, fieldIdx) => {
          const prevGroup = fieldIdx > 0 ? visibleFields[fieldIdx - 1]?.group : undefined;
          const showGroupHeader = Boolean(field.group && field.group !== prevGroup);

          const renderFieldControl = () => {
            if (field.type === 'category_toggles') {
              const visObj = props.data?.[field.name] || {};
              const displayCategories = ALL_CATEGORIES.filter((c) => enabledCats.value.includes(c.slug));
              return (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                  <FieldLabel label={field.label} />
                  <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "0.5rem" }}>
                    {displayCategories.map((category) => {
                      const categorySlug = category.slug;
                      const isVisible = visObj[categorySlug]?.visible === true;
                      const Icon = category.icon;

                      return (
                        <div
                          key={categorySlug}
                          style={`display: flex; flex-direction: column; gap: 0.625rem; padding: 0.75rem; border-radius: ${RADIUS}; border: 1px solid ${isVisible ? 'var(--accent, #047EEC)' : 'var(--border)'}; background: var(--surface-1); transition: border-color 0.2s;`}
                        >
                          <div style="display: flex; align-items: center; justify-content: space-between;">
                            <div style="display: flex; align-items: center; gap: 0.5rem; font-weight: 500; font-size: 0.8125rem; color: var(--text-primary);">
                              {Icon && <Icon width={16} height={16} style="color: var(--accent, #047EEC); flex-shrink: 0;" />}
                              <span>{category.name}</span>
                            </div>
                            <button
                              type="button"
                              onClick$={() => {
                                const newVis = { ...visObj };
                                newVis[categorySlug] = {
                                  ...newVis[categorySlug],
                                  visible: !isVisible,
                                  title: newVis[categorySlug]?.title || category.name,
                                  description: newVis[categorySlug]?.description || category.description,
                                };
                                const newData = { ...props.data, [field.name]: newVis };
                                if (props.onUpdate$) props.onUpdate$(newData);
                              }}
                              style={`position: relative; width: 2.5rem; height: 1.375rem; border-radius: ${RADIUS}; border: none; padding: 0; cursor: pointer; background: ${isVisible ? "var(--accent, #047EEC)" : "var(--border)"}; transition: background-color 0.2s;`}
                            >
                              <span
                                style={`position: absolute; top: 50%; left: 0.15rem; width: 1.075rem; height: 1.075rem; border-radius: ${RADIUS}; background: var(--surface-2); transition: transform 0.2s; transform: ${isVisible ? 'translate(1.1rem, -50%)' : 'translate(0, -50%)'};`}
                              ></span>
                            </button>
                          </div>

                          {isVisible && (
                            <div style="display: flex; flex-direction: column; gap: 0.5rem; width: 100%;">
                              <input
                                type="text"
                                class="bk-field-box bk-input"
                                value={visObj[categorySlug]?.title ?? category.name}
                                onInput$={(e) => {
                                  const newVis = { ...visObj };
                                  newVis[categorySlug] = {
                                    ...newVis[categorySlug],
                                    title: (e.target as HTMLInputElement).value,
                                  };
                                  const newData = { ...props.data, [field.name]: newVis };
                                  if (props.onUpdate$) props.onUpdate$(newData);
                                }}
                                placeholder={category.name}
                              />
                              <textarea
                                rows={2}
                                class="bk-field-box bk-textarea"
                                value={visObj[categorySlug]?.description ?? category.description}
                                onInput$={(e) => {
                                  const newVis = { ...visObj };
                                  newVis[categorySlug] = {
                                    ...newVis[categorySlug],
                                    description: (e.target as HTMLTextAreaElement).value,
                                  };
                                  const newData = { ...props.data, [field.name]: newVis };
                                  if (props.onUpdate$) props.onUpdate$(newData);
                                }}
                                placeholder={category.description ?? "Add section description"}
                                style="resize: vertical;"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            }

            if (field.type === 'richtext' || field.type === 'html') {
              return (
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <FieldLabel label={field.label} />
                  <TipTapEditor
                    value={props.data?.[field.name] || ''}
                    onChange$={$((html: string) => {
                      const newData = { ...props.data, [field.name]: html };
                      if (props.onUpdate$) {
                        props.onUpdate$(newData);
                      }
                    })}
                  />
                </div>
              );
            }

            if (field.type === 'textarea') {
              const rawTop = props.data?.[field.name];
              const textVal = Array.isArray(rawTop)
                ? rawTop.map((l: any) => cleanTextValue(l)).join('\n')
                : cleanTextValue(rawTop);
              return (
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <FieldLabel label={field.label} />
                  <textarea
                    class="bk-field-box bk-textarea"
                    value={textVal}
                    onInput$={(e) => {
                      const val = cleanInlineInputValue((e.target as HTMLTextAreaElement).value);
                      const newData = { ...props.data, [field.name]: val };
                      if (props.onUpdate$) props.onUpdate$(newData);
                    }}
                    style={{ minHeight: '76px', resize: 'vertical' }}
                  />
                </div>
              );
            }

            if (field.type === 'array') {
              const items = props.data?.[field.name] || [];
              return (
                <ArrayFieldEditor
                  field={field}
                  items={items}
                  pathPrefix={field.name}
                  expandedItems={expandedItems}
                  activeSubTabs={activeSubTabs}
                  shareBaseUrl={props.data?.shareBaseUrl || props.pageShareBaseUrl}
                  onArrayUpdate$={$((newItems: any[]) => {
                    const newData = { ...props.data, [field.name]: newItems };
                    if (props.onUpdate$) props.onUpdate$(newData);
                  })}
                  onOpenImagePicker$={$((path: string) => {
                    if (props.onOpenMediaPicker$) props.onOpenMediaPicker$(path);
                  })}
                  onOpenImageUpload$={$((path: string) => {
                    if (props.onOpenMediaUpload$) props.onOpenMediaUpload$(path);
                  })}
                />
              );
            }

            if (isColorField(field.name, field.type)) {
              return (
                <ColorControl
                  label={field.label}
                  value={props.data?.[field.name] || ''}
                  onUpdate$={$((val: string) => {
                    const newData = { ...props.data, [field.name]: val };
                    if (props.onUpdate$) props.onUpdate$(newData);
                  })}
                />
              );
            }

            if (isImageFieldName(field.name, field.type) || isUrlFieldName(field.name, field.type)) {
              const isImg = isImageFieldName(field.name, field.type);
              return (
                <ImageControl
                  label={field.label}
                  value={props.data?.[field.name] || ''}
                  isImage={isImg}
                  onUpdate$={$((val: string) => {
                    const newData = { ...props.data, [field.name]: val };
                    if (props.onUpdate$) props.onUpdate$(newData);
                  })}
                  onBrowse$={$(() => {
                    if (props.onOpenMediaPicker$) props.onOpenMediaPicker$(field.name);
                  })}
                  onUpload$={$(() => {
                    if (props.onOpenMediaUpload$) props.onOpenMediaUpload$(field.name);
                  })}
                />
              );
            }

            if (field.type === 'select') {
              return (
                <div style={inspectorRowStyle}>
                  <span style={inspectorRowLabelStyle} title={field.label}>
                    <LuType style={{ width: "0.75rem", height: "0.75rem", opacity: 0.7, flexShrink: 0 }} />
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{field.label}</span>
                  </span>
                  <select
                    class="bk-field-box bk-input"
                    value={props.data?.[field.name] || ''}
                    onChange$={(e) => {
                      const newData = { ...props.data, [field.name]: (e.target as HTMLSelectElement).value };
                      if (props.onUpdate$) props.onUpdate$(newData);
                    }}
                  >
                    <option value="">{`-- Select ${field.label} --`}</option>
                    {(field.options || []).map((opt: string) => (
                      <option key={opt} value={opt}>{String(opt)}</option>
                    ))}
                  </select>
                </div>
              );
            }

            const icon = renderInlineFieldIcon(field.name, field.type);
            return (
              <div style={inspectorRowStyle}>
                <span style={inspectorRowLabelStyle} title={field.label}>
                  {icon}
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{field.label}</span>
                </span>
                <input
                  type="text"
                  class="bk-field-box bk-input"
                  value={cleanTextValue(props.data?.[field.name])}
                  placeholder={field.placeholder || undefined}
                  onInput$={(e) => {
                    const val = cleanInlineInputValue((e.target as HTMLInputElement).value);
                    const newData = { ...props.data, [field.name]: val };
                    if (props.onUpdate$) props.onUpdate$(newData);
                  }}
                />
              </div>
            );
          };

          return (
            <div key={`field-${currentTab}-${field.name}-${fieldIdx}`} style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
              {showGroupHeader && <InspectorGroupHeader title={field.group} first={fieldIdx === 0} />}
              {renderFieldControl()}
            </div>
          );
        })}
      </div>
    </div>
  );
});
