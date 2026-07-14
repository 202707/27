import { component$ } from "@builder.io/qwik";
import type { PropFunction } from "@builder.io/qwik";
import { designSystem } from "~/lib/design-system";
import { LuX } from "@qwikest/icons/lucide";

const { spacing, borderRadius, shadows, typography } = designSystem;

interface SectionEditorModalProps {
  sectionKey: string;
  isOpen: boolean;
  onClose$: PropFunction<() => void>;
  onUpdate$?: PropFunction<(data: any) => void>;
  sectionData?: any;
  children?: any;
}

import { ComponentSchemas } from "~/components/SectionSchemas";

// Inside the component:
export const SectionEditorModal = component$<SectionEditorModalProps>((props) => {
  if (!props.isOpen) return null;

  const schema = ComponentSchemas[props.sectionKey];

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        background: "rgba(0, 0, 0, 0.5)",
        backdropFilter: "blur(4px)",
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
      onClick$={(e) => {
        if (e.target === e.currentTarget) props.onClose$();
      }}
    >
      <div
        style={{
          background: "var(--surface-1)",
          borderRadius: borderRadius.lg,
          boxShadow: shadows.xl,
          width: "100%",
          maxWidth: "600px",
          maxHeight: "90vh",
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: spacing.md,
          borderBottom: "1px solid var(--border)",
        }}>
          <h3 style={{ margin: 0, fontSize: typography.sizes.lg, fontWeight: 600, color: "var(--text-primary)", textTransform: "capitalize" }}>
            Edit {props.sectionKey.replace(/_/g, ' ').replace(/([A-Z])/g, ' $1').trim()}
          </h3>
          <button
            type="button"
            onClick$={props.onClose$}
            style={{
              background: "transparent",
              border: "none",
              color: "var(--text-secondary)",
              cursor: "pointer",
              padding: "4px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <LuX width={20} height={20} />
          </button>
        </div>
        
        <div style={{ padding: spacing.lg, display: "flex", flexDirection: "column", gap: spacing.md }}>
          {schema ? (
            <DynamicFormRenderer 
              schema={schema} 
              data={props.sectionData || {}} 
              onUpdate$={props.onUpdate$} 
            />
          ) : (
            <p style={{ color: "var(--text-secondary)", fontSize: typography.sizes.sm }}>
              Specific form fields for <strong>{props.sectionKey}</strong> will be implemented here. For text and images, you can edit them directly on the canvas!
            </p>
          )}
        </div>
        
        <div style={{
          display: "flex",
          justifyContent: "flex-end",
          padding: spacing.md,
          borderTop: "1px solid var(--border)",
          gap: spacing.sm,
        }}>
          <button
            type="button"
            onClick$={props.onClose$}
            style={{
              background: "var(--accent)",
              color: "var(--surface-1)",
              border: "none",
              padding: "8px 16px",
              borderRadius: borderRadius.md,
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
});

export const DynamicFormRenderer = component$<{ schema: any[]; data: any; onUpdate$?: PropFunction<(data: any) => void> }>((props) => {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: spacing.lg }}>
      {props.schema.map((field, fieldIdx) => {
        if (field.type === 'text') {
           return (
             <div key={`field-${fieldIdx}`} style={{ display: "flex", flexDirection: "column", gap: spacing.xs }}>
               <label style={{ fontSize: typography.sizes.sm, fontWeight: 500, color: "var(--text-primary)" }}>{field.label}</label>
               <input 
                 type="text" 
                 value={props.data?.[field.name] || ''} 
                 onInput$={(e) => props.onUpdate$ && props.onUpdate$({ ...props.data, [field.name]: (e.target as HTMLInputElement).value })} 
                 style={{ padding: spacing.sm, borderRadius: borderRadius.md, border: "1px solid var(--border)", background: "var(--surface-2)", color: "var(--text-primary)" }}
               />
             </div>
           );
        }
        
        if (field.type === 'array') {
           const items = props.data?.[field.name] || [];
           return (
             <div key={`field-${fieldIdx}`} style={{ display: "flex", flexDirection: "column", gap: spacing.md, border: "1px solid var(--border)", padding: spacing.md, borderRadius: borderRadius.md }}>
                <label style={{ fontSize: typography.sizes.sm, fontWeight: 600, color: "var(--text-primary)" }}>{field.label}</label>
                
                {items.map((item: any, idx: number) => (
                   <div key={`item-${idx}`} style={{ display: "flex", flexDirection: "column", gap: spacing.sm, padding: spacing.md, background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: borderRadius.sm }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ fontSize: typography.sizes.xs, fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Item {idx + 1}</span>
                        <button 
                          type="button" 
                          onClick$={() => {
                            const newItems = [...items];
                            newItems.splice(idx, 1);
                            if (props.onUpdate$) props.onUpdate$({ ...props.data, [field.name]: newItems });
                          }}
                          style={{ background: "transparent", border: "none", color: "var(--text-secondary)", cursor: "pointer", padding: "4px" }}
                        >
                          <LuX width={16} height={16} />
                        </button>
                      </div>
                      
                      {field.fields?.map((subField: any, subIdx: number) => (
                         <div key={`subfield-${subIdx}`} style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                            <label style={{ fontSize: typography.sizes.xs, color: "var(--text-secondary)" }}>{subField.label}</label>
                            <input 
                              type="text" 
                              value={item[subField.name] || ''} 
                              onInput$={(e) => {
                                 const newItems = [...items];
                                 newItems[idx] = { ...newItems[idx], [subField.name]: (e.target as HTMLInputElement).value };
                                 if (props.onUpdate$) props.onUpdate$({ ...props.data, [field.name]: newItems });
                              }}
                              style={{ padding: spacing.sm, borderRadius: borderRadius.sm, border: "1px solid var(--border)", background: "var(--surface-1)", color: "var(--text-primary)", fontSize: typography.sizes.sm }}
                            />
                         </div>
                      ))}
                   </div>
                ))}
                
                <button 
                  type="button"
                  onClick$={() => {
                     const newItem = field.fields?.reduce((acc: any, f: any) => ({ ...acc, [f.name]: '' }), {});
                     if (props.onUpdate$) props.onUpdate$({ ...props.data, [field.name]: [...items, newItem] });
                  }}
                  style={{ background: "var(--surface-2)", border: "1px dashed var(--border)", padding: spacing.sm, borderRadius: borderRadius.md, color: "var(--text-primary)", cursor: "pointer", fontSize: typography.sizes.sm, fontWeight: 500 }}
                >
                  + Add Item
                </button>
             </div>
           );
        }
        
        return null;
      })}
    </div>
  );
});
