import { component$ } from "@builder.io/qwik";
import { designSystem } from "~/lib/design-system";

const { spacing } = designSystem;

export interface TextSectionProps {
  htmlContent: string;
  order: number;
  editable?: boolean;
  onUpdate$?: any;
}

export const TextSectionSchema = [
  { name: 'htmlContent', label: 'HTML Content', type: 'text' }
];

export const TextSectionDefaultData = {
  htmlContent: "<p>Your text goes here...</p>"
};

export const TextSection = component$<TextSectionProps>(({ htmlContent, order, editable }) => {
  const sectionStyle = `display: flex; flex-direction: column; gap: ${spacing.sm}; padding: 2rem 1rem; width: 100%; box-sizing: border-box; background: transparent;`;

  return (
    <section style={`${sectionStyle} order: ${order};`}>
      <div style={`display: flex; flex-direction: column; gap: ${spacing.sm};`}>
        <div data-field="htmlContent" dangerouslySetInnerHTML={htmlContent} style={editable ? 'cursor: text;' : ''} />
      </div>
    </section>
  );
});
