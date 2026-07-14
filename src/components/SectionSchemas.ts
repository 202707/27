import { FeaturedSectionSchema, FeaturedSectionDefaultData } from "~/components/pagex/FeaturedSection";
import { HeroSectionSchema, HeroSectionDefaultData } from "~/components/pagex/HeroSection";
import { PricingSectionSchema, PricingSectionDefaultData } from "~/components/pagex/PricingSection";
import { FaqSectionSchema, FaqSectionDefaultData } from "~/components/pagex/FaqSection";
import { AboutSectionSchema, AboutSectionDefaultData } from "~/components/pagex/AboutSection";
import { CurriculumSectionSchema, CurriculumSectionDefaultData } from "~/components/pagex/CurriculumSection";
import { TestimonialsSectionSchema, TestimonialsSectionDefaultData } from "~/components/pagex/TestimonialsSection";
import { IntroSectionSchema, IntroSectionDefaultData } from "~/components/pagex/IntroSection";
import { PeopleSectionSchema, PeopleSectionDefaultData } from "~/components/pagex/PeopleSection";
import { CtaSectionSchema, CtaSectionDefaultData } from "~/components/pagex/CtaSection";
import { TextSectionSchema, TextSectionDefaultData } from "~/components/pagex/TextSection";
import { HeroSliderSectionSchema, HeroSliderSectionDefaultData } from "~/components/pagex/HeroSliderSection";

export const ComponentSchemas: Record<string, any[]> = {
  featured: FeaturedSectionSchema,
  hero_section: HeroSectionSchema,
  pricing: PricingSectionSchema,
  faq: FaqSectionSchema,
  about_section: AboutSectionSchema,
  curriculum: CurriculumSectionSchema,
  testimonials: TestimonialsSectionSchema,
  intro: IntroSectionSchema,
  people_section: PeopleSectionSchema,
  cta_section: CtaSectionSchema,
  text: TextSectionSchema,
  hero_slider: HeroSliderSectionSchema,
};

export const ComponentDefaultData: Record<string, any> = {
  featured: FeaturedSectionDefaultData,
  hero_section: HeroSectionDefaultData,
  pricing: PricingSectionDefaultData,
  faq: FaqSectionDefaultData,
  about_section: AboutSectionDefaultData,
  curriculum: CurriculumSectionDefaultData,
  testimonials: TestimonialsSectionDefaultData,
  intro: IntroSectionDefaultData,
  people_section: PeopleSectionDefaultData,
  cta_section: CtaSectionDefaultData,
  text: TextSectionDefaultData,
  hero_slider: HeroSliderSectionDefaultData,
};
