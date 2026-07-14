import { component$, useSignal, useTask$ } from "@builder.io/qwik";
import type { PropFunction } from "@builder.io/qwik";
import { designSystem } from "~/lib/design-system";
import { SlideOver } from "~/components/SlideOver";
import { LuX } from "@qwikest/icons/lucide";

const { spacing, borderRadius, typography } = designSystem;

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
  const localOpen = useSignal(props.isOpen);
  useTask$(({ track }) => {
    const propOpen = track(() => props.isOpen);
    localOpen.value = propOpen;
  });

  const schema = ComponentSchemas[props.sectionKey];

  return (
    <SlideOver
      open={localOpen}
      title={`Edit ${props.sectionKey.replace(/_/g, ' ').replace(/([A-Z])/g, ' $1').trim()}`}
      width="50%"
      onClose$={props.onClose$}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: spacing.md, flex: 1 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: spacing.md }}>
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
        
        {/* Sticky footer with Done button */}
        <div
          style={{
            position: "sticky",
            bottom: "-1.5rem",
            margin: "0 -1.5rem -1.5rem",
            padding: "1rem 1.5rem",
            background: "var(--surface-2)",
            borderTop: "1px solid var(--border)",
            display: "flex",
            justifyContent: "flex-end",
            marginTop: "auto",
          }}
        >
          <button
            type="button"
            onClick$={props.onClose$}
            style={{
              height: "2rem",
              padding: "0 1.5rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "var(--button-primary-bg)",
              color: "var(--button-primary-text)",
              border: "none",
              borderRadius: "0.375rem",
              fontSize: "0.875rem",
              fontWeight: "600",
              cursor: "pointer",
            }}
          >
            Done
          </button>
        </div>
      </div>
    </SlideOver>
  );
});

const inputStyle = {
  width: "100%",
  padding: "0.5rem 0.75rem",
  background: "var(--field-fill, var(--surface-2))",
  border: "1px solid var(--border)",
  borderRadius: "0.375rem",
  color: "var(--text-primary)",
  fontSize: "0.875rem",
  outline: "none",
  transition: "border-color 150ms ease",
  boxSizing: "border-box" as const,
};

const labelStyle = {
  display: "block",
  fontSize: "0.8125rem",
  fontWeight: "500" as const,
  color: "var(--text-secondary)",
  marginBottom: "0.375rem",
};

export const DynamicFormRenderer = component$<{ schema: any[]; data: any; onUpdate$?: PropFunction<(data: any) => void> }>((props) => {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: spacing.lg }}>
      {props.schema.map((field, fieldIdx) => {
        if (field.type === 'text') {
           return (
             <div key={`field-${fieldIdx}`} style={{ display: "flex", flexDirection: "column" }}>
               <label style={labelStyle}>{field.label}</label>
               <input 
                 type="text" 
                 value={props.data?.[field.name] || ''} 
                 onInput$={(e) => props.onUpdate$ && props.onUpdate$({ ...props.data, [field.name]: (e.target as HTMLInputElement).value })} 
                 style={inputStyle}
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
                         <div key={`subfield-${subIdx}`} style={{ display: "flex", flexDirection: "column" }}>
                            <label style={labelStyle}>{subField.label}</label>
                            <input 
                              type="text" 
                              value={item[subField.name] || ''} 
                              onInput$={(e) => {
                                 const newItems = [...items];
                                 newItems[idx] = { ...newItems[idx], [subField.name]: (e.target as HTMLInputElement).value };
                                 if (props.onUpdate$) props.onUpdate$({ ...props.data, [field.name]: newItems });
                              }}
                              style={inputStyle}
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
