import { component$ } from "@builder.io/qwik";
import { designSystem } from "~/lib/design-system";
import TestimonialsCard from "~/components/public/cards/TestimonialsCard";

const { spacing } = designSystem;

export interface TestimonialsSectionProps {
  data: any;
  order: number;
  previewMode?: boolean;
  editable?: boolean;
  onUpdate$?: any;
}

export const TestimonialsSectionSchema = [
  { name: 'title', label: 'Section Title', type: 'text' },
  { name: 'description', label: 'Section Description', type: 'text' },
  { name: 'embedCode', label: 'Wall of Love (Embed)', type: 'text' },
  {
    name: 'items',
    label: 'Testimonial Cards',
    type: 'array',
    fields: [
      { name: 'name', label: 'Name', type: 'text' },
      { name: 'role', label: 'Role/Company', type: 'text' },
      { name: 'platform', label: 'Platform (e.g. twitter, linkedin)', type: 'text' },
      { name: 'quote', label: 'Quote', type: 'text' },
      { name: 'avatar_url', label: 'Avatar URL', type: 'text' },
      { name: 'rating', label: 'Rating (0-5)', type: 'text' },
      { name: 'mediaUrl', label: 'Media URL (Image/Video)', type: 'text' },
      { name: 'embedCode', label: 'Embed Code', type: 'text' }
    ]
  }
];

export const TestimonialsSectionDefaultData = {
  title: "What people are saying",
  description: "Don't just take our word for it.",
  items: [
    { name: "Alice", role: "Creator", quote: "This changed my life!", rating: 5 }
  ]
};

export const TestimonialsSection = component$<TestimonialsSectionProps>(({ data, order, previewMode = false, editable = false }) => {
  const fullBleedWidth = previewMode ? "100%" : "100vw";
  const fullBleedMargin = previewMode ? "0" : "calc(50% - 50vw)";
  const testimonialsSectionStyle = `display: flex; justify-content: center; width: ${fullBleedWidth}; margin: calc(-1 * ${spacing.lg}) 0 0; margin-left: ${fullBleedMargin}; margin-right: ${fullBleedMargin}; padding: 4rem 1rem; box-sizing: border-box; background: var(--surface-2);`;

  return (
    <section class="page-testimonials-section" style={`${testimonialsSectionStyle} order: ${order};`}>
      <div style={`width: 100%; max-width: 77.5rem; display: flex; flex-direction: column; gap: ${spacing.md}; align-items: center; text-align: center;`}>
        {(data.title || data.description) && (
          <div style={`display: flex; flex-direction: column; gap: 0.5rem; align-items: center; text-align: center;`}>
            {(data.title || editable) && <h2 class="page-testimonials-title" data-field="title" style={`margin: 0; font-size: 2.5rem; font-weight: 600; line-height: 1.2; cursor: ${editable ? 'text' : 'default'}`}>{data.title || "Title"}</h2>}
            {(data.description || editable) && <p data-field="description" style={`margin: 0; font-size: 1rem; font-weight: 400; color: var(--text-secondary); line-height: 1.6; cursor: ${editable ? 'text' : 'default'}`}>{data.description || "Description"}</p>}
          </div>
        )}
        {data.embedCode && <div dangerouslySetInnerHTML={data.embedCode} />}
        <div class="page-testimonials-grid" style={`column-count: 3; column-gap: ${spacing.md}; width: 100%; text-align: left; margin-top: 2rem;`}>
          {((Array.isArray(data.items) && data.items.length > 0) ? data.items : (editable ? TestimonialsSectionDefaultData.items : [])).map((item: any, index: number) => (
            <div key={`testimonial-${index}`} class="page-testimonials-item" style={`break-inside: avoid; margin-bottom: ${spacing.md};`}>
              <TestimonialsCard
                name={item.name}
                role={item.role}
                platform={(item as any).platform}
                quote={item.quote}
                avatarUrl={(item as any).avatar_url}
                rating={Number(item.rating) || 5}
                mediaUrl={(item as any).mediaUrl}
                embedCode={(item as any).embedCode}
                editableKeyPrefix={editable ? `items.${index}` : undefined}
                editable={editable}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
});
