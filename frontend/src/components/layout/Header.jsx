import { Menu, Moon, Sun, Database, Cpu } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import { useLocation } from "react-router-dom";

const PAGE_TITLES = {
  "/": { title: "Executive Dashboard", subtitle: "Customer review analytics derived from stored data" },
  "/products": { title: "Products", subtitle: "Explore ASIN performance, ratings, and sentiment" },
  "/reviews": { title: "Review Management", subtitle: "Search, filter, import, manage, and ML-analyze reviews" },
  "/aspects": { title: "Aspect Insights", subtitle: "Fashion aspect breakdown with negation & contrast handling" },
  "/ads": { title: "Advertisement Generator", subtitle: "Evidence-grounded marketing copy from positive feedback" },
  "/model": { title: "DistilBERT Model Metrics", subtitle: "Real evaluation metrics and dataset split report" },
};

export function Header({ onOpenMobile, systemHealth }) {
  const { isDark, toggleTheme } = useTheme();
  const location = useLocation();

  const meta =
    location.pathname.startsWith("/products/")
      ? { title: "Product Detail", subtitle: `ASIN ${location.pathname.split("/")[2]}` }
      : PAGE_TITLES[location.pathname] || PAGE_TITLES["/"];

  const dbConnected = systemHealth?.database?.connected;
  const mlReady = systemHealth?.mlService?.modelLoaded;

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b bg-surface/90 backdrop-blur-md px-4 sm:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobile}
          className="lg:hidden rounded-xl p-2 text-fg-muted hover:bg-elevated hover:text-fg transition-colors"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-semibold text-fg tracking-tight truncate leading-tight">
            {meta.title}
          </h1>
          <p className="hidden sm:block text-xs text-fg-subtle truncate leading-tight mt-0.5">
            {meta.subtitle}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <div className="hidden md:flex items-center gap-2 mr-1">
          <span
            title={
              dbConnected
                ? `MongoDB Atlas connected (${systemHealth.database.databaseName})`
                : systemHealth?.database?.error || "MongoDB Atlas disconnected"
            }
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
              dbConnected
                ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300"
            }`}
          >
            <Database className="h-3 w-3" />
            <span>{dbConnected ? "Atlas Live" : "DB Offline"}</span>
          </span>
          <span
            title={
              mlReady
                ? `DistilBERT loaded (${systemHealth.mlService.device || "cpu"})`
                : systemHealth?.mlService?.modelError || "FastAPI ML service offline"
            }
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
              mlReady
                ? "border-indigo-500/25 dark:border-violet-400/25 bg-accent-soft text-accent"
                : "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300"
            }`}
          >
            <Cpu className="h-3 w-3" />
            <span>{mlReady ? "ML Ready" : "ML Offline"}</span>
          </span>
        </div>

        <button
          onClick={toggleTheme}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border bg-elevated/60 text-fg-muted hover:text-fg hover:border-accent/40 transition-colors"
          aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          title={isDark ? "Switch to light mode" : "Switch to dark mode"}
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </header>
  );
}
