import { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

const ToastContext = createContext(null);

let idCounter = 1;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    ({ type = "info", title, message, duration = 4200 }) => {
      const id = idCounter++;
      setToasts((prev) => [...prev.slice(-4), { id, type, title, message }]);
      if (duration > 0) {
        setTimeout(() => removeToast(id), duration);
      }
      return id;
    },
    [removeToast]
  );

  const toast = {
    success: (message, title = "Success") => addToast({ type: "success", title, message }),
    error: (message, title = "Error") => addToast({ type: "error", title, message, duration: 6000 }),
    info: (message, title = "Info") => addToast({ type: "info", title, message }),
  };

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-full max-w-sm pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((t) => {
          const Icon =
            t.type === "success" ? CheckCircle2 : t.type === "error" ? AlertCircle : Info;
          const colorCls =
            t.type === "success"
              ? "text-emerald-600 dark:text-emerald-400"
              : t.type === "error"
                ? "text-rose-600 dark:text-rose-400"
                : "text-accent";
          return (
            <div
              key={t.id}
              role="status"
              className="pointer-events-auto animate-fade-in flex items-start gap-3 rounded-xl border bg-surface p-3.5 shadow-card-hover"
            >
              <Icon className={`h-5 w-5 shrink-0 mt-0.5 ${colorCls}`} />
              <div className="min-w-0 flex-1">
                {t.title && <p className="text-sm font-semibold text-fg leading-tight">{t.title}</p>}
                <p className="text-xs text-fg-muted mt-0.5 leading-relaxed break-words">
                  {t.message}
                </p>
              </div>
              <button
                onClick={() => removeToast(t.id)}
                className="rounded-md p-1 text-fg-subtle hover:bg-elevated hover:text-fg transition-colors"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
