import { useEffect, useMemo, useState } from "react";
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
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  X,
} from "lucide-react";

import "./Sidebar.css";

const MENU_ITEMS = [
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
];

function Sidebar({ mobileMenuOpen = false, onNavigate }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(() => {
    return localStorage.getItem("insightiq_sidebar_collapsed") === "true";
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  useEffect(() => {
    localStorage.setItem("insightiq_sidebar_collapsed", String(collapsed));
  }, [collapsed]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return MENU_ITEMS;
    return MENU_ITEMS.filter((item) => item.name.toLowerCase().includes(q));
  }, [searchQuery]);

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
      {/* Mobile Backdrop */}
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
        {/* BRAND + COLLAPSE TOGGLE */}
        <div className="sidebar-brand">
          <div className="brand-left">
            <div className="brand-logo" title="InsightIQ">
              <Activity size={21} />
            </div>

            {!collapsed && (
              <div className="brand-text">
                <h2>InsightIQ</h2>
                <span>INTELLIGENCE PLATFORM</span>
              </div>
            )}
          </div>

          <button
            type="button"
            className="sidebar-collapse-btn"
            onClick={() => setCollapsed((prev) => !prev)}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen size={17} />
            ) : (
              <PanelLeftClose size={17} />
            )}
          </button>

          {mobileMenuOpen && (
            <button
              type="button"
              className="sidebar-mobile-close"
              onClick={onNavigate}
              aria-label="Close navigation"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* QUICK SEARCH */}
        {!collapsed && (
          <div className="sidebar-search">
            <Search size={15} />
            <input
              type="text"
              placeholder="Jump to page..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search navigation pages"
            />
            {searchQuery && (
              <button
                type="button"
                className="sidebar-search-clear"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>
        )}

        {/* NAVIGATION */}
        <nav className="sidebar-section">
          {!collapsed && <p className="sidebar-label">WORKSPACE</p>}

          {filteredItems.length > 0 ? (
            filteredItems.map((item) => {
              const Icon = item.icon;

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.end}
                  onClick={onNavigate}
                  title={collapsed ? item.name : undefined}
                  className={({ isActive }) =>
                    isActive ? "menu-item active" : "menu-item"
                  }
                >
                  <Icon size={19} className="menu-icon" />
                  {!collapsed && <span className="menu-text">{item.name}</span>}
                </NavLink>
              );
            })
          ) : (
            !collapsed && (
              <div className="sidebar-no-results">No matching pages</div>
            )
          )}
        </nav>

        {/* BOTTOM SECTION */}
        <div className="sidebar-bottom">
          <NavLink
            to="/settings"
            onClick={onNavigate}
            title={collapsed ? "Settings" : undefined}
            className={({ isActive }) =>
              isActive ? "menu-item active" : "menu-item"
            }
          >
            <Settings size={19} className="menu-icon" />
            {!collapsed && <span className="menu-text">Settings</span>}
          </NavLink>

          {/* USER PROFILE */}
          <div
            className="sidebar-user"
            title={collapsed ? user?.full_name || "Admin" : undefined}
          >
            <div className="user-avatar-wrap">
              <div className="user-avatar">{initials || "A"}</div>
              <span className="user-status-dot" title="Online" />
            </div>

            {!collapsed && (
              <div className="sidebar-user-info">
                <strong>{user?.full_name || "InsightIQ Admin"}</strong>
                <span>{user?.role || "Business Analyst"}</span>
              </div>
            )}
          </div>

          {/* LOGOUT */}
          <button
            type="button"
            className="sidebar-logout"
            onClick={() => setShowLogoutModal(true)}
            title={collapsed ? "Logout" : undefined}
          >
            <LogOut size={18} />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* CUSTOM LOGOUT MODAL */}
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