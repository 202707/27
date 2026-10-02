// src/components/insights/types.ts
//
// Shared types, currency helpers, in-memory singleton cache, and CSS styles for Insights telemetry cards.
// Currency and country are derived directly from the `settings` table (settings.currency, settings.country) and `fin_tax_configs`.

import { invoke } from "@tauri-apps/api/core";
import { type RealAnalyticsState, type AnalyticsTimeRange } from "~/lib/app-context";
import { TOP_25_CURRENCIES } from "~/components/common/CountryCurrency";
import { TOP_25_COUNTRIES } from "~/components/common/Country";
import { getCachedAgentAnalytics, setCachedAgentAnalytics } from "~/lib/agent-config";

export type { RealAnalyticsState, AnalyticsTimeRange };

export interface MiniMetric {
  label: string;
  value: string;
  change: string;
  isPositive: boolean;
}

export interface BarDataPoint {
  label: string;
  value: number;
  heightPct: number;
  displayVal: string;
}

export interface ResolvedTimeSeries {
  labels: string[];
  values: number[];
  subtitle: string;
  isAllYearly?: boolean;
}

// ── Time Series & Spline Resolvers ──────────────────────────────────────────

export function parseJsonDict(jsonStrOrObj?: any): Record<string, number> {
  if (!jsonStrOrObj) return {};
  let parsed = jsonStrOrObj;
  if (typeof jsonStrOrObj === "string") {
    try {
      parsed = JSON.parse(jsonStrOrObj);
    } catch {
      return {};
    }
  }
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    const result: Record<string, number> = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (typeof val === "number") {
        result[key] = val;
      } else if (typeof val === "string" && !isNaN(Number(val))) {
        result[key] = Number(val);
      }
    }
    return result;
  }
  return {};
}

export function resolveTimeSeriesData(
  range: AnalyticsTimeRange = "7d",
  data7d?: any,
  data30d?: any,
  data12m?: any,
  lifetime?: Record<string, number>,
  fallbackTotal = 0
): ResolvedTimeSeries {
  if (range === "7d") {
    let raw = [0, 0, 0, 0, 0, 0, 0];
    if (Array.isArray(data7d)) {
      if (data7d.length === 7 && data7d.every((x) => typeof x === "number")) {
        raw = [...data7d];
      } else if (data7d.length > 0 && data7d.length < 7 && data7d.every((x) => typeof x === "number")) {
        const todayDayIdx = (new Date().getDay() + 6) % 7; // Mon=0 .. Sun=6
        const startIdx = Math.max(0, todayDayIdx - data7d.length + 1);
        for (let i = 0; i < data7d.length; i++) {
          const slot = (startIdx + i) % 7;
          raw[slot] = Number(data7d[i]) || 0;
        }
      } else {
        raw = parseJson7d(data7d);
      }
    } else if (typeof data7d === "string") {
      raw = parseJson7d(data7d);
    }
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    return {
      labels: days,
      values: raw,
      subtitle: "Live 7-Day Pulse",
      isAllYearly: false,
    };
  }

  if (range === "30d") {
    let raw = Array(30).fill(0);
    if (Array.isArray(data30d)) {
      if (data30d.length === 30 && data30d.every((x) => typeof x === "number")) {
        raw = [...data30d];
      } else if (data30d.length > 0 && data30d.length < 30 && data30d.every((x) => typeof x === "number")) {
        for (let i = 0; i < data30d.length; i++) {
          raw[30 - data30d.length + i] = Number(data30d[i]) || 0;
        }
      } else {
        raw = parseJson30d(data30d);
      }
    } else if (typeof data30d === "string") {
      raw = parseJson30d(data30d);
    }
    const labels = Array.from({ length: 30 }, (_, i) => `D${i + 1}`);
    return {
      labels,
      values: raw,
      subtitle: "Last 30 Days Trend",
      isAllYearly: false,
    };
  }

  if (range === "12m") {
    let raw = Array(12).fill(0);
    if (Array.isArray(data12m)) {
      if (data12m.length === 12 && data12m.every((x) => typeof x === "number")) {
        raw = [...data12m];
      } else if (data12m.length > 0 && data12m.length < 12 && data12m.every((x) => typeof x === "number")) {
        const currentMonthIdx = new Date().getMonth(); // 0-11
        const startIdx = Math.max(0, currentMonthIdx - data12m.length + 1);
        for (let i = 0; i < data12m.length; i++) {
          const slot = (startIdx + i) % 12;
          raw[slot] = Number(data12m[i]) || 0;
        }
      } else {
        raw = parseJson12m(data12m);
      }
    } else if (typeof data12m === "string") {
      raw = parseJson12m(data12m);
    }
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return {
      labels: months,
      values: raw,
      subtitle: "Trailing 12 Months",
      isAllYearly: false,
    };
  }

  // ALL = Yearly
  const currentYear = new Date().getFullYear();
  let years: string[] = [];
  if (lifetime && Object.keys(lifetime).length > 0) {
    years = Object.keys(lifetime).sort();
  } else {
    years = [String(currentYear - 2), String(currentYear - 1), String(currentYear)];
  }

  const values = years.map((y) => {
    if (lifetime && typeof lifetime[y] === "number") {
      return lifetime[y];
    }
    return 0;
  });

  if (values.every((v) => v === 0) && fallbackTotal > 0) {
    const curY = String(currentYear);
    if (years.includes(curY)) {
      values[years.indexOf(curY)] = fallbackTotal;
    } else {
      years.push(curY);
      values.push(fallbackTotal);
    }
  }

  return {
    labels: years,
    values,
    subtitle: "Yearly Multi-Year Growth",
    isAllYearly: true,
  };
}

export function generateSplinePath(
  points: Array<{ x: number; y: number }>,
  baselineY = 85
): { pathD: string; fillD: string } {
  if (points.length === 0) return { pathD: "", fillD: "" };
  if (points.length === 1) {
    return {
      pathD: `M ${points[0].x} ${points[0].y}`,
      fillD: `M ${points[0].x} ${points[0].y} L ${points[0].x} ${baselineY} Z`,
    };
  }
  let pathD = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const mx = (prev.x + curr.x) / 2;
    pathD += ` C ${mx} ${prev.y}, ${mx} ${curr.y}, ${curr.x} ${curr.y}`;
  }
  const lastX = points[points.length - 1].x;
  const firstX = points[0].x;
  const fillD = `${pathD} L ${lastX} ${baselineY} L ${firstX} ${baselineY} Z`;
  return { pathD, fillD };
}

// ── Country to Currency Resolver ─────────────────────────────────────────────

