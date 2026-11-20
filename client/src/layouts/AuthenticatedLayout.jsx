import { useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useDemoAuth } from "../context/useDemoAuth.js";
import { usePlanner } from "../context/usePlanner.js";
import Sidebar from "../components/Sidebar.jsx";

export default function AuthenticatedLayout() {
  const { user } = useDemoAuth();
  const { loading, error, refresh } = usePlanner();
  const [menuOpen, setMenuOpen] = useState(false);

  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="app-shell">
      <Sidebar isOpen={menuOpen} onNavigate={() => setMenuOpen(false)} />
      {menuOpen && <button className="mobile-scrim" type="button" onClick={() => setMenuOpen(false)} aria-label="Close navigation" />}
      <div className="app-main">
        <header className="mobile-topbar">
          <button className="menu-button" type="button" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen} aria-label="Toggle navigation">☰</button>
          <span className="mobile-brand"><span className="brand-mark">S</span> Smart Study Planner</span>
        </header>
        <main className="page-content">
          <aside className="demo-mode-banner" role="note">Single-user local demo. This is not production authentication; do not store sensitive information.</aside>
          {loading && <p className="api-status" role="status">Loading planner data from MySQL…</p>}
          {error && <div className="api-error" role="alert"><span>MySQL data unavailable: {error}</span><button type="button" className="quiet-button" onClick={() => refresh().catch(() => {})}>Retry</button></div>}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
