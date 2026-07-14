import { component$ } from "@builder.io/qwik";
import { designSystem } from "~/lib/design-system";

const { spacing } = designSystem;

export interface CtaSectionProps {
  data: any;
  order: number;
  previewMode?: boolean;
  editable?: boolean;
  onUpdate$?: any;
}

export const CtaSectionSchema = [
  { name: 'title', label: 'Section Title', type: 'text' },
  { name: 'h3', label: 'Subtitle', type: 'text' },
  { name: 'description', label: 'Section Description', type: 'text' },
  { name: 'richtext', label: 'Detailed Content (HTML)', type: 'text' },
  { name: 'buttonText', label: 'Button Text', type: 'text' },
  { name: 'buttonUrl', label: 'Button Link', type: 'text' }
];

export const CtaSectionDefaultData = {
  title: "Ready to get started?",
  h3: "Join us today",
  description: "Description goes here",
  richtext: "<p>Detailed description...</p>",
  buttonText: "Join Now",
  buttonUrl: "#"
};

export const CtaSection = component$<CtaSectionProps>(({ data, order, previewMode = false, editable = false }) => {
  const fullBleedWidth = previewMode ? "100%" : "100vw";
  const fullBleedMargin = previewMode ? "0" : "calc(50% - 50vw)";
  const ctaSectionStyle = `display: flex; justify-content: center; width: ${fullBleedWidth}; margin: calc(-1 * ${spacing.lg}) 0 0; margin-left: ${fullBleedMargin}; margin-right: ${fullBleedMargin}; padding: 4rem 1rem; box-sizing: border-box; background: var(--surface-2);`;

  return (
    <section style={`${ctaSectionStyle} order: ${order};`}>
      <div style={`width: 100%; max-width: 54rem; display: flex; flex-direction: column; gap: ${spacing.md}; text-align: center; align-items: center;`}>
        {(data.title || editable) && (
          <h2
            data-field="title"
            style={`margin: 0; font-size: 2.25rem; font-weight: 600; cursor: ${editable ? 'text' : 'default'}`}
          >
            {data.title || "Ready to get started?"}
          </h2>
        )}
        {(data.h3 || editable) && (
          <h3
            data-field="h3"
            style={`margin: 0; font-size: 1.25rem; font-weight: 600; color: var(--text-secondary); cursor: ${editable ? 'text' : 'default'}`}
          >
            {data.h3 || "Join us today"}
          </h3>
        )}
        {(data.description || editable) && (
          <p
            data-field="description"
            style={`margin: 0; font-size: 1rem; color: var(--text-secondary); line-height: 1.6; cursor: ${editable ? 'text' : 'default'}`}
          >
            {data.description || "Description goes here"}
          </p>
        )}
        {(data.richtext || editable) && (
          <div
            data-field="richtext"
            style={`width: 100%; text-align: left; cursor: ${editable ? 'text' : 'default'}`}
            dangerouslySetInnerHTML={data.richtext || "<p>Detailed description...</p>"}
          />
        )}
        {(data.buttonText || editable) && (
          <a
            data-field="buttonText"
            data-element-type="button"
            data-link-field="buttonUrl"
            data-color-field="buttonColor"
            data-current-color={data.buttonColor || "var(--brand)"}
            href={!editable ? (data.buttonUrl ?? "#") : "#"}
            onClick$={(e) => editable && e.preventDefault()}
            style={`display: inline-flex; align-items: center; justify-content: center; height: 3rem; padding: 0 1.5rem; border-radius: 9999px; background: ${data.buttonColor || "var(--brand)"}; color: white; text-decoration: none; font-weight: 600; cursor: ${editable ? 'text' : 'pointer'}; transition: transform 0.2s;`}
          >
            {data.buttonText || "Click Here"}
          </a>
        )}
      </div>
    </section>
  );
});