export function getCurrencyForCountry(country?: string | null): string {
  if (!country) return "USD";
  const c = country.trim().toUpperCase();
  const match = TOP_25_COUNTRIES.find(
    (item) => item.code.toUpperCase() === c || item.name.toUpperCase() === c
  );
  if (match) return match.currency;
  if (c === "IN" || c === "IND" || c === "INDIA") return "INR";
  if (c === "US" || c === "USA" || c === "UNITED STATES" || c === "AMERICA") return "USD";
  if (c === "GB" || c === "UK" || c === "GBR" || c === "UNITED KINGDOM" || c === "ENGLAND") return "GBP";
  if (c === "EU" || c === "EUROPE" || c === "DE" || c === "GERMANY" || c === "FR" || c === "FRANCE" || c === "IT" || c === "ITALY" || c === "ES" || c === "SPAIN" || c === "NL" || c === "NETHERLANDS") return "EUR";
  if (c === "JP" || c === "JPN" || c === "JAPAN") return "JPY";
  if (c === "AU" || c === "AUS" || c === "AUSTRALIA") return "AUD";
  if (c === "CA" || c === "CAN" || c === "CANADA") return "CAD";
  if (c === "AE" || c === "ARE" || c === "UAE" || c === "UNITED ARAB EMIRATES" || c === "DUBAI") return "AED";
  if (c === "SG" || c === "SGP" || c === "SINGAPORE") return "SGD";
  if (c === "BR" || c === "BRA" || c === "BRAZIL") return "BRL";
  if (c === "CH" || c === "CHE" || c === "SWITZERLAND") return "CHF";
  if (c === "CN" || c === "CHN" || c === "CHINA") return "CNY";
  if (c === "SA" || c === "SAU" || c === "SAUDI ARABIA") return "SAR";
  if (c === "KR" || c === "KOR" || c === "SOUTH KOREA" || c === "KOREA") return "KRW";
  if (c === "MX" || c === "MEX" || c === "MEXICO") return "MXN";
  if (c === "ZA" || c === "ZAF" || c === "SOUTH AFRICA") return "ZAR";
  if (c === "NZ" || c === "NZL" || c === "NEW ZEALAND") return "NZD";
  if (c === "SE" || c === "SWE" || c === "SWEDEN") return "SEK";
  if (c === "NO" || c === "NOR" || c === "NORWAY") return "NOK";
  if (c === "DK" || c === "DNK" || c === "DENMARK") return "DKK";
  if (c === "HK" || c === "HKG" || c === "HONG KONG") return "HKD";
  if (c === "TH" || c === "THA" || c === "THAILAND") return "THB";
  if (c === "MY" || c === "MYS" || c === "MALAYSIA") return "MYR";
  if (c === "ID" || c === "IDN" || c === "INDONESIA") return "IDR";
  if (c === "VN" || c === "VNM" || c === "VIETNAM") return "VND";
  return "USD";
}

export function getResolvedGlobalCurrency(): { code: string; symbol: string } {
  let code = "USD";
  if (typeof window !== "undefined" && (window as any).__finCurrency) {
    code = (window as any).__finCurrency;
  }
  return { code, symbol: getCurrencySymbol(code) };
}

// ── Currency Helpers ──────────────────────────────────────────────────────────

export function getCurrencySymbol(code?: string | null): string {
  let raw = code?.trim();
  if (!raw && typeof window !== "undefined" && (window as any).__finCurrency) {
    raw = (window as any).__finCurrency;
  }
  if (!raw) raw = "USD";

  const trimmed = raw.toUpperCase();
  const match = TOP_25_CURRENCIES.find((c) => c.code === trimmed);
  if (match) return match.symbol;
  if (trimmed === "INR") return "₹";
  if (trimmed === "USD") return "$";
  if (trimmed === "EUR") return "€";
  if (trimmed === "GBP") return "£";
  if (trimmed === "JPY" || trimmed === "CNY") return "¥";
  if (trimmed === "CAD" || trimmed === "AUD" || trimmed === "NZD" || trimmed === "SGD") return "$";
  if (trimmed === "AED") return "د.إ";
  return trimmed.length <= 3 ? trimmed + " " : "$";
}

// ── Helper: Safe JSON array and metric parsers ─────────────────────────────

export function extractMetricValue(item: any): number {
  if (typeof item === "number") return isNaN(item) ? 0 : item;
  if (typeof item === "string" && !isNaN(Number(item))) return Number(item);
  if (!item || typeof item !== "object") return 0;
  if (typeof item.revenue === "number") return item.revenue;
  if (typeof item.rev === "number") return item.rev;
  if (typeof item.amount === "number") return item.amount;
  if (typeof item.income === "number") return item.income;
  if (typeof item.profit === "number") return item.profit;
  if (typeof item.prf === "number") return item.prf;
  if (typeof item.tax === "number") return item.tax;
  if (typeof item.liability === "number") return item.liability;
  if (typeof item.value === "number") return item.value;
  if (typeof item.count === "number") return item.count;
  if (typeof item.invoices === "number") return item.invoices;
  if (typeof item.sessions === "number") return item.sessions;
  if (typeof item.runs === "number") return item.runs;
  if (typeof item.visits === "number") return item.visits;
  if (typeof item.views === "number") return item.views;
  if (typeof item.messages === "number") return item.messages;
  if (typeof item.tokens === "number") return item.tokens;
  if (typeof item.cost === "number") return item.cost;
  if (typeof item.tool_calls === "number") return item.tool_calls;
  if (typeof item.toolCalls === "number") return item.toolCalls;
  if (typeof item.subscribers === "number") return item.subscribers;
  if (typeof item.contacts === "number") return item.contacts;
  if (typeof item.cogs === "number") return item.cogs;
  if (typeof item.expenses === "number") return item.expenses;
  for (const k of ["revenue", "rev", "amount", "income", "profit", "prf", "cogs", "expenses", "tax", "liability", "value", "count", "invoices"]) {
    if (typeof item[k] === "string" && !isNaN(Number(item[k]))) {
      return Number(item[k]);
    }
  }
  return 0;
}

export function parseJson7d(jsonStrOrArr?: any): number[] {
  if (!jsonStrOrArr) return [0, 0, 0, 0, 0, 0, 0];
  let parsed = jsonStrOrArr;
  if (typeof jsonStrOrArr === "string") {
    try {
      parsed = JSON.parse(jsonStrOrArr);
    } catch {
      return [0, 0, 0, 0, 0, 0, 0];
    }
  }

  const result = [0, 0, 0, 0, 0, 0, 0];

  // Case 1: Array of raw numbers exactly length 7
  if (Array.isArray(parsed) && parsed.length === 7 && parsed.every((x) => typeof x === "number")) {
    return parsed as number[];
  }

  // Case 2: Array of objects (e.g. [{"date": "2026-07-26", "revenue": 8289.0}, ...])
  if (Array.isArray(parsed)) {
    for (let i = 0; i < parsed.length; i++) {
      const item = parsed[i];
      const val = extractMetricValue(item);
      if (item && typeof item === "object" && typeof item.date === "string") {
        const dStr = item.date.trim();
        const dateMatch = dStr.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
        if (dateMatch) {
          const y = parseInt(dateMatch[1], 10);
          const m = parseInt(dateMatch[2], 10);
          const d = parseInt(dateMatch[3], 10);
          const dt = new Date(Date.UTC(y, m - 1, d));
          // In UTC Date: 0=Sun, 1=Mon, ..., 6=Sat
          // Target slots: 0=Mon, 1=Tue, 2=Wed, 3=Thu, 4=Fri, 5=Sat, 6=Sun
          const dayIdx = (dt.getUTCDay() + 6) % 7;
          result[dayIdx] += val;
          continue;
        }
        const dayNames = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
        const matchIdx = dayNames.findIndex((dn) => dStr.toLowerCase().startsWith(dn));
        if (matchIdx !== -1) {
          result[matchIdx] += val;
          continue;
        }
      }
      if (i < 7) {
        result[i] += val;
      }
    }
    return result;
  }

  // Case 3: Object/dictionary with keys
  if (parsed && typeof parsed === "object") {
    for (const [key, val] of Object.entries(parsed)) {
      const numVal = typeof val === "number" ? val : Number(val) || 0;
      const dateMatch = key.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
      if (dateMatch) {
        const y = parseInt(dateMatch[1], 10);
        const m = parseInt(dateMatch[2], 10);
        const d = parseInt(dateMatch[3], 10);
        const dt = new Date(Date.UTC(y, m - 1, d));
        const dayIdx = (dt.getUTCDay() + 6) % 7;
        result[dayIdx] += numVal;
      } else {
        const dayNames = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
        const matchIdx = dayNames.findIndex((dn) => key.toLowerCase().startsWith(dn));
        if (matchIdx !== -1) {
          result[matchIdx] += numVal;
        }
      }
    }
  }

  return result;
}

