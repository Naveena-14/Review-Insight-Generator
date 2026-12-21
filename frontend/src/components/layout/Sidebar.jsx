import { NavLink } from "react-router-dom";
import clsx from "clsx";
import {
  LayoutDashboard,
  Package,
  MessageSquareText,
  ScanSearch,
  Megaphone,
  Activity,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  X,
} from "lucide-react";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/products", label: "Products", icon: Package },
  { to: "/reviews", label: "Reviews", icon: MessageSquareText },
  { to: "/aspects", label: "Aspect Insights", icon: ScanSearch },
  { to: "/ads", label: "Ad Generator", icon: Megaphone },
  { to: "/model", label: "ML Metrics", icon: Activity },
];

export function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) {
  const renderNav = (isMobile = false) => (
    <div className="flex h-full flex-col">
      <div
        className={clsx(
          "flex h-16 items-center border-b px-4 shrink-0",
          collapsed && !isMobile ? "justify-center" : "justify-between"
        )}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-white dark:text-[#09090F] shadow-sm">
            <Sparkles className="h-4.5 w-4.5" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <p className="text-sm font-bold text-fg leading-tight truncate">Review Insight</p>
              <p className="text-[11px] text-fg-subtle leading-tight truncate">Generator</p>
            </div>
          )}
        </div>
        {isMobile && (
          <button
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-fg-subtle hover:bg-elevated hover:text-fg"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main navigation">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={isMobile ? onCloseMobile : undefined}
            title={collapsed && !isMobile ? label : undefined}
            className={({ isActive }) =>
              clsx(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-150",
                collapsed && !isMobile && "justify-center px-2",
                isActive
                  ? "bg-accent-soft text-accent"
                  : "text-fg-muted hover:bg-elevated hover:text-fg"
              )
            }
          >
            <Icon className="h-4.5 w-4.5 shrink-0" />
            {(!collapsed || isMobile) && <span className="truncate">{label}</span>}
          </NavLink>
        ))}
      </nav>

      {!isMobile && (
        <div className="border-t p-3 shrink-0">
          <button
            onClick={onToggleCollapse}
            className={clsx(
              "flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-fg-subtle hover:bg-elevated hover:text-fg transition-colors",
              collapsed && "justify-center px-2"
            )}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4" />
                <span>Collapse sidebar</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <aside
        className={clsx(
          "hidden lg:flex flex-col border-r bg-surface shrink-0 transition-[width] duration-200 sticky top-0 h-screen",
          collapsed ? "w-[72px]" : "w-[240px]"
        )}
      >
        {renderNav(false)}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="fixed inset-y-0 left-0 w-[260px] border-r bg-surface shadow-card-hover animate-fade-in">
            {renderNav(true)}
          </aside>
        </div>
      )}
    </>
  );
}
