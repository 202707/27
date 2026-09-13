// src/components/common/ProviderIcon.tsx
// High-performance AI / LLM Model & Provider Logo component using @lobehub/icons SVG assets.

import { component$ } from "@builder.io/qwik";

import openrouterSvg from "@lobehub/icons-static-svg/icons/openrouter.svg?raw";
import openrouterColorSvg from "@lobehub/icons-static-svg/icons/openrouter-color.svg?raw";

import anthropicSvg from "@lobehub/icons-static-svg/icons/anthropic.svg?raw";
import claudeSvg from "@lobehub/icons-static-svg/icons/claude.svg?raw";
import claudeColorSvg from "@lobehub/icons-static-svg/icons/claude-color.svg?raw";

import geminiSvg from "@lobehub/icons-static-svg/icons/gemini.svg?raw";
import geminiColorSvg from "@lobehub/icons-static-svg/icons/gemini-color.svg?raw";
import googleSvg from "@lobehub/icons-static-svg/icons/google.svg?raw";
import googleColorSvg from "@lobehub/icons-static-svg/icons/google-color.svg?raw";

import openaiSvg from "@lobehub/icons-static-svg/icons/openai.svg?raw";

import deepseekSvg from "@lobehub/icons-static-svg/icons/deepseek.svg?raw";
import deepseekColorSvg from "@lobehub/icons-static-svg/icons/deepseek-color.svg?raw";

import metaSvg from "@lobehub/icons-static-svg/icons/meta.svg?raw";
import metaColorSvg from "@lobehub/icons-static-svg/icons/meta-color.svg?raw";

import groqSvg from "@lobehub/icons-static-svg/icons/groq.svg?raw";

import mistralSvg from "@lobehub/icons-static-svg/icons/mistral.svg?raw";
import mistralColorSvg from "@lobehub/icons-static-svg/icons/mistral-color.svg?raw";

import ollamaSvg from "@lobehub/icons-static-svg/icons/ollama.svg?raw";

import xaiSvg from "@lobehub/icons-static-svg/icons/xai.svg?raw";
import grokSvg from "@lobehub/icons-static-svg/icons/grok.svg?raw";

import workersaiColorSvg from "@lobehub/icons-static-svg/icons/workersai-color.svg?raw";
import cloudflareColorSvg from "@lobehub/icons-static-svg/icons/cloudflare-color.svg?raw";

import cohereSvg from "@lobehub/icons-static-svg/icons/cohere.svg?raw";
import cohereColorSvg from "@lobehub/icons-static-svg/icons/cohere-color.svg?raw";

import togetherSvg from "@lobehub/icons-static-svg/icons/together.svg?raw";
import togetherColorSvg from "@lobehub/icons-static-svg/icons/together-color.svg?raw";

import perplexitySvg from "@lobehub/icons-static-svg/icons/perplexity.svg?raw";
import perplexityColorSvg from "@lobehub/icons-static-svg/icons/perplexity-color.svg?raw";

import qwenSvg from "@lobehub/icons-static-svg/icons/qwen.svg?raw";
import qwenColorSvg from "@lobehub/icons-static-svg/icons/qwen-color.svg?raw";

import huggingfaceSvg from "@lobehub/icons-static-svg/icons/huggingface.svg?raw";
import huggingfaceColorSvg from "@lobehub/icons-static-svg/icons/huggingface-color.svg?raw";

import azureSvg from "@lobehub/icons-static-svg/icons/azure.svg?raw";
import azureColorSvg from "@lobehub/icons-static-svg/icons/azure-color.svg?raw";

import bedrockSvg from "@lobehub/icons-static-svg/icons/bedrock.svg?raw";
import bedrockColorSvg from "@lobehub/icons-static-svg/icons/bedrock-color.svg?raw";

import githubSvg from "@lobehub/icons-static-svg/icons/github.svg?raw";
import githubcopilotSvg from "@lobehub/icons-static-svg/icons/githubcopilot.svg?raw";

export interface ProviderIconProps {
  provider: string;
  size?: number | string;
  color?: boolean;
  class?: string;
  style?: string;
}

const wrapSvg = (svg: string): string => {
  if (!svg) return "";
  // Ensure the SVG fills the wrapper container
  return svg
    .replace(/<svg\b([^>]*)>/i, (_match, attrs) => {
      // replace or inject width and height with 100%
      const cleaned = attrs
        .replace(/\bwidth="[^"]*"/gi, '')
        .replace(/\bheight="[^"]*"/gi, '')
        .replace(/\bstyle="[^"]*"/gi, '');
      return `<svg width="100%" height="100%" style="display:block;overflow:visible;" ${cleaned}>`;
    });
};

