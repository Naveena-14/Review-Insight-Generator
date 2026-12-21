import clsx from "clsx";
import { Sparkles, Star } from "lucide-react";

const SENTIMENT_STYLES = {
  positive:
    "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  neutral:
    "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25",
  negative:
    "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25",
  mixed:
    "bg-indigo-500/12 text-indigo-700 dark:text-violet-300 border-indigo-500/25 dark:border-violet-400/25",
};

export function Badge({ children, variant = "default", className }) {
  const styles = {
    default: "bg-elevated text-fg-muted border-border",
    accent: "bg-accent-soft text-accent border-accent/25",
    positive: SENTIMENT_STYLES.positive,
    neutral: SENTIMENT_STYLES.neutral,
    negative: SENTIMENT_STYLES.negative,
    mixed: SENTIMENT_STYLES.mixed,
  };
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap",
        styles[variant] || styles.default,
        className
      )}
    >
      {children}
    </span>
  );
}

/**
 * Clearly distinguishes rating-derived sentiment from ML-predicted DistilBERT sentiment.
 */
export function SentimentBadge({ sentiment, source = "rating", confidence = null }) {
  if (!sentiment) {
    return (
      <Badge variant="default" className="opacity-75">
        {source === "ml" ? "ML: Not analyzed" : "—"}
      </Badge>
    );
  }
  const label = sentiment.charAt(0).toUpperCase() + sentiment.slice(1);
  return (
    <Badge variant={sentiment} title={source === "ml" ? "Predicted by local fine-tuned DistilBERT" : "Derived from customer star rating (1–2 neg, 3 neu, 4–5 pos)"}>
      {source === "ml" ? (
        <Sparkles className="h-3 w-3 shrink-0" />
      ) : (
        <Star className="h-3 w-3 shrink-0" />
      )}
      <span>
        {source === "ml" ? `ML: ${label}` : `Rating: ${label}`}
      </span>
      {source === "ml" && confidence !== null && confidence !== undefined && (
        <span className="opacity-80 tabular-nums">({Math.round(confidence * 100)}%)</span>
      )}
    </Badge>
  );
}
