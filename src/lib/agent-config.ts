import { getOpenRouterPricing, type OpenRouterPriceInfo } from "./ipc";

export interface AgentModelOption {
  id: string;
  name: string;
  provider: string; // Brand logo key: "gemini" | "claude" | "openai" | "deepseek" | "meta" | "qwen" | "anthropic" | "openrouter"
  price?: string;
  badge?: string;
}

export const AGENT_PROVIDER_OPTIONS: { id: string; name: string }[] = [
  { id: "openrouter", name: "OpenRouter" },
  { id: "gemini", name: "Gemini" },
  { id: "anthropic", name: "Anthropic" },
  { id: "openai", name: "OpenAI" },
  { id: "groq", name: "Groq" },
];

export const AGENT_MODEL_OPTIONS: Record<string, AgentModelOption[]> = {
  openrouter: [
    { id: "google/gemini-3.1-flash-lite", name: "Gemini 3.1 Flash Lite", provider: "gemini", price: "$0.25 / $1.50", badge: "Default" },
    { id: "google/gemini-3.5-flash-lite", name: "Gemini 3.5 Flash Lite", provider: "gemini", price: "$0.30 / $2.50" },
    { id: "anthropic/claude-5-sonnet", name: "Claude Sonnet 5", provider: "claude", price: "$2.00 / $10.00" },
    { id: "anthropic/claude-4-6-sonnet", name: "Claude Sonnet 4.6", provider: "claude", price: "$3.00 / $15.00" },
    { id: "anthropic/claude-5-opus", name: "Claude Opus 5", provider: "claude", price: "$5.00 / $25.00" },
    { id: "anthropic/claude-4-8-opus", name: "Claude Opus 4.8", provider: "claude", price: "$15.00 / $75.00" },
    { id: "anthropic/claude-5-fable", name: "Claude Fable 5", provider: "claude", price: "$10.00 / $50.00" },
    { id: "anthropic/claude-4-5-haiku", name: "Claude Haiku 4.5", provider: "claude", price: "$1.00 / $5.00" },
    { id: "openai/gpt-4o", name: "GPT-4o", provider: "openai", price: "$2.50 / $10.00" },
    { id: "google/gemini-2.5-pro", name: "Gemini 2.5 Pro", provider: "gemini", price: "$1.25 / $10.00" },
    { id: "deepseek/deepseek-r1", name: "DeepSeek R1", provider: "deepseek", price: "$0.70 / $2.50" },
    { id: "meta-llama/llama-3.3-70b-instruct", name: "Llama 3.3 70B", provider: "meta", price: "$0.10 / $0.32" },
    { id: "qwen/qwen-2.5-72b-instruct", name: "Qwen 2.5 72B", provider: "qwen", price: "$0.36 / $0.40" },
  ],
  gemini: [
    { id: "gemini-3.1-flash-lite", name: "Gemini 3.1 Flash Lite", provider: "gemini", price: "$0.25 / $1.50", badge: "Default" },
    { id: "gemini-3.1-flash", name: "Gemini 3.1 Flash", provider: "gemini", price: "$0.50 / $3.00" },
    { id: "gemini-3.1-pro", name: "Gemini 3.1 Pro", provider: "gemini", price: "$1.25 / $10.00" },
    { id: "gemini-3.5-flash", name: "Gemini 3.5 Flash", provider: "gemini", price: "$0.50 / $3.00" },
    { id: "gemini-3.5-flash-lite", name: "Gemini 3.5 Flash Lite", provider: "gemini", price: "$0.30 / $2.50" },
    { id: "gemini-3.8-flash", name: "Gemini 3.8 Flash", provider: "gemini", price: "$0.75 / $3.75" },
    { id: "gemini-2.5-flash", name: "Gemini 2.5 Flash", provider: "gemini", price: "$0.30 / $2.50" },
  ],
  anthropic: [
    { id: "claude-5-sonnet", name: "Claude Sonnet 5", provider: "claude", price: "$2.00 / $10.00", badge: "Default" },
    { id: "claude-4-6-sonnet", name: "Claude Sonnet 4.6", provider: "claude", price: "$3.00 / $15.00" },
    { id: "claude-5-opus", name: "Claude Opus 5", provider: "claude", price: "$5.00 / $25.00" },
    { id: "claude-4-8-opus", name: "Claude Opus 4.8", provider: "claude", price: "$15.00 / $75.00" },
    { id: "claude-5-fable", name: "Claude Fable 5", provider: "claude", price: "$10.00 / $50.00" },
    { id: "claude-4-5-haiku", name: "Claude Haiku 4.5", provider: "claude", price: "$1.00 / $5.00" },
  ],
  openai: [
    { id: "gpt-5.4-nano", name: "GPT-5.4 Nano", provider: "openai", price: "$0.05 / $0.20", badge: "Default" },
    { id: "gpt-5.4-mini", name: "GPT-5.4 Mini", provider: "openai", price: "$0.15 / $0.60" },
    { id: "gpt-4o", name: "GPT-4o", provider: "openai", price: "$2.50 / $10.00" },
    { id: "gpt-4o-mini", name: "GPT-4o Mini", provider: "openai", price: "$0.15 / $0.60" },
    { id: "o3-mini", name: "o3-mini", provider: "openai", price: "$1.10 / $4.40" },
  ],
  groq: [
    { id: "openai/gpt-oss-120b", name: "GPT-OSS 120B", provider: "openai", price: "$0.15 / $0.60", badge: "Default" },
    { id: "openai/gpt-oss-20b", name: "GPT-OSS 20B", provider: "openai", price: "$0.05 / $0.20", badge: "Fast" },
    { id: "groq/compound", name: "Groq Compound", provider: "groq", price: "$0.50 / $1.50", badge: "Compound" },
    { id: "groq/compound-mini", name: "Groq Compound Mini", provider: "groq", price: "$0.15 / $0.50", badge: "Mini" },
  ],
};

