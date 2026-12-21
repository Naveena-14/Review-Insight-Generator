import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "./Button";

export function ErrorBanner({ title = "Unable to load data", message, details, onRetry }) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-500/30 bg-rose-500/8 p-5 flex flex-col sm:flex-row sm:items-start gap-4"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <h4 className="text-sm font-semibold text-fg">{title}</h4>
        <p className="text-xs text-fg-muted leading-relaxed">{message}</p>
        {details && (
          <p className="text-[11px] font-mono text-fg-subtle bg-surface/80 rounded-lg px-2.5 py-1.5 border mt-2 break-all">
            {typeof details === "string" ? details : JSON.stringify(details)}
          </p>
        )}
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="shrink-0 self-start">
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </Button>
      )}
    </div>
  );
}
