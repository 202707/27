import { component$, $, useSignal } from "@builder.io/qwik";
import { designSystem } from "~/lib/design-system";
import { CategorySections } from "~/components/public/CategorySections";
import type { HomeCategorySection, SectionBlock, CustomComponentData } from "~/lib/types";
import { SectionEditorTooltip, type TooltipState } from "~/components/page/SectionEditorTooltip";
import { SectionWrapper } from "~/components/page/SectionWrapper";
import { SectionEditorModal } from "~/components/page/SectionEditorModal";

import { HeroSliderSection, HeroSliderSection2, HeroSection, LandingHeroSection } from "~/components/pagex/HeroSections";
import { SkillDropSection, DropsShowcaseSection, ChatDropSection, ResourceVaultSection } from "~/components/pagex/LeadCapture";
import { importSubscribers } from "~/lib/ipc";
import {
  SuperConsoleNavbarSection,
  SuperConsoleHeroSection,
  SuperConsoleUseCasesSection,
  SuperConsoleWorkspaceSection,
  SuperConsoleUnderTheHoodSection,
  SuperConsoleFooterSection,
} from "~/components/pagex/superconsole";
import { IntroSection } from "~/components/pagex/IntroSections";
import { TextSection, TextLeftSection, AboutSection } from "~/components/pagex/About";
import { ShowLinks, ShowLinksCentred, CurriculumSection, FaqSection } from "~/components/pagex/ListSections";
import { FeaturedSection, PeopleSection, TestimonialsSection, PricingSection } from "~/components/pagex/GridSections";
import { CtaSection } from "~/components/pagex/CtaSections";
import type { QRL } from "@builder.io/qwik";

const { spacing } = designSystem;

export interface PageSectionsProps {
  content: SectionBlock[];
  categorySections?: HomeCategorySection[];
  customComponents?: Record<string, CustomComponentData>;
  previewMode?: boolean;
  editable?: boolean;
  pageShareBaseUrl?: string;
  onUpdate$?: QRL<(newContent: SectionBlock[]) => void>;
}

const rgbToHex = (rgb: string) => {
  if (rgb === 'transparent' || rgb === 'rgba(0, 0, 0, 0)' || (rgb.startsWith('rgba') && rgb.split(',')[3]?.trim() === '0)')) {
    return 'transparent';
  }
  const match = rgb.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!match) return rgb;
  return "#" +
    ("0" + parseInt(match[1], 10).toString(16)).slice(-2) +
    ("0" + parseInt(match[2], 10).toString(16)).slice(-2) +
    ("0" + parseInt(match[3], 10).toString(16)).slice(-2);
};

const formatSectionTitle = (type: string) => {
  const map: Record<string, string> = {
    sc_navbar: "SuperConsole Navbar",
    superconsole_navbar: "SuperConsole Navbar",
    superconsoleNavbar: "SuperConsole Navbar",
    sc_hero: "SuperConsole Hero",
    superconsole_hero: "SuperConsole Hero",
    superconsoleHero: "SuperConsole Hero",
    sc_use_cases: "SuperConsole Use Cases",
    superconsole_use_cases: "SuperConsole Use Cases",
    superconsoleUseCases: "SuperConsole Use Cases",
    sc_workspace: "SuperConsole Workspace",
    superconsole_workspace: "SuperConsole Workspace",
    superconsoleWorkspace: "SuperConsole Workspace",
    sc_footer: "SuperConsole Footer",
    superconsole_footer: "SuperConsole Footer",
    superconsoleFooter: "SuperConsole Footer",
    landing_hero: "Landing Hero",
    landingHero: "Landing Hero",
    skill_drop: "Drops & Files",
    skillDrop: "Drops & Files",
    skill_gate: "Drops & Files",
    skillGate: "Drops & Files",
    drops_showcase: "Drops & Files (Full)",
    dropsShowcase: "Drops & Files (Full)",
    skill_drop_full: "Drops & Files (Full)",
    skillDropFull: "Drops & Files (Full)",
    chat_drop: "Chat Drop",
    chatDrop: "Chat Drop",
    chat_gate: "Chat Drop",
    chatGate: "Chat Drop",
    resource_vault: "Resource Vault",
    resourceVault: "Resource Vault",
    vault: "Resource Vault",
  };
  return map[type] || type.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
};