let livePricingCache: Record<string, OpenRouterPriceInfo> | null = null;

export async function fetchAndApplyLivePricing(): Promise<Record<string, OpenRouterPriceInfo> | null> {
  if (livePricingCache) return livePricingCache;
  try {
    const pricing = await getOpenRouterPricing();
    if (pricing && typeof pricing === "object") {
      livePricingCache = pricing;
      for (const list of Object.values(AGENT_MODEL_OPTIONS)) {
        for (const m of list) {
          const live = pricing[m.id] ||
            pricing[`google/${m.id}`] ||
            pricing[`anthropic/${m.id}`] ||
            pricing[`openai/${m.id}`] ||
            pricing[`deepseek/${m.id}`] ||
            pricing[`groq/${m.id}`] ||
            pricing[`meta-llama/${m.id}`] ||
            pricing[m.id.replace("claude-5-sonnet", "anthropic/claude-sonnet-5")] ||
            pricing[m.id.replace("claude-4-6-sonnet", "anthropic/claude-sonnet-4.6")] ||
            pricing[m.id.replace("claude-5-opus", "anthropic/claude-opus-5")] ||
            pricing[m.id.replace("claude-5-fable", "anthropic/claude-fable-5.1")] ||
            pricing[m.id.replace("claude-4-5-haiku", "anthropic/claude-haiku-4.5")];
          if (live && live.formatted) {
            m.price = live.formatted;
          }
        }
      }
      return pricing;
    }
  } catch (err) {
    console.warn("Could not fetch live OpenRouter model pricing:", err);
  }
  return null;
}

export function getModelDisplayName(modelId: string): string {
  for (const list of Object.values(AGENT_MODEL_OPTIONS)) {
    const found = list.find((m) => m.id === modelId);
    if (found) return found.name;
  }
  return modelId.split("/").pop() || modelId;
}

export function findProviderForModel(modelId: string): string {
  for (const [provKey, list] of Object.entries(AGENT_MODEL_OPTIONS)) {
    if (list.some((m) => m.id === modelId)) {
      return provKey;
    }
  }
  if (modelId.includes("anthropic") || modelId.includes("claude")) return "anthropic";
  if (modelId.includes("google") || modelId.includes("gemini")) return "gemini";
  if (modelId.includes("gpt-oss") || modelId.includes("compound") || modelId.includes("groq")) return "groq";
  if (modelId.includes("openai") || modelId.includes("gpt")) return "openai";
  return "openrouter";
}