export function parseJson30d(jsonStrOrArr?: any): number[] {
  if (!jsonStrOrArr) return Array(30).fill(0);
  let parsed = jsonStrOrArr;
  if (typeof jsonStrOrArr === "string") {
    try {
      parsed = JSON.parse(jsonStrOrArr);
    } catch {
      return Array(30).fill(0);
    }
  }

  const result = Array(30).fill(0);

  // Case 1: Array of raw numbers exactly length 30
  if (Array.isArray(parsed) && parsed.length === 30 && parsed.every((x) => typeof x === "number")) {
    return parsed as number[];
  }

  // Case 2: Array of objects (e.g. [{"date": "2026-07-26", "revenue": 8289.0}, ...])
  if (Array.isArray(parsed)) {
    for (let i = 0; i < parsed.length; i++) {
      const item = parsed[i];
      const val = extractMetricValue(item);
      if (item && typeof item === "object" && typeof item.date === "string") {
        const dStr = item.date.trim();
        const dMatch = dStr.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
        if (dMatch) {
          const dayNum = parseInt(dMatch[3], 10);
          if (dayNum >= 1 && dayNum <= 30) {
            result[dayNum - 1] += val;
            continue;
          } else if (dayNum === 31) {
            result[29] += val;
            continue;
          }
        }
        const dNumMatch = dStr.match(/^D?(\d{1,2})$/i);
        if (dNumMatch) {
          const idx = parseInt(dNumMatch[1], 10) - 1;
          if (idx >= 0 && idx < 30) {
            result[idx] += val;
            continue;
          }
        }
      }
      if (i < 30) {
        result[i] += val;
      }
    }
    return result;
  }

  // Case 3: Object/dictionary with keys
  if (parsed && typeof parsed === "object") {
    for (const [key, val] of Object.entries(parsed)) {
      const numVal = typeof val === "number" ? val : Number(val) || 0;
      const dMatch = key.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
      if (dMatch) {
        const dayNum = parseInt(dMatch[3], 10);
        if (dayNum >= 1 && dayNum <= 30) {
          result[dayNum - 1] += numVal;
        } else if (dayNum === 31) {
          result[29] += numVal;
        }
      } else {
        const dNumMatch = key.match(/^D?(\d{1,2})$/i);
        if (dNumMatch) {
          const idx = parseInt(dNumMatch[1], 10) - 1;
          if (idx >= 0 && idx < 30) {
            result[idx] += numVal;
          }
        }
      }
    }
  }

  return result;
}

export function parseJson12m(jsonStrOrArr?: any): number[] {
  if (!jsonStrOrArr) return Array(12).fill(0);
  let parsed = jsonStrOrArr;
  if (typeof jsonStrOrArr === "string") {
    try {
      parsed = JSON.parse(jsonStrOrArr);
    } catch {
      return Array(12).fill(0);
    }
  }

  const result = Array(12).fill(0);

  // Case 1: Array of raw numbers exactly length 12
  if (Array.isArray(parsed) && parsed.length === 12 && parsed.every((x) => typeof x === "number")) {
    return parsed as number[];
  }

  const monthNames = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

  // Case 2: Array of objects (e.g. [{"date": "2026-07", "revenue": 9158.814}, ...])
  if (Array.isArray(parsed)) {
    for (let i = 0; i < parsed.length; i++) {
      const item = parsed[i];
      const val = extractMetricValue(item);
      if (item && typeof item === "object") {
        const dStr = String(item.date || item.month || item.label || "").trim();
        if (dStr) {
          const mMatch = dStr.match(/^\d{4}[-/](\d{1,2})/);
          if (mMatch) {
            const monthNum = parseInt(mMatch[1], 10);
            if (monthNum >= 1 && monthNum <= 12) {
              result[monthNum - 1] += val;
              continue;
            }
          }
          const matchIdx = monthNames.findIndex((mn) => dStr.toLowerCase().startsWith(mn));
          if (matchIdx !== -1) {
            result[matchIdx] += val;
            continue;
          }
        }
      }
      if (i < 12) {
        result[i] += val;
      }
    }
    return result;
  }

  // Case 3: Object/dictionary with keys like {"2026-07": 9158.814} or {"Jul": 9158.814}
  if (parsed && typeof parsed === "object") {
    for (const [key, val] of Object.entries(parsed)) {
      const numVal = typeof val === "number" ? val : Number(val) || 0;
      const mMatch = key.match(/^\d{4}[-/](\d{1,2})/);
      if (mMatch) {
        const monthNum = parseInt(mMatch[1], 10);
        if (monthNum >= 1 && monthNum <= 12) {
          result[monthNum - 1] += numVal;
        }
      } else {
        const matchIdx = monthNames.findIndex((mn) => key.toLowerCase().startsWith(mn));
        if (matchIdx !== -1) {
          result[matchIdx] += numVal;
        }
      }
    }
  }

  return result;
}

export function parseInvoices7d(jsonStrOrArr?: any): number[] {
  if (!jsonStrOrArr) return [0, 0, 0, 0, 0, 0, 0];
  let parsed = jsonStrOrArr;
  if (typeof jsonStrOrArr === "string") {
    try {
      parsed = JSON.parse(jsonStrOrArr);
    } catch {
      return [0, 0, 0, 0, 0, 0, 0];
    }
  }

  const result = [0, 0, 0, 0, 0, 0, 0];
  if (Array.isArray(parsed)) {
    for (let i = 0; i < parsed.length; i++) {
      const item = parsed[i];
      let val = 0;
      if (typeof item?.invoices === "number") val = item.invoices;
      else if (typeof item?.cnt === "number") val = item.cnt;
      else if (typeof item?.count === "number") val = item.count;
      else if (typeof item?.orders === "number") val = item.orders;
      else if (typeof item === "number") val = item;
      else if (item && (item.revenue > 0 || item.income > 0 || item.amount > 0)) val = 1;

      if (item && typeof item === "object" && typeof item.date === "string") {
        const dStr = item.date.trim();
        const dateMatch = dStr.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
        if (dateMatch) {
          const y = parseInt(dateMatch[1], 10);
          const m = parseInt(dateMatch[2], 10);
          const d = parseInt(dateMatch[3], 10);
          const dt = new Date(Date.UTC(y, m - 1, d));
          const dayIdx = (dt.getUTCDay() + 6) % 7;
          result[dayIdx] += val;
          continue;
        }
      }
      if (i < 7) {
        result[i] += val;
      }
    }
    return result;
  }
  return result;
}

