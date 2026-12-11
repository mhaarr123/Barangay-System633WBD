import { useEffect, useState } from "react";
import { Button } from "react-bootstrap";
import { NavLink, useNavigate } from "react-router-dom";
import axios from "../apiClient";
import logo from "../assets/brgy-logo.jpg";
import "./Header.css";
import { useToast } from "../components/toastContext";

function Header() {
  const navigate = useNavigate();
  const toast = useToast();
  const [profileOpen, setProfileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [user, setUser] = useState(null);
  const role = localStorage.getItem("role");
  const isStaff = role === "admin" || role === "superadmin";
  const links = isStaff
    ? [
        { to: role === "superadmin" ? "/superadmin" : "/admin-dashboard", label: "Dashboard" },
        { to: "/complaint-management", label: "Incidents" },
        { to: "/user-management", label: "Users" },
        { to: "/feedback-management", label: "Feedback" },
        { to: "/announcements", label: "Announcements" },
        ...(import.meta.env.VITE_HOSTED_BACKEND === "true" ? [] : [{ to: "/backup-restore", label: "Backup" }]),
      ]
    : [
        { to: "/home", label: "Home" },
        { to: "/incident-reporting", label: "Report incident" },
        { to: "/incident-status", label: "Check status" },
        { to: "/feedback", label: "Feedback" },
      ];

  const handleLogout = () => {
    ["token", "role", "userId", "name", "email"].forEach((key) => localStorage.removeItem(key));
    setUser(null);
    toast.success("You have been logged out.");
    navigate("/");
  };

  useEffect(() => {
    const fetchProfile = async () => {
      const token = localStorage.getItem("token");
      if (!token) return;
      try {
        const res = await axios.get("/api/auth/profile", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setUser(res.data);
      } catch (err) {
        console.error("Failed to fetch profile", err);
        setUser(null);
      }
    };
    fetchProfile();
  }, []);

  useEffect(() => {
    const onEscape = (event) => {
      if (event.key === "Escape") {
        setProfileOpen(false);
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, []);

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <header className="app-header">
        <div className="header-top">
          <div className="header-left">
            <img src={logo} alt="Barangay 633 seal" className="header-logo" />
            <div>
              <p className="header-title">Barangay 633<span className="brand-zone"> · Zone 64</span></p>
              <p className="header-subtitle">Management System</p>
            </div>
          </div>
          <div className="header-right">
            <button
              type="button"
              className="menu-toggle"
              aria-controls="primary-navigation"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <i className="bi bi-list" aria-hidden="true" /> Menu
            </button>
            <button
              type="button"
              className="account-logo"
              aria-label="Profile details"
              aria-controls="profile-panel"
              aria-expanded={profileOpen}
              onClick={() => setProfileOpen((open) => !open)}
            >
              <i className="bi bi-person-circle" aria-hidden="true" />
            </button>
            <Button className="logout-btn" variant="outline-light" onClick={handleLogout}>Log out</Button>
          </div>
        </div>
        <nav id="primary-navigation" className={`primary-navigation${menuOpen ? " is-open" : ""}`} aria-label="Primary navigation">
          {links.map(({ to, label }) => (
            <NavLink key={to} to={to} onClick={() => setMenuOpen(false)} className={({ isActive }) => `nav-link${isActive ? " is-active" : ""}`}>
              {label}
            </NavLink>
          ))}
        </nav>
        {profileOpen && (
          <section id="profile-panel" className="profile-popup" aria-label="Profile details">
            <h2>Profile details</h2>
            <p><strong>Name:</strong> {user?.name || localStorage.getItem("name") || "Unavailable"}</p>
            <p><strong>Role:</strong> {user?.position || role || "Resident"}</p>
            <p><strong>Email:</strong> {user?.email || localStorage.getItem("email") || "Unavailable"}</p>
            <Button variant="outline-primary" size="sm" onClick={() => setProfileOpen(false)}>Close</Button>
          </section>
        )}
      </header>
    </>
  );
}

export default Header;