const ICONS: Record<string, { mono: string; color: string }> = {
  openrouter: { mono: wrapSvg(openrouterSvg), color: wrapSvg(openrouterColorSvg) },
  anthropic: { mono: wrapSvg(anthropicSvg), color: wrapSvg(anthropicSvg) },
  claude: { mono: wrapSvg(claudeSvg), color: wrapSvg(claudeColorSvg) },
  gemini: { mono: wrapSvg(geminiSvg), color: wrapSvg(geminiColorSvg) },
  google: { mono: wrapSvg(googleSvg), color: wrapSvg(googleColorSvg) },
  openai: { mono: wrapSvg(openaiSvg), color: wrapSvg(openaiSvg) },
  chatgpt: { mono: wrapSvg(openaiSvg), color: wrapSvg(openaiSvg) },
  deepseek: { mono: wrapSvg(deepseekSvg), color: wrapSvg(deepseekColorSvg) },
  meta: { mono: wrapSvg(metaSvg), color: wrapSvg(metaColorSvg) },
  llama: { mono: wrapSvg(metaSvg), color: wrapSvg(metaColorSvg) },
  "meta-llama": { mono: wrapSvg(metaSvg), color: wrapSvg(metaColorSvg) },
  groq: { mono: wrapSvg(groqSvg), color: wrapSvg(groqSvg) },
  mistral: { mono: wrapSvg(mistralSvg), color: wrapSvg(mistralColorSvg) },
  ollama: { mono: wrapSvg(ollamaSvg), color: wrapSvg(ollamaSvg) },
  xai: { mono: wrapSvg(xaiSvg), color: wrapSvg(grokSvg) },
  grok: { mono: wrapSvg(grokSvg), color: wrapSvg(grokSvg) },
  cloudflare: { mono: wrapSvg(cloudflareColorSvg), color: wrapSvg(cloudflareColorSvg) },
  workersai: { mono: wrapSvg(workersaiColorSvg), color: wrapSvg(workersaiColorSvg) },
  cohere: { mono: wrapSvg(cohereSvg), color: wrapSvg(cohereColorSvg) },
  together: { mono: wrapSvg(togetherSvg), color: wrapSvg(togetherColorSvg) },
  togetherai: { mono: wrapSvg(togetherSvg), color: wrapSvg(togetherColorSvg) },
  perplexity: { mono: wrapSvg(perplexitySvg), color: wrapSvg(perplexityColorSvg) },
  qwen: { mono: wrapSvg(qwenSvg), color: wrapSvg(qwenColorSvg) },
  huggingface: { mono: wrapSvg(huggingfaceSvg), color: wrapSvg(huggingfaceColorSvg) },
  azure: { mono: wrapSvg(azureSvg), color: wrapSvg(azureColorSvg) },
  bedrock: { mono: wrapSvg(bedrockSvg), color: wrapSvg(bedrockColorSvg) },
  aws: { mono: wrapSvg(bedrockSvg), color: wrapSvg(bedrockColorSvg) },
  github: { mono: wrapSvg(githubSvg), color: wrapSvg(githubcopilotSvg) },
  githubcopilot: { mono: wrapSvg(githubcopilotSvg), color: wrapSvg(githubcopilotSvg) },
};

/**
 * Returns the SVG string for a given provider or model identifier.
 */
export function getProviderSvg(providerOrModel: string, color: boolean = true): string {
  const normalized = (providerOrModel || "").toLowerCase().trim();
  
  // Check exact key
  if (ICONS[normalized]) {
    return color ? ICONS[normalized].color : ICONS[normalized].mono;
  }

  // Check prefix / partial match
  if (normalized.includes("claude")) {
    return color ? ICONS.claude.color : ICONS.claude.mono;
  }
  if (normalized.includes("anthropic")) {
    return color ? ICONS.anthropic.color : ICONS.anthropic.mono;
  }
  if (normalized.includes("gemini") || normalized.includes("google")) {
    return color ? ICONS.gemini.color : ICONS.gemini.mono;
  }
  if (normalized.includes("gpt") || normalized.includes("openai") || normalized.includes("o1") || normalized.includes("o3") || normalized.includes("o4")) {
    return color ? ICONS.openai.color : ICONS.openai.mono;
  }
  if (normalized.includes("deepseek")) {
    return color ? ICONS.deepseek.color : ICONS.deepseek.mono;
  }
  if (normalized.includes("llama") || normalized.includes("meta")) {
    return color ? ICONS.meta.color : ICONS.meta.mono;
  }
  if (normalized.includes("groq")) {
    return color ? ICONS.groq.color : ICONS.groq.mono;
  }
  if (normalized.includes("mistral") || normalized.includes("codestral")) {
    return color ? ICONS.mistral.color : ICONS.mistral.mono;
  }
  if (normalized.includes("qwen")) {
    return color ? ICONS.qwen.color : ICONS.qwen.mono;
  }
  if (normalized.includes("grok") || normalized.includes("xai")) {
    return color ? ICONS.grok.color : ICONS.grok.mono;
  }
  if (normalized.includes("openrouter")) {
    return color ? ICONS.openrouter.color : ICONS.openrouter.mono;
  }
  if (normalized.includes("workersai") || normalized.includes("cloudflare")) {
    return color ? ICONS.workersai.color : ICONS.workersai.mono;
  }

  return color ? ICONS.openrouter.color : ICONS.openrouter.mono;
}

export const ProviderIcon = component$<ProviderIconProps>(({
  provider,
  size = "1rem",
  color = true,
  class: className = "",
  style = "",
}) => {
  const sizeValue = typeof size === "number" ? `${size}px` : size;
  const svgContent = getProviderSvg(provider, color);

  return (
    <span
      class={`inline-flex items-center justify-center flex-shrink-0 ${className}`}
      style={`width:${sizeValue};height:${sizeValue};min-width:${sizeValue};min-height:${sizeValue};line-height:1;display:inline-flex;align-items:center;justify-content:center;${style}`}
      dangerouslySetInnerHTML={svgContent}
    />
  );
});
