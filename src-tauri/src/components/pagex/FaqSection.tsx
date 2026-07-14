import { component$ } from "@builder.io/qwik";
import { designSystem } from "~/lib/design-system";
import FaqsCard from "~/components/public/cards/FaqsCard";

const { spacing } = designSystem;

export interface FaqSectionProps {
  data: any;
  order: number;
  previewMode?: boolean;
  editable?: boolean;
  onUpdate$?: any;
}

export const FaqSectionSchema = [
  { name: 'title', label: 'Section Title', type: 'text' },
  { name: 'description', label: 'Section Description', type: 'text' },
  {
    name: 'items',
    label: 'FAQ Items',
    type: 'array',
    fields: [
      { name: 'question', label: 'Question', type: 'text' },
      { name: 'answer', label: 'Answer', type: 'text' }
    ]
  }
];

export const FaqSectionDefaultData = {
  title: "FAQ",
  description: "Common questions and answers.",
  items: [
    { question: "Who is this for?", answer: "Creators, coaches, and business owners ready to grow their brand." }
  ]
};

export const FaqSection = component$<FaqSectionProps>(({ data, order, previewMode = false, editable = false }) => {
  const fullBleedWidth = previewMode ? "100%" : "100vw";
  const fullBleedMargin = previewMode ? "0" : "calc(50% - 50vw)";
  const faqSectionStyle = `display: flex; justify-content: center; width: ${fullBleedWidth}; margin: calc(-1 * ${spacing.lg}) 0 0; margin-left: ${fullBleedMargin}; margin-right: ${fullBleedMargin}; padding: 4rem 1rem; box-sizing: border-box; background: var(--accent);`;

  return (
    <section class="page-faq-section" style={`${faqSectionStyle} order: ${order};`}>
      <div style={`width: 100%; max-width: 54rem; display: flex; flex-direction: column; gap: ${spacing.md}; align-items: center; text-align: center;`}>
        {(data.title || data.description || editable) && (
          <div style={`display: flex; flex-direction: column; gap: 0.5rem; align-items: center; text-align: center;`}>
            {(data.title || editable) && <h2 data-field="title" style={`margin: 0; font-size: 2.5rem; font-weight: 600; line-height: 1.2; color: var(--surface-1); cursor: ${editable ? 'text' : 'default'}`}>{data.title || "FAQ"}</h2>}
            {(data.description || editable) && <p data-field="description" style={`margin: 0; font-size: 1rem; font-weight: 400; color: var(--surface-1); line-height: 1.6; cursor: ${editable ? 'text' : 'default'}`}>{data.description || "Description"}</p>}
          </div>
        )}
        <div style={`display: flex; flex-direction: column; gap: ${spacing.md}; width: 100%; text-align: left;`}>
          {((Array.isArray(data.items) && data.items.length > 0) ? data.items : (editable ? FaqSectionDefaultData.items : [])).map((item: any, index: number) => (
            <FaqsCard
              key={`faq-${index}`}
              index={index}
              link={{ title: item.question, description: item.answer }}
              editableKeyPrefix={`items.${index}`}
              editable={editable}
            />
          ))}
        </div>
      </div>
    </section>
  );
});
