import { NavLink, useNavigate } from "react-router-dom";
import { useDemoAuth } from "../context/useDemoAuth.js";

const links = [
  { to: "/dashboard", label: "Dashboard", mark: "▦" },
  { to: "/subjects", label: "Subjects", mark: "▰" },
  { to: "/tasks-exams", label: "Tasks & Exams", mark: "✓" },
  { to: "/schedule", label: "Schedule", mark: "▥" },
  { to: "/progress", label: "Progress", mark: "◒" },
];

export default function Sidebar({ isOpen, onNavigate }) {
  const { user, signOut } = useDemoAuth();
  const navigate = useNavigate();

  const handleSignOut = () => {
    signOut();
    navigate("/login");
  };

  return (
    <aside className={`sidebar ${isOpen ? "sidebar-open" : ""}`}>
      <NavLink to="/dashboard" className="brand" onClick={onNavigate}>
        <span className="brand-mark">S</span>
        <span>Smart Study<br />Planner</span>
      </NavLink>
      <nav className="side-nav" aria-label="Main navigation">
        {links.map((link) => (
          <NavLink key={link.to} to={link.to} onClick={onNavigate} className={({ isActive }) => `side-link${isActive ? " active" : ""}`}>
            <span className="side-icon" aria-hidden="true">{link.mark}</span>
            <span>{link.label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="user-avatar">{(user?.name || "H").charAt(0).toUpperCase()}</div>
        <div className="sidebar-user-copy">
          <strong>{user?.name || "Student"}</strong>
          <span>Single-user demo</span>
        </div>
        <button className="signout-button" type="button" onClick={handleSignOut} aria-label="Sign out" title="Sign out">↪</button>
      </div>
    </aside>
  );
}
