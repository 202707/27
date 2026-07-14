import { component$ } from "@builder.io/qwik";
import { designSystem } from "~/lib/design-system";

const { spacing, borderRadius } = designSystem;

export interface PeopleSectionProps {
  data: any;
  order: number;
  previewMode?: boolean;
  editable?: boolean;
  onUpdate$?: any;
}

export const PeopleSectionSchema = [
  { name: 'title', label: 'Section Title', type: 'text' },
  { name: 'description', label: 'Section Description', type: 'text' },
  { name: 'note', label: 'Additional Note', type: 'text' },
  {
    name: 'people',
    label: 'People',
    type: 'array',
    fields: [
      { name: 'name', label: 'Name', type: 'text' },
      { name: 'bio', label: 'Bio', type: 'text' },
      { name: 'image_url', label: 'Image URL', type: 'text' }
    ]
  }
];

export const PeopleSectionDefaultData = {
  title: "Meet the Team",
  description: "The people behind the magic.",
  note: "",
  people: [
    { name: "Jane Smith", bio: "Lead Designer", image_url: "https://placehold.co/320x320?text=Jane" }
  ]
};

export const PeopleSection = component$<PeopleSectionProps>(({ data, order, previewMode = false, editable = false }) => {
  const fullBleedWidth = previewMode ? "100%" : "100vw";
  const fullBleedMargin = previewMode ? "0" : "calc(50% - 50vw)";
  const peopleSectionStyle = `display: flex; justify-content: center; width: ${fullBleedWidth}; margin: calc(-1 * ${spacing.lg}) 0 0; margin-left: ${fullBleedMargin}; margin-right: ${fullBleedMargin}; padding: 4rem 1rem; box-sizing: border-box; background: var(--surface-2);`;

  return (
    <section style={`${peopleSectionStyle} order: ${order};`}>
      <div style={`width: 100%; max-width: 77.5rem; display: flex; flex-direction: column; gap: ${spacing.md};`}>
        {(data.title || data.description || data.note || editable) && (
          <div style={`display: flex; flex-direction: column; gap: 0.5rem; text-align: center; align-items: center;`}>
            {(data.title || editable) && <h2 data-field="title" style={`margin: 0; font-size: 2.5rem; font-weight: 600; line-height: 1.2; cursor: ${editable ? 'text' : 'default'}`}>{data.title || "Meet the Team"}</h2>}
            {(data.description || editable) && <p data-field="description" style={`margin: 0; font-size: 1rem; color: var(--text-secondary); line-height: 1.6; cursor: ${editable ? 'text' : 'default'}`}>{data.description || "Description"}</p>}
            {(data.note || editable) && <p data-field="note" style={`margin: 0; font-size: 0.875rem; color: var(--text-secondary); line-height: 1.6; cursor: ${editable ? 'text' : 'default'}`}>{data.note || "Note"}</p>}
          </div>
        )}
        <div style={`display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: ${spacing.md};`}>
          {((Array.isArray(data.people) && data.people.length > 0) ? data.people : (editable ? PeopleSectionDefaultData.people : [])).map((person: any, index: number) => (
            <div key={`person-${index}`} style={`display: flex; flex-direction: column; gap: ${spacing.sm}; padding: ${spacing.md}; border-radius: ${borderRadius.md}; border: 1px solid var(--border); background: var(--surface-1);`}>
              {(person.image_url || editable) && <img data-field={`people.${index}.image_url`} data-element-type="image" src={person.image_url || "https://placehold.co/320x320?text=Image"} alt={person.name ?? `Person ${index + 1}`} width={320} height={320} style={`width: 100%; height: 220px; object-fit: cover; border-radius: ${borderRadius.md}; cursor: ${editable ? 'pointer' : 'default'}`} />}
              {(person.name || editable) && <h3 data-field={`people.${index}.name`} style={`margin: 0; font-size: 1.125rem; font-weight: 600; cursor: ${editable ? 'text' : 'default'}`}>{person.name || "Name"}</h3>}
              {(person.bio || editable) && <p data-field={`people.${index}.bio`} style={`margin: 0; font-size: 0.9rem; color: var(--text-secondary); line-height: 1.6; cursor: ${editable ? 'text' : 'default'}`}>{person.bio || "Bio"}</p>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
});
