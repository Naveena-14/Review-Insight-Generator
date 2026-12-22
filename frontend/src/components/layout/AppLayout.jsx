import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { api, PUBLIC_DEMO } from "../../services/api";

export function AppLayout() {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem("rig-sidebar-collapsed") === "true";
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [systemHealth, setSystemHealth] = useState(null);

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("rig-sidebar-collapsed", String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    let active = true;
    const fetchHealth = () => {
      api
        .getHealth()
        .then((res) => {
          if (active) setSystemHealth(res);
        })
        .catch(() => {
          if (active) {
            setSystemHealth({
              database: { connected: false, error: "Backend API unreachable" },
              mlService: { modelLoaded: false, modelError: "Backend API unreachable" },
            });
          }
        });
    };
    fetchHealth();
    const timer = setInterval(fetchHealth, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  return (
    <div className="min-h-screen flex bg-bg text-fg">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex flex-1 flex-col min-w-0">
        <Header onOpenMobile={() => setMobileOpen(true)} systemHealth={systemHealth} />
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {(PUBLIC_DEMO || systemHealth?.publicDemo) && <div className="mb-4 rounded-xl border bg-elevated px-4 py-3 text-xs text-fg-muted">Public portfolio demo: aggregate ratings and aspect insights, live text prediction and draft generation. Review excerpts and shared database edits are disabled.</div>}
          <Outlet context={{ systemHealth }} />
        </main>
      </div>
    </div>
  );
}