export function detectDefaultAiConnection(connections: any[]): { provider: string; model: string } {
  if (!Array.isArray(connections) || connections.length === 0) {
    return { provider: "gemini", model: "gemini-3.1-flash-lite" };
  }

  // 1. Check for connection explicitly marked is_primary
  for (const conn of connections) {
    if (!conn || !conn.service) continue;
    let isPrimary = false;
    let defaultModel = "";
    try {
      const extra = typeof conn.extra === "string" ? JSON.parse(conn.extra || "{}") : conn.extra || {};
      if (extra.is_primary === true || extra.primary === true) isPrimary = true;
      if (extra.default_model) defaultModel = extra.default_model;
    } catch {}

    if (isPrimary) {
      const s = (conn.service || "").toLowerCase();
      const prov = (s.includes("gemini") || s.includes("google")) ? "gemini" :
                   (s.includes("anthropic") || s.includes("claude")) ? "anthropic" :
                   (s.includes("openai") || s.includes("gpt")) ? "openai" :
                   (s.includes("groq")) ? "groq" : "openrouter";
      const model = defaultModel || conn.label || (
        prov === "gemini" ? "gemini-3.1-flash-lite" :
        prov === "anthropic" ? "claude-5-sonnet" :
        prov === "openai" ? "gpt-5.4-nano" :
        prov === "groq" ? "openai/gpt-oss-120b" :
        "google/gemini-3.5-flash-lite"
      );
      return { provider: prov, model };
    }
  }

  // 2. Check if gemini connection is configured and active
  const geminiConn = connections.find((c) => c && c.is_active !== false && ["gemini", "google", "google_ai", "googleai"].includes((c.service || "").toLowerCase()));
  if (geminiConn) {
    let defaultModel = "";
    try {
      const extra = typeof geminiConn.extra === "string" ? JSON.parse(geminiConn.extra || "{}") : geminiConn.extra || {};
      if (extra.default_model) defaultModel = extra.default_model;
    } catch {}
    return {
      provider: "gemini",
      model: defaultModel || geminiConn.label || "gemini-3.1-flash-lite",
    };
  }

  // 3. Check openrouter
  const openrouterConn = connections.find((c) => c && c.is_active !== false && (c.service || "").toLowerCase() === "openrouter");
  if (openrouterConn) {
    let defaultModel = "";
    try {
      const extra = typeof openrouterConn.extra === "string" ? JSON.parse(openrouterConn.extra || "{}") : openrouterConn.extra || {};
      if (extra.default_model) defaultModel = extra.default_model;
    } catch {}
    return {
      provider: "openrouter",
      model: defaultModel || openrouterConn.label || "google/gemini-3.5-flash-lite",
    };
  }

  // 4. Check anthropic
  const anthropicConn = connections.find((c) => c && c.is_active !== false && ["anthropic", "claude"].includes((c.service || "").toLowerCase()));
  if (anthropicConn) {
    let defaultModel = "";
    try {
      const extra = typeof anthropicConn.extra === "string" ? JSON.parse(anthropicConn.extra || "{}") : anthropicConn.extra || {};
      if (extra.default_model) defaultModel = extra.default_model;
    } catch {}
    return {
      provider: "anthropic",
      model: defaultModel || anthropicConn.label || "claude-5-sonnet",
    };
  }

  // 5. Check openai
  const openaiConn = connections.find((c) => c && c.is_active !== false && (c.service || "").toLowerCase() === "openai");
  if (openaiConn) {
    let defaultModel = "";
    try {
      const extra = typeof openaiConn.extra === "string" ? JSON.parse(openaiConn.extra || "{}") : openaiConn.extra || {};
      if (extra.default_model) defaultModel = extra.default_model;
    } catch {}
    return {
      provider: "openai",
      model: defaultModel || openaiConn.label || "gpt-5.4-nano",
    };
  }

  // 6. Check groq
  const groqConn = connections.find((c) => c && c.is_active !== false && (c.service || "").toLowerCase() === "groq");
  if (groqConn) {
    let defaultModel = "";
    try {
      const extra = typeof groqConn.extra === "string" ? JSON.parse(groqConn.extra || "{}") : groqConn.extra || {};
      if (extra.default_model) defaultModel = extra.default_model;
    } catch {}
    return {
      provider: "groq",
      model: defaultModel || groqConn.label || "openai/gpt-oss-120b",
    };
  }

  return { provider: "gemini", model: "gemini-3.1-flash-lite" };
}

// ── In-Memory Session & Message Cache (0ms instant switching) ────────────────
const agentSessionCache = new Map<string, any[]>();
let cachedAnalyticsData: any = null;
let cachedSessionsList: any[] | null = null;
let cachedActiveSessionId: string | null = null;
let cachedStaffLookup: Record<string, string> | null = null;

export function getCachedSessionMessages(sessionId: string): any[] | undefined {
  return agentSessionCache.get(sessionId);
}

export function setCachedSessionMessages(sessionId: string, messages: any[]): void {
  agentSessionCache.set(sessionId, messages);
}

export function deleteCachedSession(sessionId: string): void {
  agentSessionCache.delete(sessionId);
}

export function clearCachedSessions(): void {
  agentSessionCache.clear();
}

export function getCachedAgentAnalytics(): any | null {
  return cachedAnalyticsData;
}

export function setCachedAgentAnalytics(data: any | null): void {
  cachedAnalyticsData = data;
}

export function getCachedSessionsList(): any[] | null {
  return cachedSessionsList;
}

export function setCachedSessionsList(list: any[] | null): void {
  cachedSessionsList = list;
}

export function getCachedActiveSessionId(): string | null {
  return cachedActiveSessionId;
}

export function setCachedActiveSessionId(id: string | null): void {
  cachedActiveSessionId = id;
}

export function getCachedStaffLookup(): Record<string, string> | null {
  return cachedStaffLookup;
}

export function setCachedStaffLookup(map: Record<string, string>): void {
  cachedStaffLookup = map;
}

