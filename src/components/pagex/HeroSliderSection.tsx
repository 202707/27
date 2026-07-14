import { component$ } from "@builder.io/qwik";
import { CoverImageSlider } from "~/components/CoverImageSlider";

export interface HeroSliderSectionProps {
  images: any;
  order: number;
  editable?: boolean;
  onUpdate$?: any;
}

export const HeroSliderSectionSchema = [
  {
    name: 'images',
    label: 'Images',
    type: 'array',
    fields: [
      { name: 'url', label: 'Image URL', type: 'text' }
    ]
  }
];

export const HeroSliderSectionDefaultData = [
  "https://placehold.co/1920x1080?text=Slide+1",
  "https://placehold.co/1920x1080?text=Slide+2"
];
export const HeroSliderSection = component$<HeroSliderSectionProps>(({ images, order, editable }) => {
  return (
    <section 
      class="public-page-slider" 
      style={`order: ${order}; width: 100vw; position: relative; left: 50%; right: 50%; margin-left: -50vw; margin-right: -50vw; border-radius: 0; overflow: hidden; background: var(--surface-2); box-shadow: none;`}
    >
      <style>{`
        .public-page-slider .landing-slider {
          border-radius: 0 !important;
          border: none !important;
        }
      `}</style>
      <CoverImageSlider images={images} editable={editable} />
    </section>
  );
});