export function parseInvoices30d(jsonStrOrArr?: any): number[] {
  if (!jsonStrOrArr) return Array(30).fill(0);
  let parsed = jsonStrOrArr;
  if (typeof jsonStrOrArr === "string") {
    try {
      parsed = JSON.parse(jsonStrOrArr);
    } catch {
      return Array(30).fill(0);
    }
  }

  const result = Array(30).fill(0);
  if (Array.isArray(parsed)) {
    const now = new Date();
    for (let i = 0; i < parsed.length; i++) {
      const item = parsed[i];
      let val = 0;
      if (typeof item?.invoices === "number") val = item.invoices;
      else if (typeof item?.cnt === "number") val = item.cnt;
      else if (typeof item?.count === "number") val = item.count;
      else if (typeof item?.orders === "number") val = item.orders;
      else if (typeof item === "number") val = item;
      else if (item && (item.revenue > 0 || item.income > 0 || item.amount > 0)) val = 1;

      if (item && typeof item === "object" && typeof item.date === "string") {
        const dStr = item.date.trim();
        const dateMatch = dStr.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
        if (dateMatch) {
          const y = parseInt(dateMatch[1], 10);
          const m = parseInt(dateMatch[2], 10);
          const d = parseInt(dateMatch[3], 10);
          const itemDate = new Date(Date.UTC(y, m - 1, d));
          const diffDays = Math.floor((now.getTime() - itemDate.getTime()) / (86400 * 1000));
          if (diffDays >= 0 && diffDays < 30) {
            const slot = 29 - diffDays;
            result[slot] += val;
            continue;
          }
        }
      }
      if (i < 30) {
        result[i] += val;
      }
    }
  }
  return result;
}

export function parseInvoices12m(jsonStrOrArr?: any): number[] {
  if (!jsonStrOrArr) return Array(12).fill(0);
  let parsed = jsonStrOrArr;
  if (typeof jsonStrOrArr === "string") {
    try {
      parsed = JSON.parse(jsonStrOrArr);
    } catch {
      return Array(12).fill(0);
    }
  }

  const result = Array(12).fill(0);
  if (Array.isArray(parsed)) {
    for (let i = 0; i < parsed.length; i++) {
      const item = parsed[i];
      let val = 0;
      if (typeof item?.invoices === "number") val = item.invoices;
      else if (typeof item?.cnt === "number") val = item.cnt;
      else if (typeof item?.count === "number") val = item.count;
      else if (typeof item?.orders === "number") val = item.orders;
      else if (typeof item === "number") val = item;
      else if (item && (item.revenue > 0 || item.income > 0 || item.amount > 0)) val = 1;

      const dateStr = item?.date || item?.month;
      if (typeof dateStr === "string") {
        const mMatch = dateStr.match(/^\d{4}[-/](\d{1,2})/);
        if (mMatch) {
          const monthNum = parseInt(mMatch[1], 10);
          if (monthNum >= 1 && monthNum <= 12) {
            result[monthNum - 1] += val;
            continue;
          }
        }
      }
      if (i < 12) {
        result[i] += val;
      }
    }
  }
  return result;
}

export function parseJsonArray(jsonStrOrArr?: any): number[] {
  if (!jsonStrOrArr) return [];
  let parsed = jsonStrOrArr;
  if (typeof jsonStrOrArr === "string") {
    try {
      parsed = JSON.parse(jsonStrOrArr);
    } catch {
      return [];
    }
  }
  if (Array.isArray(parsed)) {
    return parsed.map((item: any) => extractMetricValue(item));
  }
  return [];
}

// ── Global In-Memory Singleton Cache & Fetcher ────────────────────────────────

let _cachedAnalyticsState: RealAnalyticsState | null = null;
let _inFlightFetch: Promise<RealAnalyticsState> | null = null;

export function getCachedAnalyticsState(): RealAnalyticsState | null {
  return _cachedAnalyticsState;
}

export function setCachedAnalyticsState(state: RealAnalyticsState | null): void {
  _cachedAnalyticsState = state;
}

export function createDefaultAnalyticsState(
  installed: string[] = [],
  currency?: string,
  country?: string
): RealAnalyticsState {
  const globalFin = typeof window !== "undefined" ? (window as any).__finCurrency : undefined;
  const resolvedCurr = currency || globalFin || getCurrencyForCountry(country) || "USD";
  return {
    currency: resolvedCurr,
    currencySymbol: getCurrencySymbol(resolvedCurr),
    totalRevenue: 0,
    revenue7d: [0, 0, 0, 0, 0, 0, 0],
    totalOrders: 0,
    orders7d: [0, 0, 0, 0, 0, 0, 0],
    orders30d: Array(30).fill(0),
    orders12m: Array(12).fill(0),
    ordersLifetime: {},
    avgOrderValue: 0,
    totalProductViews: 0,
    totalVisits: 0,
    visits7d: [0, 0, 0, 0, 0, 0, 0],
    uniqueVisits: 0,
    totalLinkClicks: 0,
    totalIncome: 0,
    totalExpenses: 0,
    totalCogs: 0,
    grossProfit: 0,
    netProfit: 0,
    totalAccounts: 0,
    cogs7d: [0, 0, 0, 0, 0, 0, 0],
    taxRegime: "None",
    taxGstin: "",
    taxRatesCount: 0,
    taxEinvoiceEnabled: false,
    taxEwayEnabled: false,
    totalTaxCollected: 0,
    totalTaxableAmount: 0,
    totalItcClaimed: 0,
    netTaxLiability: 0,
    totalTaxInvoices: 0,
    tax6m: [],
    totalContacts: 0,
    totalDeals: 0,
    dealsWonValue: 0,
    dealsPipelineValue: 0,
    totalContentPosts: 0,
    totalContentViews: 0,
    totalSubscribers: 0,
    activeSubscribers: 0,
    subscribers7d: [0, 0, 0, 0, 0, 0, 0],
    subscriberOpens: 0,
    subscriberClicks: 0,
    subscriberBounces: 0,
    subscriberSent: 0,
    totalAgentRuns: 0,
    totalAgentSessions: 0,
    totalAgentTokens: 0,
    totalAgentCost: 0,
    agentToolCalls7d: [0, 0, 0, 0, 0, 0, 0],
    agentRuns7d: [0, 0, 0, 0, 0, 0, 0],
    totalCommunityMembers: 0,
    totalCommunityPosts: 0,
    totalSocialAccounts: 0,
    totalSocialPosts: 0,
    totalLinks: 0,
    activeLinks: 0,
    linkClicks7d: [0, 0, 0, 0, 0, 0, 0],
    installedApps: installed,
    loaded: false,
  };
}

