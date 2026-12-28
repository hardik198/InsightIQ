import { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

import {
  Activity,
  LayoutDashboard,
  ChartColumnIncreasing,
  Users,
  BrainCircuit,
  Database,
  FileText,
  Settings,
  ChartNoAxesCombined,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Search,
  Sun,
  Moon,
  X,
} from "lucide-react";

import "./Sidebar.css";

const NAV_GROUPS = [
  {
    label: "ANALYTICS",
    items: [
      {
        name: "Overview",
        path: "/",
        icon: LayoutDashboard,
        end: true,
      },
      {
        name: "Sales Analytics",
        path: "/sales",
        icon: ChartColumnIncreasing,
      },
      {
        name: "Customer Intelligence",
        path: "/customers",
        icon: Users,
      },
    ],
  },
  {
    label: "AI & MODELS",
    items: [
      {
        name: "Predictive Analytics",
        path: "/predictive",
        icon: BrainCircuit,
      },
      {
        name: "Model Evaluation",
        path: "/model-evaluation",
        icon: ChartNoAxesCombined,
      },
    ],
  },
  {
    label: "OPERATIONS",
    items: [
      {
        name: "Data Management",
        path: "/data",
        icon: Database,
      },
      {
        name: "Reports",
        path: "/reports",
        icon: FileText,
      },
    ],
  },
];

const getActiveTheme = () => {
  const attr = document.documentElement.getAttribute("data-theme");
  if (attr === "dark" || attr === "light") return attr;
  const saved = localStorage.getItem("insightiq_theme");
  if (saved === "dark") return "dark";
  if (saved === "system") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
  return "light";
};

function Sidebar({ mobileMenuOpen = false, onNavigate }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const searchInputRef = useRef(null);

  const [collapsed, setCollapsed] = useState(() => {
    return localStorage.getItem("insightiq_sidebar_collapsed") === "true";
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isDark, setIsDark] = useState(() => getActiveTheme() === "dark");

  useEffect(() => {
    localStorage.setItem("insightiq_sidebar_collapsed", String(collapsed));
  }, [collapsed]);

  /* Sync theme toggle when changed from Settings page */
  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(getActiveTheme() === "dark");
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    return () => observer.disconnect();
  }, []);

  /* Ctrl+K / Cmd+K quick search & Escape handler */
  useEffect(() => {
    const handleKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (collapsed) {
          setCollapsed(false);
          window.setTimeout(() => searchInputRef.current?.focus(), 60);
        } else {
          searchInputRef.current?.focus();
        }
      } else if (event.key === "Escape") {
        if (showLogoutModal) {
          setShowLogoutModal(false);
        } else if (searchQuery) {
          setSearchQuery("");
          searchInputRef.current?.blur();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [collapsed, searchQuery, showLogoutModal]);

  const applyThemeMode = (mode) => {
    document.documentElement.setAttribute("data-theme", mode);
    localStorage.setItem("insightiq_theme", mode);

    try {
      const savedSettings = JSON.parse(
        localStorage.getItem("insightiq_settings") || "{}"
      );
      localStorage.setItem(
        "insightiq_settings",
        JSON.stringify({ ...savedSettings, theme: mode })
      );
    } catch {
      /* ignore parse error */
    }

    setIsDark(mode === "dark");
  };

  const filteredGroups = useMemo(() => {
    if (collapsed) return NAV_GROUPS;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return NAV_GROUPS;

    return NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => item.name.toLowerCase().includes(q)),
    })).filter((group) => group.items.length > 0);
  }, [searchQuery, collapsed]);

  const initials = (user?.full_name || "Admin")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

  const confirmLogout = () => {
    setShowLogoutModal(false);
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <>
      {mobileMenuOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onNavigate}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${collapsed ? "collapsed" : ""} ${
          mobileMenuOpen ? "mobile-open" : ""
        }`}
        aria-label="Primary navigation"
      >
        {/* FLOATING EDGE COLLAPSE BUTTON */}
        <button
          type="button"
          className="sidebar-edge-toggle"
          onClick={() => setCollapsed((prev) => !prev)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>

        {/* CLEAN BRAND HEADER */}
        <div className="sidebar-brand">
          <div className="brand-logo" data-tooltip={collapsed ? "InsightIQ" : undefined}>
            <Activity size={21} strokeWidth={2.3} />
          </div>

          {!collapsed && (
            <div className="brand-text">
              <h2>InsightIQ</h2>
              <span>INTELLIGENCE PLATFORM</span>
            </div>
          )}

          {mobileMenuOpen && (
            <button
              type="button"
              className="sidebar-mobile-close"
              onClick={onNavigate}
              aria-label="Close navigation"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* SLEEK QUICK SEARCH (CTRL+K) */}
        {!collapsed && (
          <div className="sidebar-search-wrap">
            <div className="sidebar-search">
              <Search size={14} />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Quick jump..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search pages"
              />
              {searchQuery ? (
                <button
                  type="button"
                  className="sidebar-search-clear"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                >
                  <X size={13} />
                </button>
              ) : (
                <kbd className="sidebar-kbd">Ctrl K</kbd>
              )}
            </div>
          </div>
        )}

        {/* GROUPED NAVIGATION */}
        <nav className="sidebar-nav">
          {filteredGroups.length > 0 ? (
            filteredGroups.map((group) => (
              <div className="sidebar-group" key={group.label}>
                {!collapsed && <p className="sidebar-label">{group.label}</p>}

                {group.items.map((item) => {
                  const Icon = item.icon;

                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.end}
                      onClick={onNavigate}
                      data-tooltip={collapsed ? item.name : undefined}
                      aria-label={item.name}
                      className={({ isActive }) =>
                        isActive ? "menu-item active" : "menu-item"
                      }
                    >
                      <Icon size={18} strokeWidth={2} className="menu-icon" />
                      {!collapsed && (
                        <span className="menu-text">{item.name}</span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            ))
          ) : (
            <div className="sidebar-no-results">No matching pages</div>
          )}
        </nav>

        {/* BOTTOM DOCK */}
        <div className="sidebar-bottom">
          {/* UTILITY ROW: SETTINGS + SEGMENTED THEME SWITCH */}
          <div className="sidebar-utility-row">
            <NavLink
              to="/settings"
              onClick={onNavigate}
              data-tooltip={collapsed ? "Settings" : undefined}
              aria-label="Settings"
              className={({ isActive }) =>
                isActive
                  ? "menu-item settings-link active"
                  : "menu-item settings-link"
              }
            >
              <Settings size={18} strokeWidth={2} className="menu-icon" />
              {!collapsed && <span className="menu-text">Settings</span>}
            </NavLink>

            {!collapsed ? (
              <div
                className={`theme-segmented ${isDark ? "is-dark" : "is-light"}`}
                role="group"
                aria-label="Theme mode"
              >
                <span className="theme-thumb" aria-hidden="true" />
                <button
                  type="button"
                  className={`theme-seg-btn ${!isDark ? "active" : ""}`}
                  onClick={() => applyThemeMode("light")}
                  title="Light Mode"
                  aria-label="Switch to Light Mode"
                  aria-pressed={!isDark}
                >
                  <Sun size={14} strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  className={`theme-seg-btn ${isDark ? "active" : ""}`}
                  onClick={() => applyThemeMode("dark")}
                  title="Dark Mode"
                  aria-label="Switch to Dark Mode"
                  aria-pressed={isDark}
                >
                  <Moon size={14} strokeWidth={2.2} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                className={`theme-collapsed-btn ${isDark ? "is-dark" : "is-light"}`}
                onClick={() => applyThemeMode(isDark ? "light" : "dark")}
                data-tooltip={isDark ? "Light Mode" : "Dark Mode"}
                aria-label={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
              >
                {isDark ? <Sun size={17} /> : <Moon size={17} />}
              </button>
            )}
          </div>

          {/* USER PROFILE CARD WITH COMPACT LOGOUT ICON */}
          <div className="sidebar-profile-card">
            <div
              className="user-avatar-wrap"
              data-tooltip={
                collapsed ? user?.full_name || "InsightIQ Admin" : undefined
              }
            >
              <div className="user-avatar">{initials || "A"}</div>
              <span className="user-status-dot" />
            </div>

            {!collapsed && (
              <div className="sidebar-user-info">
                <strong>{user?.full_name || "InsightIQ Admin"}</strong>
                <span>{user?.role || "Business Analyst"}</span>
              </div>
            )}

            <button
              type="button"
              className="sidebar-logout-icon"
              onClick={() => setShowLogoutModal(true)}
              data-tooltip={collapsed ? "Sign out" : undefined}
              title={!collapsed ? "Sign out" : undefined}
              aria-label="Sign out"
            >
              <LogOut size={16} strokeWidth={2.2} />
            </button>
          </div>
        </div>
      </aside>

      {/* LOGOUT CONFIRMATION MODAL */}
      {showLogoutModal && (
        <div
          className="sidebar-modal-overlay"
          onClick={() => setShowLogoutModal(false)}
        >
          <div
            className="sidebar-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-modal-title"
          >
            <div className="sidebar-modal-icon">
              <LogOut size={22} />
            </div>

            <h3 id="logout-modal-title">Sign out of InsightIQ?</h3>
            <p>
              You will be redirected to the login screen. Any unsaved changes
              will be lost.
            </p>

            <div className="sidebar-modal-actions">
              <button
                type="button"
                className="modal-btn-cancel"
                onClick={() => setShowLogoutModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="modal-btn-confirm"
                onClick={confirmLogout}
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default Sidebar;