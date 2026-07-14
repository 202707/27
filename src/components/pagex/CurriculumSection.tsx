import { component$ } from "@builder.io/qwik";
import { designSystem } from "~/lib/design-system";
import FaqsCard from "~/components/public/cards/FaqsCard";

const { spacing } = designSystem;

export interface CurriculumSectionProps {
  data: any;
  order: number;
  previewMode?: boolean;
  editable?: boolean;
  onUpdate$?: any;
}

export const CurriculumSectionSchema = [
  { name: 'title', label: 'Section Title', type: 'text' },
  { name: 'description', label: 'Section Description', type: 'text' },
  {
    name: 'modules',
    label: 'Modules',
    type: 'array',
    fields: [
      { name: 'title', label: 'Module Title', type: 'text' }
    ]
  }
  // Note: lessons inside modules requires nested array support, 
  // currently we just define the top-level structure.
];

export const CurriculumSectionDefaultData = {
  title: "Curriculum",
  description: "Here is what we will cover.",
  modules: [
    {
      title: "Module 1",
      lessons: [
        { title: "Lesson 1: Introduction", body: "Welcome to the course." }
      ]
    }
  ]
};

export const CurriculumSection = component$<CurriculumSectionProps>(({ data, order, previewMode = false, editable = false }) => {
  const fullBleedWidth = previewMode ? "100%" : "100vw";
  const fullBleedMargin = previewMode ? "0" : "calc(50% - 50vw)";
  const curriculumSectionStyle = `display: flex; justify-content: center; width: ${fullBleedWidth}; margin: calc(-1 * ${spacing.lg}) 0 0; margin-left: ${fullBleedMargin}; margin-right: ${fullBleedMargin}; padding: 4rem 1rem; box-sizing: border-box; background: var(--surface-2);`;

  return (
    <section style={`${curriculumSectionStyle} order: ${order};`}>
      <div style={`width: 100%; max-width: 54rem; display: flex; flex-direction: column; gap: ${spacing.md}; align-items: center; text-align: center;`}>
        {(data.title || data.description || editable) && (
          <div style={`display: flex; flex-direction: column; gap: 0.5rem; align-items: center; text-align: center;`}>
            {(data.title || editable) && <h2 data-field="title" style={`margin: 0; font-size: 2.5rem; font-weight: 600; line-height: 1.2; cursor: ${editable ? 'text' : 'default'}`}>{data.title || "Curriculum"}</h2>}
            {(data.description || editable) && <p data-field="description" style={`margin: 0; font-size: 1rem; font-weight: 400; color: var(--text-secondary); line-height: 1.6; cursor: ${editable ? 'text' : 'default'}`}>{data.description || "Description"}</p>}
          </div>
        )}
        <div style={`display: flex; flex-direction: column; gap: ${spacing.md}; width: 100%; text-align: left;`}>
          {((Array.isArray(data.modules) && data.modules.length > 0) ? data.modules : (editable ? CurriculumSectionDefaultData.modules : [])).map((module: any, moduleIndex: number) => (
            <div key={`curriculum-module-${moduleIndex}`} style={`display: flex; flex-direction: column; gap: ${spacing.sm};`}>
              <h3 data-field={`modules.${moduleIndex}.title`} style={`margin: 0; font-size: 1.25rem; font-weight: 600; line-height: 1.3; cursor: ${editable ? 'text' : 'default'}`}>{module.title || `Module ${moduleIndex + 1}`}</h3>
              {(module.lessons ?? []).map((lesson: any, lessonIndex: number) => (
                <FaqsCard
                  key={`curriculum-${moduleIndex}-${lessonIndex}`}
                  index={lessonIndex}
                  link={{ title: lesson.title, description: lesson.body }}
                  editableKeyPrefix={editable ? `modules.${moduleIndex}.lessons.${lessonIndex}` : undefined}
                  editable={editable}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
});