export const safeInvoke = async <T>(
  cmd: string,
  args?: Record<string, any>,
  fallback: T = null as any,
  timeoutMs = 3500
): Promise<T> => {
  if (typeof window === "undefined") {
    return fallback;
  }
  try {
    const invokePromise = invoke<T>(cmd, args).catch(() => fallback);
    const timerPromise = new Promise<T>((resolve) => setTimeout(() => resolve(fallback), timeoutMs));
    return await Promise.race([invokePromise, timerPromise]);
  } catch {
    return fallback;
  }
};

export async function fetchGlobalAnalytics(
  installed: string[] = [],
  forceRefresh = false
): Promise<RealAnalyticsState> {
  const cached = getCachedAnalyticsState();
  if (!forceRefresh && cached && cached.loaded) {
    return cached;
  }
  if (_inFlightFetch && !forceRefresh) {
    return _inFlightFetch;
  }

  _inFlightFetch = (async () => {
    try {
      // Stage 1: Ultra-fast core profile and workspace settings
      const [profileAnalytics, profileSettings] = await Promise.all([
        safeInvoke<any>("get_profile_analytics", undefined, null, 2500),
        safeInvoke<any>("get_settings", undefined, null, 2500),
      ]);

      // Stage 2: Direct pre-aggregated tables (CRM, Email Health, Agents, Social)
      const cachedAgent = getCachedAgentAnalytics();

      const [crmAnalytics, emailHealth, agentAnalytics, socialAccounts] = await Promise.all([
        safeInvoke<any>("get_crm_analytics", undefined, null, 2500),
        safeInvoke<any>("get_email_health", undefined, null, 2500),
        safeInvoke<any>("get_agent_analytics", undefined, cachedAgent, 3000),
        safeInvoke<any[]>("list_social_accounts", undefined, [], 2500),
      ]);

      // Stage 3: Domain tables (Shop billing, Tax config & analytics, Accounts analytics)
      const [shopBillingAnalytics, taxConfig, accountsAnalytics, taxAnalytics] = await Promise.all([
        safeInvoke<any>("shop_get_billing_analytics", undefined, null, 3500),
        safeInvoke<any>("fin_get_tax_config", undefined, null, 3000),
        safeInvoke<any>("fin_get_accounts_analytics", undefined, null, 3500),
        safeInvoke<any>("fin_get_tax_analytics", undefined, null, 3000),
      ]);

      // Read from settings table: settings.currency, settings.country, fallback to taxConfig.currency or window.__finCurrency or USD
      let rawCurrency = profileSettings?.currency?.trim();
      if (!rawCurrency && profileSettings?.country) {
        rawCurrency = getCurrencyForCountry(profileSettings.country);
      }
      if (!rawCurrency && typeof window !== "undefined" && (window as any).__finCurrency) {
        rawCurrency = (window as any).__finCurrency;
      }
      if (!rawCurrency && taxConfig?.currency) {
        rawCurrency = taxConfig.currency.trim();
      }
      if (!rawCurrency) {
        rawCurrency = cached?.currency || "USD";
      }

      if (typeof window !== "undefined" && rawCurrency) {
        (window as any).__finCurrency = rawCurrency;
      }

      const resolvedSymbol = getCurrencySymbol(rawCurrency);

      const shopRev = (shopBillingAnalytics && typeof shopBillingAnalytics.total_revenue === "number") ? shopBillingAnalytics.total_revenue : 0;
      const accRev = (accountsAnalytics && typeof accountsAnalytics.total_income === "number") ? accountsAnalytics.total_income : 0;
      const profRev = profileAnalytics?.total_revenue ? (profileAnalytics.total_revenue / 100) : 0;
      const maxRev = Math.max(shopRev, accRev, profRev, (cached?.totalRevenue ? cached.totalRevenue / 100 : 0));
      const totalRev = Math.round(maxRev * 100);

      const shopOrdersCount = (shopBillingAnalytics && typeof shopBillingAnalytics.total_invoices === "number") ? shopBillingAnalytics.total_invoices : 0;
      const taxOrdersCount = (taxAnalytics && typeof taxAnalytics.total_tax_invoices === "number") ? taxAnalytics.total_tax_invoices : 0;
      const totalOrdersCount = Math.max(shopOrdersCount, taxOrdersCount, cached?.totalOrders ?? 0);

      const totalCogs = (accountsAnalytics && typeof accountsAnalytics.total_cogs === "number")
        ? accountsAnalytics.total_cogs
        : (shopBillingAnalytics && typeof shopBillingAnalytics.total_cost === "number" ? shopBillingAnalytics.total_cost : (cached?.totalCogs ?? 0));

      const grossProfit = (accountsAnalytics && typeof accountsAnalytics.gross_profit === "number")
        ? accountsAnalytics.gross_profit
        : ((totalRev / 100) - totalCogs);

      const totalExp = (accountsAnalytics && typeof (accountsAnalytics.total_expenses ?? accountsAnalytics.total_expense) === "number")
        ? Number(accountsAnalytics.total_expenses ?? accountsAnalytics.total_expense)
        : (cached?.totalExpenses ?? 0);

      const netProf = (accountsAnalytics && typeof accountsAnalytics.net_profit === "number")
        ? accountsAnalytics.net_profit
        : (totalRev > 0 ? (totalRev / 100 - totalCogs - totalExp) : (cached?.netProfit ?? 0));

      const totalVis = profileAnalytics?.total_visits ?? cached?.totalVisits ?? 0;
      const visits7 = parseJson7d(profileAnalytics?.visits_7d);
      const visits30 = parseJson30d(profileAnalytics?.visits_30d);
      const visits12 = parseJson12m(profileAnalytics?.visits_12m);

      const linkClicks = profileAnalytics?.total_link_clicks ?? profileAnalytics?.total_clicks ?? cached?.totalLinkClicks ?? 0;
      const prodViews = profileAnalytics?.total_product_views ?? profileAnalytics?.total_views ?? cached?.totalProductViews ?? 0;

      const totalLinksCount = profileAnalytics?.total_links ?? cached?.totalLinks ?? 0;
      const activeLinksCount = profileAnalytics?.active_links ?? cached?.activeLinks ?? 0;
      const linkClicks7 = parseJson7d(profileAnalytics?.clicks_7d);
      const linkClicks30 = parseJson30d(profileAnalytics?.clicks_30d);
      const linkClicks12 = parseJson12m(profileAnalytics?.clicks_12m);

      // Direct CRM pre-aggregated metrics (from crm_analytics table)
      const contactsCnt = typeof crmAnalytics?.total_contacts === "number"
        ? crmAnalytics.total_contacts
        : (typeof crmAnalytics?.contacts_count === "number" ? crmAnalytics.contacts_count : (cached?.totalContacts ?? 0));

      const dealsCnt = typeof crmAnalytics?.total_deals === "number"
        ? crmAnalytics.total_deals
        : (typeof crmAnalytics?.deals_count === "number" ? crmAnalytics.deals_count : (cached?.totalDeals ?? 0));

      const dealsWon = typeof crmAnalytics?.won_deal_value_cents === "number"
        ? crmAnalytics.won_deal_value_cents
        : (cached?.dealsWonValue ?? 0);

      const dealsPipeline = typeof crmAnalytics?.total_deal_value_cents === "number"
        ? crmAnalytics.total_deal_value_cents
        : (cached?.dealsPipelineValue ?? 0);

      const contacts7 = parseJson7d(crmAnalytics?.contacts_7d);
      const contacts30 = parseJson30d(crmAnalytics?.contacts_30d);
      const contacts12 = parseJson12m(crmAnalytics?.contacts_12m);
      const contactsLife = parseJsonDict(crmAnalytics?.contacts_lifetime);

      const deals7 = parseJson7d(crmAnalytics?.deals_7d);
      const deals30 = parseJson30d(crmAnalytics?.deals_30d);
      const deals12 = parseJson12m(crmAnalytics?.deals_12m);
      const dealsLife = parseJsonDict(crmAnalytics?.deals_lifetime);

      if (agentAnalytics) {
        setCachedAgentAnalytics(agentAnalytics);
      }
      const effectiveAgent = agentAnalytics || cachedAgent || getCachedAgentAnalytics();

      const agentSessions = effectiveAgent?.totalSessions ?? effectiveAgent?.total_sessions ?? (cached?.totalAgentSessions ?? 0);
      const agentToolCalls = effectiveAgent?.totalToolCalls ?? effectiveAgent?.total_tool_calls ?? 0;
      const agentMessages = effectiveAgent?.totalMessages ?? effectiveAgent?.total_messages ?? 0;
      const agentRuns = (agentToolCalls + agentSessions) > 0 ? (agentToolCalls + agentSessions) : (agentMessages > 0 ? agentMessages : (cached?.totalAgentRuns ?? 0));
      const agentTokens = effectiveAgent?.totalTokens ?? effectiveAgent?.total_tokens ?? (cached?.totalAgentTokens ?? 0);
      let agentCost = typeof effectiveAgent?.totalCost === "number"
        ? effectiveAgent.totalCost
        : (typeof effectiveAgent?.total_cost === "number" ? effectiveAgent.total_cost : (cached?.totalAgentCost ?? 0.0));
      if (agentCost === 0 && agentTokens > 0) {
        agentCost = (agentTokens / 1_000_000) * 1.5;
      }

      const agentToolCalls7d = parseJson7d(effectiveAgent?.toolCalls7d ?? effectiveAgent?.tool_calls_7d);
      const agentSessions7d = parseJson7d(effectiveAgent?.sessions7d ?? effectiveAgent?.sessions_7d);
      const agentRuns7d = agentToolCalls7d.map((tc: number, idx: number) => tc + (agentSessions7d[idx] || 0));

      const agentToolCalls30d = parseJson30d(effectiveAgent?.toolCalls30d ?? effectiveAgent?.tool_calls_30d);
      const agentSessions30d = parseJson30d(effectiveAgent?.sessions30d ?? effectiveAgent?.sessions_30d);
      const agentRuns30d = agentToolCalls30d.map((tc: number, idx: number) => tc + (agentSessions30d[idx] || 0));

      const agentToolCalls12m = parseJson12m(effectiveAgent?.toolCalls12m ?? effectiveAgent?.tool_calls_12m);
      const agentSessions12m = parseJson12m(effectiveAgent?.sessions12m ?? effectiveAgent?.sessions_12m);
      const agentRuns12m = agentToolCalls12m.map((tc: number, idx: number) => tc + (agentSessions12m[idx] || 0));

      const agentToolCallsLifetime = parseJsonDict(effectiveAgent?.toolCallsLifetime ?? effectiveAgent?.tool_calls_lifetime);
      const agentSessionsLifetime = parseJsonDict(effectiveAgent?.sessionsLifetime ?? effectiveAgent?.sessions_lifetime);
      const agentRunsLifetime: Record<string, number> = {};
      const allYears = Array.from(new Set([...Object.keys(agentToolCallsLifetime), ...Object.keys(agentSessionsLifetime)]));
      for (const y of allYears) {
        agentRunsLifetime[y] = (agentToolCallsLifetime[y] || 0) + (agentSessionsLifetime[y] || 0);
      }

      // Direct Email Health pre-aggregated metrics (from email_health table)
      const subs7d = parseJson7d(emailHealth?.subscriber_7d);
      const subs30d = parseJson30d(emailHealth?.subscriber_30d);
      const subs12m = parseJson12m(emailHealth?.subscriber_12m);

      const totalSubs = emailHealth?.total_subscribers ?? cached?.totalSubscribers ?? 0;
      const activeSubs = typeof emailHealth?.total_subscribers === "number"
        ? Math.max(0, (emailHealth.total_subscribers || 0) - (emailHealth.total_blocked || 0) - (emailHealth.total_unsubscribed || 0))
        : (cached?.activeSubscribers ?? totalSubs);
      const subOpens = emailHealth?.total_opens ?? cached?.subscriberOpens ?? 0;
      const subClicks = emailHealth?.total_clicks ?? cached?.subscriberClicks ?? 0;
      const subBounces = emailHealth?.total_bounces ?? cached?.subscriberBounces ?? 0;
      const subSent = emailHealth?.total_sent ?? cached?.subscriberSent ?? 0;

      const avgOrder = totalOrdersCount > 0 ? (totalRev / 100) / totalOrdersCount : (cached?.avgOrderValue ?? 0);
      const parsedShop7d = parseJson7d(shopBillingAnalytics?.revenue_7d);
      const parsedShop30d = parseJson30d(shopBillingAnalytics?.revenue_30d);
      const parsedShop12m = parseJson12m(shopBillingAnalytics?.revenue_12m);
      const parsedShopLife = parseJsonDict(shopBillingAnalytics?.revenue_lifetime);

      const parsedAccInc7d = parseJson7d(accountsAnalytics?.income_7d);
      const parsedAccInc30d = parseJson30d(accountsAnalytics?.income_30d);
      const parsedAccInc12m = parseJson12m(accountsAnalytics?.income_12m);
      const parsedAccIncLife = parseJsonDict(accountsAnalytics?.income_lifetime);

      const sumShop7d = parsedShop7d.reduce((a, b) => a + b, 0);
      const sumAcc7d = parsedAccInc7d.reduce((a, b) => a + b, 0);
      const finalRevenue7d = sumShop7d >= sumAcc7d && sumShop7d > 0 ? parsedShop7d : (sumAcc7d > 0 ? parsedAccInc7d : parsedShop7d);

      const sumShop30d = parsedShop30d.reduce((a, b) => a + b, 0);
      const sumAcc30d = parsedAccInc30d.reduce((a, b) => a + b, 0);
      const revenue30d = sumShop30d >= sumAcc30d && sumShop30d > 0 ? parsedShop30d : (sumAcc30d > 0 ? parsedAccInc30d : parsedShop30d);

      const sumShop12m = parsedShop12m.reduce((a, b) => a + b, 0);
      const sumAcc12m = parsedAccInc12m.reduce((a, b) => a + b, 0);
      const revenue12m = sumShop12m >= sumAcc12m && sumShop12m > 0 ? parsedShop12m : (sumAcc12m > 0 ? parsedAccInc12m : parsedShop12m);

      const sumShopLife = Object.values(parsedShopLife).reduce((a, b) => a + (Number(b) || 0), 0);
      const sumAccLife = Object.values(parsedAccIncLife).reduce((a, b) => a + (Number(b) || 0), 0);
      const revenueLifetime = sumShopLife >= sumAccLife && sumShopLife > 0 ? parsedShopLife : (sumAccLife > 0 ? parsedAccIncLife : parsedShopLife);

      // Direct Social Media pre-aggregated metrics
      const accountsList = Array.isArray(socialAccounts) ? socialAccounts : [];
      const socialAccsCount = accountsList.length > 0 ? accountsList.length : (cached?.totalSocialAccounts ?? 0);
      const socialPostsCount = accountsList.length > 0
        ? accountsList.reduce((sum: number, a: any) => sum + (Number(a.postCount) || Number(a.post_count) || 0), 0)
        : (cached?.totalSocialPosts ?? 0);

      // Tax metrics
      const taxColl = typeof taxAnalytics?.total_tax_collected === "number"
        ? taxAnalytics.total_tax_collected
        : (cached?.totalTaxCollected ?? 0);
      const taxLiab = typeof taxAnalytics?.net_tax_liability === "number"
        ? taxAnalytics.net_tax_liability
        : (cached?.netTaxLiability ?? 0);
      const itcVal = typeof taxAnalytics?.total_itc_claimed === "number"
        ? taxAnalytics.total_itc_claimed
        : (cached?.totalItcClaimed ?? 0);
      const taxInvCount = typeof taxAnalytics?.total_tax_invoices === "number"
        ? taxAnalytics.total_tax_invoices
        : (cached?.totalTaxInvoices ?? 0);

      let rawTax12mObjects: any[] = [];
      if (taxAnalytics?.tax_12m) {
        try {
          rawTax12mObjects = JSON.parse(taxAnalytics.tax_12m);
        } catch {
          rawTax12mObjects = [];
        }
      }
      const tax6mSlice = rawTax12mObjects.length > 0 ? rawTax12mObjects.slice(-6) : (cached?.tax6m ?? []);
      const parsedTax12mNumbers = parseJson12m(taxAnalytics?.tax_12m);
      const parsedLiability12mNumbers = parseJson12m(taxAnalytics?.liability_12m);

      // Robust orders resolution with fallback chain
      const pShop7d = parseInvoices7d(shopBillingAnalytics?.revenue_7d ?? shopBillingAnalytics?.cost_7d);
      const pTax7d = parseInvoices7d(taxAnalytics?.tax_7d);
      const pAcc7d = parseInvoices7d(accountsAnalytics?.income_7d);
      const sumShop7dOrders = pShop7d.reduce((a, b) => a + b, 0);
      const sumTax7dOrders = pTax7d.reduce((a, b) => a + b, 0);
      const orders7d = sumShop7dOrders >= sumTax7dOrders && sumShop7dOrders > 0
        ? pShop7d
        : (sumTax7dOrders > 0 ? pTax7d : (sumShop7dOrders > 0 ? pShop7d : pAcc7d));

      const pShop30d = parseInvoices30d(shopBillingAnalytics?.revenue_30d ?? shopBillingAnalytics?.cost_30d);
      const pTax30d = parseInvoices30d(taxAnalytics?.tax_30d);
      const pAcc30d = parseInvoices30d(accountsAnalytics?.income_30d);
      const orders30d = pShop30d.some((v) => v > 0) ? pShop30d : (pTax30d.some((v) => v > 0) ? pTax30d : pAcc30d);

      const pShop12m = parseInvoices12m(shopBillingAnalytics?.revenue_12m ?? shopBillingAnalytics?.cost_12m);
      const pTax12m = parseInvoices12m(taxAnalytics?.tax_12m);
      const pAcc12m = parseInvoices12m(accountsAnalytics?.income_12m);
      const orders12m = pShop12m.some((v) => v > 0) ? pShop12m : (pTax12m.some((v) => v > 0) ? pTax12m : pAcc12m);

      const ordersLifetime = parseJsonDict(shopBillingAnalytics?.invoices_lifetime);
      if (Object.keys(ordersLifetime).length === 0 && totalOrdersCount > 0) {
        ordersLifetime[String(new Date().getFullYear())] = totalOrdersCount;
      }

      // Robust COGS resolution
      const parsedAccCogs7d = parseJson7d(accountsAnalytics?.cogs_7d);
      const parsedShopCost7d = parseJson7d(shopBillingAnalytics?.cost_7d);
      const finalCogs7d = parsedAccCogs7d.some((v) => v > 0) ? parsedAccCogs7d : parsedShopCost7d;

      const parsedAccCogs30d = parseJson30d(accountsAnalytics?.cogs_30d);
      const parsedShopCost30d = parseJson30d(shopBillingAnalytics?.cost_30d);
      const finalCogs30d = parsedAccCogs30d.some((v) => v > 0) ? parsedAccCogs30d : parsedShopCost30d;

      const parsedAccCogs12m = parseJson12m(accountsAnalytics?.cogs_12m);
      const parsedShopCost12m = parseJson12m(shopBillingAnalytics?.cost_12m);
      const finalCogs12m = parsedAccCogs12m.some((v) => v > 0) ? parsedAccCogs12m : parsedShopCost12m;

      const parsedAccCogsLife = parseJsonDict(accountsAnalytics?.cogs_lifetime);
      const parsedShopCostLife = parseJsonDict(shopBillingAnalytics?.cost_lifetime);
      const finalCogsLife = Object.values(parsedAccCogsLife).some((v) => v > 0) ? parsedAccCogsLife : parsedShopCostLife;

      // Robust Income resolution
      const finalIncome7d = parsedAccInc7d.some((v) => v > 0) ? parsedAccInc7d : parsedShop7d;
      const finalIncome30d = parsedAccInc30d.some((v) => v > 0) ? parsedAccInc30d : parsedShop30d;
      const finalIncome12m = parsedAccInc12m.some((v) => v > 0) ? parsedAccInc12m : parsedShop12m;
      const finalIncomeLife = Object.values(parsedAccIncLife).some((v) => v > 0) ? parsedAccIncLife : parsedShopLife;

      // Expenses
      const exp7d = parseJson7d(accountsAnalytics?.expense_7d);
      const exp30d = parseJson30d(accountsAnalytics?.expense_30d);
      const exp12m = parseJson12m(accountsAnalytics?.expense_12m);
      const expLife = parseJsonDict(accountsAnalytics?.expense_lifetime);

      // Profit resolution
      let prof7d = parseJson7d(accountsAnalytics?.profit_7d);
      if (prof7d.every((v) => v === 0) && finalIncome7d.some((v) => v > 0)) {
        prof7d = finalIncome7d.map((inc, i) => inc - (finalCogs7d[i] || 0) - (exp7d[i] || 0));
      }

      let prof30d = parseJson30d(accountsAnalytics?.profit_30d);
      if (prof30d.every((v) => v === 0) && finalIncome30d.some((v) => v > 0)) {
        prof30d = finalIncome30d.map((inc, i) => inc - (finalCogs30d[i] || 0) - (exp30d[i] || 0));
      }

      let prof12m = parseJson12m(accountsAnalytics?.profit_12m);
      if (prof12m.every((v) => v === 0) && finalIncome12m.some((v) => v > 0)) {
        prof12m = finalIncome12m.map((inc, i) => inc - (finalCogs12m[i] || 0) - (exp12m[i] || 0));
      }

      const profLife = parseJsonDict(accountsAnalytics?.profit_lifetime);
      if (Object.keys(profLife).length === 0 && Object.keys(finalIncomeLife).length > 0) {
        for (const y of Object.keys(finalIncomeLife)) {
          profLife[y] = (finalIncomeLife[y] || 0) - (finalCogsLife[y] || 0) - (expLife[y] || 0);
        }
      }

      const state: RealAnalyticsState = {
        currency: rawCurrency,
        currencySymbol: resolvedSymbol,
        totalRevenue: totalRev,
        revenue7d: finalRevenue7d,
        revenue30d,
        revenue12m,
        revenueLifetime,
        totalOrders: totalOrdersCount,
        orders7d,
        orders30d,
        orders12m,
        ordersLifetime,
        avgOrderValue: avgOrder,
        totalVisits: totalVis,
        visits7d: visits7,
        visits30d: visits30,
        visits12m: visits12,
        uniqueVisits: profileAnalytics?.unique_visits ?? cached?.uniqueVisits ?? 0,
        totalLinkClicks: linkClicks,
        totalProductViews: prodViews,
        totalIncome: accRev > 0 ? accRev : (Object.values(finalIncomeLife).reduce((a, b) => a + (Number(b) || 0), 0) || (totalRev / 100)),
        totalExpenses: totalExp,
        totalCogs,
        grossProfit,
        netProfit: netProf,
        totalAccounts: typeof (accountsAnalytics?.active_accounts_count ?? accountsAnalytics?.accounts_count) === "number"
          ? Number(accountsAnalytics.active_accounts_count ?? accountsAnalytics.accounts_count)
          : (cached?.totalAccounts ?? 0),
        cogs7d: finalCogs7d,
        cogs30d: finalCogs30d,
        cogs12m: finalCogs12m,
        cogsLifetime: finalCogsLife,
        income7d: finalIncome7d,
        income30d: finalIncome30d,
        income12m: finalIncome12m,
        incomeLifetime: finalIncomeLife,
        expense7d: exp7d,
        expense30d: exp30d,
        expense12m: exp12m,
        expenseLifetime: expLife,
        profit7d: prof7d,
        profit30d: prof30d,
        profit12m: prof12m,
        profitLifetime: profLife,
        pnl30d: parseJson30d(accountsAnalytics?.pnl_30d),
        pnl12m: parseJson12m(accountsAnalytics?.pnl_12m),
        pnlLifetime: parseJsonDict(accountsAnalytics?.pnl_lifetime),
        taxRegime: taxConfig?.regime ?? cached?.taxRegime ?? "None",
        taxGstin: taxConfig?.gstin ?? cached?.taxGstin ?? "",
        taxRatesCount: 0,
        taxEinvoiceEnabled: Boolean(taxConfig?.einvoice_enabled ?? cached?.taxEinvoiceEnabled),
        taxEwayEnabled: Boolean(taxConfig?.eway_enabled ?? cached?.taxEwayEnabled),
        totalTaxCollected: taxColl,
        totalTaxableAmount: typeof taxAnalytics?.total_taxable_amount === "number" ? taxAnalytics.total_taxable_amount : (cached?.totalTaxableAmount ?? 0),
        totalItcClaimed: itcVal,
        netTaxLiability: taxLiab,
        totalTaxInvoices: taxInvCount,
        tax6m: tax6mSlice,
        tax7d: parseJson7d(taxAnalytics?.tax_7d),
        tax30d: parseJson30d(taxAnalytics?.tax_30d),
        tax12m: parsedTax12mNumbers,
        taxLifetime: parseJsonDict(taxAnalytics?.tax_lifetime),
        liability7d: parseJson7d(taxAnalytics?.liability_7d),
        liability30d: parseJson30d(taxAnalytics?.liability_30d),
        liability12m: parsedLiability12mNumbers,
        liabilityLifetime: parseJsonDict(taxAnalytics?.liability_lifetime),
        totalContacts: contactsCnt,
        totalDeals: dealsCnt,
        dealsWonValue: dealsWon,
        dealsPipelineValue: dealsPipeline,
        contacts7d: contacts7,
        contacts30d: contacts30,
        contacts12m: contacts12,
        contactsLifetime: contactsLife,
        deals7d: deals7,
        deals30d: deals30,
        deals12m: deals12,
        dealsLifetime: dealsLife,
        totalContentPosts: cached?.totalContentPosts ?? 0,
        totalContentViews: cached?.totalContentViews ?? 0,
        totalSubscribers: totalSubs,
        activeSubscribers: activeSubs,
        subscribers7d: subs7d,
        subscribers30d: subs30d,
        subscribers12m: subs12m,
        subscriberOpens: subOpens,
        subscriberClicks: subClicks,
        subscriberBounces: subBounces,
        subscriberSent: subSent,
        totalAgentRuns: agentRuns,
        totalAgentSessions: agentSessions,
        totalAgentTokens: agentTokens,
        totalAgentCost: agentCost,
        agentToolCalls7d,
        agentToolCalls30d,
        agentToolCalls12m,
        agentToolCallsLifetime,
        agentRuns7d,
        agentRuns30d,
        agentRuns12m,
        agentRunsLifetime,
        totalCommunityMembers: cached?.totalCommunityMembers ?? 0,
        totalCommunityPosts: cached?.totalCommunityPosts ?? 0,
        totalSocialAccounts: socialAccsCount,
        totalSocialPosts: socialPostsCount,
        totalLinks: totalLinksCount,
        activeLinks: activeLinksCount,
        linkClicks7d: linkClicks7,
        linkClicks30d: linkClicks30,
        linkClicks12m: linkClicks12,
        installedApps: installed.length > 0 ? installed : (cached?.installedApps ?? []),
        loaded: true,
      };

      setCachedAnalyticsState(state);
      return state;
    } finally {
      _inFlightFetch = null;
    }
  })();

  return _inFlightFetch;
}

// ── Scoped CSS Styles (Global in src/global.css) ──────────────────────────────

export const INSIGHTS_CARD_STYLES = "";