const sanitizeTextWithBr = (rawHtml: string): string => {
  if (!rawHtml) return '';
  return rawHtml
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<br\s*\/?[^>]*>/gi, '<br>')
    .replace(/<\/?(?:div|p)[^>]*>/gi, '<br>')
    .replace(/<(?!\/?br\b)[^>]*>/gi, '')
    .replace(/(?:<br\s*\/?>\s*)+/gi, '<br>')
    .replace(/^<br\s*\/?>|<br\s*\/?>$/gi, '')
    .trim();
};

export const PageSections = component$<PageSectionsProps>((props) => {
  const { content, categorySections = [], previewMode = false, editable = false } = props;
  const activeTooltip = useSignal<TooltipState | null>(null);

  const editingSectionIndex = useSignal<number | null>(null);

  const handleMoveUp = $(async (index: number) => {
    if (!props.onUpdate$ || index <= 0) return;
    const newContent = [...props.content];
    const temp = newContent[index];
    newContent[index] = newContent[index - 1];
    newContent[index - 1] = temp;
    newContent.forEach((c, i) => c.order = i);
    await props.onUpdate$(newContent);
  });
  
  const handleMoveDown = $(async (index: number) => {
    if (!props.onUpdate$ || index >= props.content.length - 1) return;
    const newContent = [...props.content];
    const temp = newContent[index];
    newContent[index] = newContent[index + 1];
    newContent[index + 1] = temp;
    newContent.forEach((c, i) => c.order = i);
    await props.onUpdate$(newContent);
  });

  const handleDelete = $(async (index: number) => {
    if (!props.onUpdate$) return;
    if (editingSectionIndex.value !== null) {
      if (editingSectionIndex.value === index) {
        editingSectionIndex.value = null;
      } else if (editingSectionIndex.value > index) {
        editingSectionIndex.value = editingSectionIndex.value - 1;
      }
    }
    const newContent = props.content.filter((_, i) => i !== index);
    newContent.forEach((c, i) => c.order = i);
    await props.onUpdate$(newContent);
  });

  const handleBgColorClick = $((index: number, e: MouseEvent, target: HTMLElement) => {
    e.stopPropagation();
    const rect = target.getBoundingClientRect();
    const sectionData = content[index].data || {};
    
    activeTooltip.value = {
      x: rect.left + rect.width / 2,
      y: rect.bottom,
      elementTop: rect.top,
      elementBottom: rect.bottom,
      fieldName: 'bgColor',
      currentValue: '',
      sectionIndex: index,
      propertyType: 'color',
      currentColor: sectionData.bgColor || 'var(--surface-1)',
      defaultBgColor: 'var(--surface-1)',
      colorField: 'bgColor',
      weight: 'normal',
      style: 'normal',
      color: '',
    };
  });

  const handleEditClick = $((e: MouseEvent) => {
    const target = e.target as HTMLElement;
    const tooltipEl = target.closest('.editor-tooltip-overlay');
    if (tooltipEl) {
      return;
    }
    
    let el: HTMLElement | null = target;
    let fieldName: string | null = null;
    let propertyType: 'text' | 'color' | 'image' | 'link' | 'box' | 'button' | null = null;
    let currentValue = '';
    let currentColor = '';
    let colorField = '';
    let weight = '';
    let style = '';
    let color = '';
    let defaultColor = '';
    let defaultBgColor = '';

    while (el && el !== e.currentTarget) {
      if (el.hasAttribute('data-field') || el.hasAttribute('data-color-field') || el.hasAttribute('data-link-field') || el.hasAttribute('data-element-type')) {
        fieldName = el.getAttribute('data-field') || el.getAttribute('data-link-field') || el.getAttribute('data-color-field');
        if (!fieldName) break;

        if (el.hasAttribute('data-element-type')) {
          propertyType = el.getAttribute('data-element-type') as any;
        } else if (el.tagName === 'IMG') {
          propertyType = 'image';
        } else if (el.tagName === 'A') {
          propertyType = 'link';
        } else if (el.hasAttribute('data-color-field') && !el.hasAttribute('data-field')) {
          propertyType = 'color';
        } else {
          propertyType = 'text';
        }

        if (propertyType === 'image') {
          currentValue = (el as HTMLImageElement).src || '';
        } else if (propertyType === 'link' || el.hasAttribute('data-link-field')) {
          currentValue = (el as HTMLAnchorElement).href || '';
        } else if (propertyType === 'color') {
          currentValue = el.getAttribute('data-current-color') || '';
        } else {
          currentValue = el.textContent || '';
        }

        if (el.hasAttribute('data-current-color')) {
          currentColor = el.getAttribute('data-current-color') || '';
        }
        if (el.hasAttribute('data-color-field')) {
          colorField = el.getAttribute('data-color-field') || '';
        }

        const computed = window.getComputedStyle(el);
        weight = computed.fontWeight === '700' || computed.fontWeight === 'bold' || parseInt(computed.fontWeight) > 600 ? 'bold' : 'normal';
        style = computed.fontStyle;
        color = rgbToHex(computed.color);

        defaultBgColor = el.getAttribute('data-default-bg') || '';
        defaultColor = el.getAttribute('data-default-color') || '';

        if (!defaultColor) {
          if (propertyType === 'button') defaultColor = 'var(--button-primary-text)';
          else if (propertyType === 'text') defaultColor = 'var(--text-primary)';
        }

        if (!defaultBgColor) {
          if (propertyType === 'button') defaultBgColor = 'var(--button-primary-bg)';
          else if (propertyType === 'box') defaultBgColor = 'var(--surface-2)';
          else if (propertyType === 'color') defaultBgColor = 'var(--surface-1)';
        }

        break;
      }
      el = el.parentElement;
    }

    if (fieldName && propertyType) {
      const sectionEl = target.closest('[data-section-index]');
      const sectionIndex = sectionEl ? parseInt(sectionEl.getAttribute('data-section-index') || '0', 10) : 0;
      
      const rect = (el as HTMLElement).getBoundingClientRect();
      activeTooltip.value = {
        x: rect.left + rect.width / 2,
        y: rect.bottom,
        elementTop: rect.top,
        elementBottom: rect.bottom,
        fieldName,
        currentValue,
        sectionIndex,
        propertyType,
        currentColor,
        colorField,
        defaultColor,
        defaultBgColor,
        weight,
        style,
        color,
      };
    } else {
      activeTooltip.value = null;
    }
  });

  const onSectionFieldUpdate$ = $(async (fieldName: string, value: string, sectionIndex: number) => {
    if (!props.onUpdate$) return;
    const section = props.content[sectionIndex];
    if (section) {
      const newContent = [...props.content];
      const newData = JSON.parse(JSON.stringify(section.data || {}));
      
      const pathParts = fieldName.split('.');
      let current = newData;
      for (let i = 0; i < pathParts.length - 1; i++) {
        const part = pathParts[i];
        if (!current[part]) current[part] = isNaN(Number(pathParts[i+1])) ? {} : [];
        current = current[part];
      }
      
      current[pathParts[pathParts.length - 1]] = value;

      newContent[sectionIndex] = { ...section, data: newData };
      await props.onUpdate$(newContent);
    }
  });

  const markInlineDirty = $((e: Event) => {
    const target = e.target as HTMLElement;
    if (!target) return;
    let el: HTMLElement | null = target;
    while (el && el !== e.currentTarget) {
      if (el.hasAttribute('data-field') && el.getAttribute('contenteditable') === 'true') {
        el.setAttribute('data-bk-inline-dirty', '1');
        break;
      }
      el = el.parentElement;
    }
  });

  const handleInlineInput = $(async (e: Event) => {
    const target = e.target as HTMLElement;
    if (!target) return;
    
    let el: HTMLElement | null = target;
    let fieldName: string | null = null;
    
    while (el && el !== e.currentTarget) {
      if (el.hasAttribute('data-field')) {
        fieldName = el.getAttribute('data-field');
        break;
      }
      el = el.parentElement;
    }
    
    if (fieldName && el) {
      const sectionEl = el.closest('[data-section-index]');
      const sectionIndex = sectionEl ? parseInt(sectionEl.getAttribute('data-section-index') || '0', 10) : 0;
      
      const isHtmlField = fieldName === 'htmlContent' || fieldName === 'richtext' || fieldName.toLowerCase().includes('html') || fieldName.toLowerCase().includes('richtext');
      const hasBr = !!(el.innerHTML && el.innerHTML.includes('<br'));
      let newText = '';
      if (isHtmlField) {
        newText = el.innerHTML || '';
      } else if (hasBr) {
        newText = sanitizeTextWithBr(el.innerHTML || '');
      } else {
        newText = (el.textContent || '').replace(/<!--[\s\S]*?-->/g, '').trim();
      }
      el.removeAttribute('data-bk-inline-dirty');
      await onSectionFieldUpdate$(fieldName, newText, sectionIndex);
    }
  });

  const handleOpenEditModal = $(async (index: number) => {
    const activeEl = typeof document !== 'undefined' ? document.activeElement as HTMLElement | null : null;
    if (activeEl && typeof activeEl.blur === 'function') {
      activeEl.blur();
    }
    
    const sectionEl = document.querySelector(`[data-section-index="${index}"]`);
    if (sectionEl && props.content[index]) {
      const newData = JSON.parse(JSON.stringify(props.content[index].data || {}));
      const fieldElements = sectionEl.querySelectorAll('[data-field]');
      let changed = false;
      
      fieldElements.forEach((el) => {
        const fieldName = el.getAttribute('data-field');
        const elementType = el.getAttribute('data-element-type');
        const isContentEditable = el.getAttribute('contenteditable') === 'true';
        const isDirtyOrFocused = el.getAttribute('data-bk-inline-dirty') === '1' || el === activeEl || (activeEl ? el.contains(activeEl) : false);
        if (fieldName && isContentEditable && isDirtyOrFocused && elementType !== 'image' && elementType !== 'link') {
          const isHtmlField = fieldName === 'htmlContent' || fieldName === 'richtext' || fieldName.toLowerCase().includes('html') || fieldName.toLowerCase().includes('richtext');
          const hasBr = !!(el.innerHTML && el.innerHTML.includes('<br'));
          let text = '';
          if (isHtmlField) {
            text = el.innerHTML || '';
          } else if (hasBr) {
            text = sanitizeTextWithBr(el.innerHTML || '');
          } else {
            text = (el.textContent || '').replace(/<!--[\s\S]*?-->/g, '').trim();
          }
          const pathParts = fieldName.split('.');
          let current = newData;
          for (let i = 0; i < pathParts.length - 1; i++) {
            const part = pathParts[i];
            if (!current[part]) current[part] = isNaN(Number(pathParts[i+1])) ? {} : [];
            current = current[part];
          }
          const lastKey = pathParts[pathParts.length - 1];
          if (current[lastKey] !== text) {
            current[lastKey] = text;
            changed = true;
          }
          el.removeAttribute('data-bk-inline-dirty');
        }
      });

      if (changed && props.onUpdate$) {
        const newContent = [...props.content];
        newContent[index] = { ...newContent[index], data: newData };
        await props.onUpdate$(newContent);
      }
    }

    editingSectionIndex.value = index;
  });

  return (
    <div 
      class="page-sections-container"
      style={`display: flex; flex-direction: column; gap: ${spacing.lg}; width: 100%; position: relative;`}
      onClick$={editable ? handleEditClick : undefined}
      onInput$={editable ? markInlineDirty : undefined}
      onBlur$={editable ? handleInlineInput : undefined}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400..900;1,400..900&display=swap');
        [contenteditable="true"] {
          outline: none;
          transition: outline 0.15s ease, box-shadow 0.15s ease;
        }
        [contenteditable="true"]:focus {
          outline: 2px dashed #047EEC !important;
          outline-offset: 4px;
          border-radius: 4px;
        }
        [contenteditable="true"]:hover {
          outline: 1px dashed rgba(4, 126, 236, 0.4);
          outline-offset: 2px;
          border-radius: 4px;
        }
        @media (max-width: 1024px) {
          .page-hero-section { padding: 2rem 0 0 !important; }
          .page-intro-section { padding-top: 2rem !important; padding-bottom: 2rem !important; }
          .page-intro-grid { grid-template-columns: 1fr !important; gap: 2rem !important; }
          .page-intro-image-wrap { order: -1; padding: 0 1rem !important; }
          .page-intro-image-wrap img { width: 100% !important; height: auto !important; max-height: 400px; object-fit: cover; }
          .page-pricing-section { padding-top: 2rem !important; padding-bottom: 2rem !important; }
          .page-pricing-main { grid-template-columns: 1fr !important; gap: 1rem !important; }
          .page-faq-section { padding-top: 2rem !important; padding-bottom: 2rem !important; }
          .page-testimonials-section { padding-top: 2rem !important; padding-bottom: 2rem !important; }
          .page-hero-text3, .page-hero-text4 { padding-left: 1rem !important; padding-right: 1rem !important; }
          .testimonials-grid { column-count: 1 !important; }
        }
      `}</style>
      
      {editable && activeTooltip.value && (
        <SectionEditorTooltip 
          tooltip={activeTooltip.value}
          onClose$={$(() => activeTooltip.value = null)}
          onUpdate$={onSectionFieldUpdate$}
        />
      )}

    <div style="width: 100%;">
      {Array.isArray(content) && content.map((section, index) => {
        if (!editable && !section.enabled) return null;
        
        const renderedSection = (() => {
          switch (section.type) {
            case "hero_slider":
            case "heroSlider":
                  return <HeroSliderSection data={section.data || {}} order={index} editable={editable} />;
                case "hero_slider_2":
                case "heroSlider2":
                  return <HeroSliderSection2 data={section.data || {}} order={index} editable={editable} />;
                case "landing_hero":
                case "landingHero":
                case "hero_landing":
                case "heroLanding":
                  return (
                    <LandingHeroSection
                      data={section.data || {}}
                      order={index}
                      editable={editable}
                      previewMode={previewMode}
                    />
                  );
                case "sc_navbar":
                case "superconsole_navbar":
                case "superconsoleNavbar":
                  return (
                    <SuperConsoleNavbarSection
                      data={section.data || {}}
                      order={index}
                      editable={editable}
                      previewMode={previewMode}
                    />
                  );
                case "sc_hero":
                case "superconsole_hero":
                case "superconsoleHero":
                  return (
                    <SuperConsoleHeroSection
                      data={section.data || {}}
                      order={index}
                      editable={editable}
                      previewMode={previewMode}
                    />
                  );
                case "sc_use_cases":
                case "superconsole_use_cases":
                case "superconsoleUseCases":
                  return (
                    <SuperConsoleUseCasesSection
                      data={section.data || {}}
                      order={index}
                      editable={editable}
                      previewMode={previewMode}
                    />
                  );
                case "sc_workspace":
                case "superconsole_workspace":
                case "superconsoleWorkspace":
                case "sc_right":
                case "superconsole_right":
                case "superconsoleRight":
                  return (
                    <SuperConsoleWorkspaceSection
                      data={section.data || {}}
                      order={index}
                      editable={editable}
                      previewMode={previewMode}
                    />
                  );
                case "sc_under_the_hood":
                case "superconsole_under_the_hood":
                case "superconsoleUnderTheHood":
                case "sc_hood":
                case "superconsole_hood":
                case "superconsoleHood":
                case "sc_left":
                case "superconsole_left":
                case "superconsoleLeft":
                  return (
                    <SuperConsoleUnderTheHoodSection
                      data={section.data || {}}
                      order={index}
                      editable={editable}
                      previewMode={previewMode}
                    />
                  );
                case "sc_footer":
                case "superconsole_footer":
                case "superconsoleFooter":
                  return (
                    <SuperConsoleFooterSection
                      data={section.data || {}}
                      order={index}
                      editable={editable}
                      previewMode={previewMode}
                    />
                  );
                case "hero_section":
                case "heroSection":
                  return (
                    <HeroSection 
                      data={section.data || {}} 
                      order={index} 
                      editable={editable}
                    />
                  );
                case "text":
                case "textField":
                  return <TextSection data={section.data || {}} order={index} editable={editable} previewMode={previewMode} />;
                case "text_left":
                case "textLeft":
                  return <TextLeftSection data={section.data || {}} order={index} editable={editable} previewMode={previewMode} />;
                case "show_links":
                case "showLinks":
                  return <ShowLinks data={section.data || {}} categorySections={categorySections} order={index} editable={editable} previewMode={previewMode} />;
                case "show_links_centred":
                case "showLinksCentred":
                  return <ShowLinksCentred data={section.data || {}} categorySections={categorySections} order={index} editable={editable} previewMode={previewMode} />;
                case "featured":
                case "featuredSection":
                  return (
                    <FeaturedSection 
                      data={section.data || {}} 
                      order={index} 
                      previewMode={previewMode} 
                      editable={editable}
                    />
                  );
                case "intro":
                case "introSection":
                  return (
                    <IntroSection 
                      data={section.data || {}} 
                      order={index} 
                      previewMode={previewMode} 
                      editable={editable}
                    />
                  );
                case "categories":
                  if (!categorySections || categorySections.length === 0) return null;
                  return (
                    <CategorySections
                      sections={categorySections}
                      fullWidth
                      sectionBackground="var(--surface-1)"
                      centerHeader
                      listGap="2rem"
                    />
                  );
                case "curriculum":
                  return <CurriculumSection data={section.data || { modules: [] }} order={index} previewMode={previewMode} editable={editable} />;
                case "people_section":
                case "peopleSection":
                  return <PeopleSection data={section.data || { people: [] }} order={index} previewMode={previewMode} editable={editable} />;
                case "about_section":
                case "aboutSection":
                  return (
                    <AboutSection 
                      data={section.data || {}} 
                      order={index} 
                      previewMode={previewMode} 
                      editable={editable}
                    />
                  );
                case "cta_section":
                case "ctaSection":
                  return (
                    <CtaSection 
                      data={section.data || {}} 
                      order={index} 
                      previewMode={previewMode} 
                      editable={editable}
                    />
                  );
                case "testimonials":
                  return <TestimonialsSection data={section.data || { items: [] }} order={index} previewMode={previewMode} editable={editable} />;
                case "pricing":
                  return <PricingSection data={section.data || { plans: [] }} order={index} previewMode={previewMode} editable={editable} />;
                case "faq":
                  return <FaqSection data={section.data || { items: [] }} order={index} previewMode={previewMode} editable={editable} />;
                case "skill_drop":
                case "skillDrop":
                case "skill_gate":
                case "skillGate":
                  return (
                    <SkillDropSection
                      data={section.data || {}}
                      order={index}
                      previewMode={previewMode}
                      editable={editable}
                      onSubscribeEmail$={$(async (email: string) => {
                        await importSubscribers([{ email, topics: JSON.stringify(["skill_drop"]) }]);
                      })}
                    />
                  );
                case "drops_showcase":
                case "dropsShowcase":
                case "skill_drop_full":
                case "skillDropFull":
                  return (
                    <DropsShowcaseSection
                      data={section.data || {}}
                      order={index}
                      previewMode={previewMode}
                      editable={editable}
                      onSubscribeEmail$={$(async (email: string) => {
                        await importSubscribers([{ email, topics: JSON.stringify(["drops_showcase"]) }]);
                      })}
                    />
                  );
                case "chat_drop":
                case "chatDrop":
                case "chat_gate":
                case "chatGate":
                  return (
                    <ChatDropSection
                      data={section.data || {}}
                      order={index}
                      previewMode={previewMode}
                      editable={editable}
                      pageShareBaseUrl={props.pageShareBaseUrl}
                      onSubscribeEmail$={$(async (email: string) => {
                        await importSubscribers([{ email, topics: JSON.stringify(["chat_drop"]) }]);
                      })}
                    />
                  );
                case "resource_vault":
                case "resourceVault":
                case "vault":
                  return (
                    <ResourceVaultSection
                      data={section.data || {}}
                      order={index}
                      previewMode={previewMode}
                      editable={editable}
                      pageShareBaseUrl={props.pageShareBaseUrl}
                      onSubscribeEmail$={$(async (email: string) => {
                        await importSubscribers([{ email, topics: JSON.stringify(["resource_vault"]) }]);
                      })}
                    />
                  );
                case "custom": {
                  const comp = (section.component_id && props.customComponents)
                    ? props.customComponents[section.component_id]
                    : null;
                  const rawHtml = comp?.html || (section.data as any)?.html || (section as any).html;
                  const rawCss = comp?.css || (section.data as any)?.css || (section as any).css;

                  if (rawHtml) {
                    let renderedHtml = rawHtml;
                    if (!editable) {
                      renderedHtml = renderedHtml.replace(/\s+contenteditable=["'](?:true|plaintext-only)["']/gi, '');
                    }
                    const secData = section.data && typeof section.data === "object" ? section.data : {};

                    const styleOnlyKeys = new Set([
                      "bgColor",
                      "backgroundColor",
                      "textColor",
                      "color",
                      "accentColor",
                      "borderColor",
                    ]);

                    for (const [key, val] of Object.entries(secData)) {
                      if (val !== undefined && val !== null && typeof val === "string" && !styleOnlyKeys.has(key)) {
                        const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                        // 1. Text elements: <span/h1/p/button data-field="key">...</span> (never overwrite container/box/color elements)
                        const textRegex = new RegExp(`(<(?!a\\b|img\\b|section\\b)(?![^>]*data-element-type=["'](?:box|color|image|link)["'])[^>]*data-field=["']${escapedKey}["'][^>]*>)([\\s\\S]*?)(<\\/[a-zA-Z0-9]+>)`, 'g');
                        renderedHtml = renderedHtml.replace(textRegex, (_m: string, g1: string, _g2: string, g3: string) => `${g1}${val}${g3}`);

                        // 2. Link elements: href attribute on <a data-field="key">
                        const linkRegex1 = new RegExp(`(<a\\b[^>]*data-field=["']${escapedKey}["'][^>]*\\bhref=["'])[^"']*?(["'])`, 'g');
                        renderedHtml = renderedHtml.replace(linkRegex1, (_m: string, g1: string, g2: string) => `${g1}${val}${g2}`);
                        const linkRegex2 = new RegExp(`(<a\\b[^>]*\\bhref=["'])[^"']*?(["'][^>]*data-field=["']${escapedKey}["'])`, 'g');
                        renderedHtml = renderedHtml.replace(linkRegex2, (_m: string, g1: string, g2: string) => `${g1}${val}${g2}`);

                        // 3. Image elements: src attribute on <img data-field="key">
                        const imgRegex1 = new RegExp(`(<img\\b[^>]*data-field=["']${escapedKey}["'][^>]*\\bsrc=["'])[^"']*?(["'])`, 'g');
                        renderedHtml = renderedHtml.replace(imgRegex1, (_m: string, g1: string, g2: string) => `${g1}${val}${g2}`);
                        const imgRegex2 = new RegExp(`(<img\\b[^>]*\\bsrc=["'])[^"']*?(["'][^>]*data-field=["']${escapedKey}["'])`, 'g');
                        renderedHtml = renderedHtml.replace(imgRegex2, (_m: string, g1: string, g2: string) => `${g1}${val}${g2}`);
                      }
                    }

                    // Dynamic CSS variables and style overrides for colors
                    const styleObj: Record<string, string> = {};
                    if (secData.bgColor || secData.backgroundColor) {
                      const bg = secData.bgColor || secData.backgroundColor;
                      styleObj["--bg-color"] = bg;
                      styleObj["--surface-1"] = bg;
                      styleObj["backgroundColor"] = bg;
                    }
                    if (secData.textColor || secData.color) {
                      const tc = secData.textColor || secData.color;
                      styleObj["--text-color"] = tc;
                      styleObj["--text-primary"] = tc;
                      styleObj["color"] = tc;
                    }
                    if (secData.accentColor) {
                      styleObj["--accent-color"] = secData.accentColor;
                      styleObj["--accent"] = secData.accentColor;
                    }

                    return (
                      <div class="custom-component-wrapper" style={styleObj}>
                        {rawCss && <style dangerouslySetInnerHTML={rawCss} />}
                        <div dangerouslySetInnerHTML={renderedHtml} />
                      </div>
                    );
                  }
                  return (
                    <div style={{ padding: "40px", textAlign: "center", color: "var(--text-secondary)", background: "var(--surface-2)", border: "1px dashed var(--border)", borderRadius: "8px" }}>
                      <p style={{ margin: 0, fontSize: "14px" }}>Custom Component ({section.component_id || "Unspecified"}) Loading...</p>
                    </div>
                  );
                }
                default:
                  return null;
              }
            })();

            return (
              <SectionWrapper
                key={section.id}
                id={section.id}
                name={formatSectionTitle(section.type)}
                index={index}
                editable={editable}
                isFirst={index === 0}
                isLast={index === content.length - 1}
                onEdit$={editable ? $(() => handleOpenEditModal(index)) : undefined}
                onMoveUp$={editable ? $(() => handleMoveUp(index)) : undefined}
                onMoveDown$={editable ? $(() => handleMoveDown(index)) : undefined}
                onDelete$={editable ? $(() => handleDelete(index)) : undefined}
                onBgColor$={editable ? $((e, el) => handleBgColorClick(index, e, el)) : undefined}
              >
                <div data-section-index={index} style={`order: ${index}; ${!section.enabled && editable ? 'opacity: 0.5;' : ''}`}>
                  {renderedSection}
                </div>
              </SectionWrapper>
            );
      })}

      {editable && (() => {
        const activeEditingSection = editingSectionIndex.value !== null && content[editingSectionIndex.value] ? content[editingSectionIndex.value] : null;
        const activeCustomComp = (activeEditingSection?.type === "custom" && activeEditingSection.component_id && props.customComponents)
          ? props.customComponents[activeEditingSection.component_id]
          : null;

        let activeCustomSchema: any[] | undefined = undefined;
        if (activeCustomComp) {
          if (activeCustomComp.schema) {
            try {
              const parsed = typeof activeCustomComp.schema === "string" ? JSON.parse(activeCustomComp.schema) : activeCustomComp.schema;
              if (Array.isArray(parsed) && parsed.length > 0) {
                activeCustomSchema = parsed;
              }
            } catch {
              // fallback
            }
          }

          if (!activeCustomSchema && activeCustomComp.html) {
            const fields: any[] = [];
            const seen = new Set<string>();
            const regex = /data-field=["']([^"']+)["']/g;
            let match;
            while ((match = regex.exec(activeCustomComp.html)) !== null) {
              const fName = match[1].trim();
              if (fName && !seen.has(fName)) {
                seen.add(fName);
                const lower = fName.toLowerCase();
                const fType = (lower.includes("desc") || lower.includes("subtitle") || lower.includes("text") || lower.includes("content"))
                  ? "textarea"
                  : "text";
                const fLabel = fName.replace(/([A-Z])/g, ' $1').replace(/[-_]/g, ' ').replace(/^./, (str) => str.toUpperCase()).trim();
                fields.push({ name: fName, label: fLabel, type: fType });
              }
            }
            if (fields.length > 0) {
              activeCustomSchema = fields;
            }
          }

          // Always ensure color and button URL controls exist on custom component schema
          if (activeCustomSchema && Array.isArray(activeCustomSchema)) {
            const hasBg = activeCustomSchema.some((f) => f.name === "bgColor" || f.name === "backgroundColor");
            const hasText = activeCustomSchema.some((f) => f.name === "textColor" || f.name === "color");
            if (!hasBg) {
              activeCustomSchema.push({ name: "bgColor", label: "Background Color", type: "color" });
            }
            if (!hasText) {
              activeCustomSchema.push({ name: "textColor", label: "Text Color", type: "color" });
            }

            const btnFields = activeCustomSchema.filter((f) => {
              const lower = f.name.toLowerCase();
              return (
                (lower.includes("btn") || lower.includes("button") || f.type === "button") &&
                !lower.endsWith("url") &&
                !lower.endsWith("link") &&
                f.type !== "url"
              );
            });
            for (const bf of btnFields) {
              const urlName = `${bf.name}Url`;
              if (!activeCustomSchema.some((f) => f.name === urlName || f.name === `${bf.name}Link`)) {
                activeCustomSchema.push({ name: urlName, label: `${bf.label} Link (URL)`, type: "url" });
              }
            }
          }
        }

        return (
          <SectionEditorModal
            sectionKey={activeEditingSection ? activeEditingSection.type : ""}
            customSchema={activeCustomSchema}
            customTitle={activeCustomComp ? "Custom Component" : undefined}
            pageShareBaseUrl={props.pageShareBaseUrl}
            isOpen={editingSectionIndex.value !== null && !!activeEditingSection}
            onClose$={$(() => { editingSectionIndex.value = null; })}
            sectionData={activeEditingSection ? (activeEditingSection.data || {}) : {}}
            onUpdate$={$(async (newData: any) => {
              if (!props.onUpdate$) return;
              const targetIdx = editingSectionIndex.value;
              if (targetIdx === null || !props.content[targetIdx]) return;
              const newContent = [...props.content];
              newContent[targetIdx] = {
                ...newContent[targetIdx],
                data: newData
              };
              await props.onUpdate$(newContent);
            })}
          />
        );
      })()}
    </div>
    </div>
  );
});
