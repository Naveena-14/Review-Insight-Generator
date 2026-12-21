export function formatNumber(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return "—";
  return Number(n).toLocaleString("en-US");
}

export function formatPct(n, digits = 1) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return "—";
  return `${Number(n).toFixed(digits)}%`;
}

export function formatDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function formatMonth(ym) {
  if (!ym) return "";
  const [y, m] = ym.split("-");
  const d = new Date(Date.UTC(Number(y), Number(m) - 1, 1));
  if (Number.isNaN(d.getTime())) return ym;
  return d.toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
}

export function capitalize(str) {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function getSentimentColors(isDark) {
  return {
    positive: isDark ? "#34D399" : "#10B981",
    neutral: isDark ? "#FBBF24" : "#F59E0B",
    negative: isDark ? "#F87171" : "#EF4444",
    mixed: isDark ? "#A78BFA" : "#6366F1",
    accent: isDark ? "#A78BFA" : "#6366F1",
    grid: isDark ? "#27283A" : "#E2E8F0",
    axis: isDark ? "#94A3B8" : "#64748B",
    tooltipBg: isDark ? "#1F2130" : "#FFFFFF",
    tooltipBorder: isDark ? "#27283A" : "#E2E8F0",
    tooltipText: isDark ? "#F1F5F9" : "#0F172A",
  };
}

export const SENTIMENT_LABELS = {
  positive: "Positive",
  neutral: "Neutral",
  negative: "Negative",
  mixed: "Mixed",
};

export const TONE_OPTIONS = [
  { value: "professional", label: "Professional", desc: "Clear, factual, business-ready" },
  { value: "premium", label: "Premium", desc: "Refined, elevated brand voice" },
  { value: "friendly", label: "Friendly", desc: "Warm, approachable shopper tone" },
  { value: "persuasive", label: "Persuasive", desc: "Evidence-led conversion copy" },
];

export const FORMAT_OPTIONS = [
  { value: "social_caption", label: "Social Media Caption", desc: "Shareable post format" },
  { value: "product_description", label: "Product Description", desc: "Structured highlights & bullets" },
  { value: "short_ad", label: "Short Advertisement", desc: "Punchy 2–3 line ad unit" },
];
