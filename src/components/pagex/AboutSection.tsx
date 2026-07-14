import { component$ } from "@builder.io/qwik";
import { designSystem } from "~/lib/design-system";

const { spacing } = designSystem;

export interface AboutSectionProps {
  data: any;
  order: number;
  previewMode?: boolean;
  editable?: boolean;
  onUpdate$?: any;
}

export const AboutSectionSchema = [
  { name: 'title', label: 'Section Title', type: 'text' },
  { name: 'description', label: 'Section Description', type: 'text' },
  { name: 'richtext', label: 'Detailed Content (HTML)', type: 'text' }
];

export const AboutSectionDefaultData = {
  title: "About",
  description: "About Description",
  richtext: "<p>Detailed about content...</p>"
};

export const AboutSection = component$<AboutSectionProps>(({ data, order, previewMode = false, editable = false }) => {
  const fullBleedWidth = previewMode ? "100%" : "100vw";
  const fullBleedMargin = previewMode ? "0" : "calc(50% - 50vw)";
  const aboutSectionStyle = `display: flex; justify-content: center; width: ${fullBleedWidth}; margin: calc(-1 * ${spacing.lg}) 0 0; margin-left: ${fullBleedMargin}; margin-right: ${fullBleedMargin}; padding: 4rem 1rem; box-sizing: border-box; background: var(--surface-2);`;

  return (
    <section style={`${aboutSectionStyle} order: ${order};`}>
      <div style={`width: 100%; max-width: 54rem; display: flex; flex-direction: column; gap: ${spacing.md}; text-align: center; align-items: center;`}>
        {(data.title || editable) && (
          <h2
            data-field="title"
            style={`margin: 0; font-size: 2.25rem; font-weight: 600; cursor: ${editable ? 'text' : 'default'}`}
          >
            {data.title || "About"}
          </h2>
        )}
        {(data.description || editable) && (
          <p
            data-field="description"
            style={`margin: 0; font-size: 1rem; color: var(--text-secondary); line-height: 1.6; cursor: ${editable ? 'text' : 'default'}`}
          >
            {data.description || "About Description"}
          </p>
        )}
        {(data.richtext || editable) && (
          <div
            data-field="richtext"
            style={`width: 100%; text-align: left; cursor: ${editable ? 'text' : 'default'}`}
            dangerouslySetInnerHTML={data.richtext || "<p>Detailed about content...</p>"}
          />
        )}
      </div>
    </section>
  );
});
