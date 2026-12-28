import { useEffect, useState } from "react";
import {
  Settings as SettingsIcon,
  User,
  Palette,
  SlidersHorizontal,
  Server,
  Info,
  Moon,
  Sun,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Save,
  Activity,
} from "lucide-react";

import Sidebar from "../components/Sidebar";
import api from "../services/api";
import "./Settings.css";

function Settings() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [profile, setProfile] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("insightiq_profile")) || {
        name: "InsightIQ Admin",
        role: "Business Analyst",
        email: "",
      };
    } catch {
      return {
        name: "InsightIQ Admin",
        role: "Business Analyst",
        email: "",
      };
    }
  });

  const [preferences, setPreferences] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("insightiq_preferences")) || {
        dateFormat: "DD/MM/YYYY",
        currency: "GBP",
        refreshInterval: "60",
      };
    } catch {
      return {
        dateFormat: "DD/MM/YYYY",
        currency: "GBP",
        refreshInterval: "60",
      };
    }
  });

  const [theme, setTheme] = useState(
    () => localStorage.getItem("insightiq_theme") || "light"
  );

  const [activeSection, setActiveSection] = useState("profile");
  const [saveMessage, setSaveMessage] = useState("");
  const [health, setHealth] = useState({
    loading: false,
    status: "unknown",
    message: "Not checked yet",
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("insightiq_theme", theme);
  }, [theme]);

  const saveProfile = () => {
    localStorage.setItem("insightiq_profile", JSON.stringify(profile));
    showSavedMessage();
  };

  const savePreferences = () => {
    localStorage.setItem(
      "insightiq_preferences",
      JSON.stringify(preferences)
    );
    showSavedMessage();
  };

  const showSavedMessage = () => {
    setSaveMessage("Settings saved successfully.");
    window.setTimeout(() => setSaveMessage(""), 3000);
  };

  const checkBackendHealth = async () => {
    setHealth({
      loading: true,
      status: "checking",
      message: "Checking backend connection...",
    });

    try {
      const response = await api.get("/health");

      setHealth({
        loading: false,
        status: "healthy",
        message:
          response.data?.status === "healthy"
            ? "Backend is running successfully."
            : "Backend responded, but its health status is unexpected.",
      });
    } catch {
      setHealth({
        loading: false,
        status: "error",
        message: "Unable to connect to the backend API.",
      });
    }
  };

  const menuItems = [
    { id: "profile", label: "Profile", icon: User },
    { id: "appearance", label: "Appearance", icon: Palette },
    { id: "preferences", label: "Preferences", icon: SlidersHorizontal },
    { id: "system", label: "System Status", icon: Server },
    { id: "about", label: "About", icon: Info },
  ];

  return (
    <div className="settings-layout">
      <Sidebar
        mobileMenuOpen={mobileMenuOpen}
        onNavigate={() => setMobileMenuOpen(false)}
      />

      <main className="settings-main">
        <header className="settings-header">
          <div className="settings-header-title">
            <button
              className="settings-mobile-menu"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-label="Toggle navigation"
            >
              <SettingsIcon size={20} />
            </button>

            <div>
              <span className="settings-eyebrow">
                INSIGHTIQ / CONFIGURATION
              </span>
              <h1>Settings</h1>
              <p>Manage your application preferences and system settings.</p>
            </div>
          </div>
        </header>

        {saveMessage && (
          <div className="settings-success-message">
            <CheckCircle2 size={17} />
            {saveMessage}
          </div>
        )}

        <div className="settings-content">
          <aside className="settings-navigation">
            <h3>SETTINGS MENU</h3>

            {menuItems.map((item) => {
              const Icon = item.icon;

              return (
                <button
                  key={item.id}
                  className={`settings-nav-item ${
                    activeSection === item.id ? "active" : ""
                  }`}
                  onClick={() => setActiveSection(item.id)}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </aside>

          <section className="settings-panel">
            {activeSection === "profile" && (
              <div className="settings-section">
                <div className="settings-section-heading">
                  <div>
                    <h2>Profile Settings</h2>
                    <p>Manage your application profile information.</p>
                  </div>
                  <User size={23} />
                </div>

                <div className="settings-profile-card">
                  <div className="settings-profile-avatar">IQ</div>
                  <div>
                    <h3>{profile.name || "InsightIQ Admin"}</h3>
                    <p>{profile.role || "Business Analyst"}</p>
                  </div>
                </div>

                <div className="settings-form-grid">
                  <label>
                    Display Name
                    <input
                      type="text"
                      value={profile.name}
                      onChange={(event) =>
                        setProfile({
                          ...profile,
                          name: event.target.value,
                        })
                      }
                      placeholder="Enter display name"
                    />
                  </label>

                  <label>
                    Role
                    <input
                      type="text"
                      value={profile.role}
                      onChange={(event) =>
                        setProfile({
                          ...profile,
                          role: event.target.value,
                        })
                      }
                      placeholder="Enter role"
                    />
                  </label>

                  <label className="settings-full-width">
                    Email Address
                    <input
                      type="email"
                      value={profile.email}
                      onChange={(event) =>
                        setProfile({
                          ...profile,
                          email: event.target.value,
                        })
                      }
                      placeholder="Enter email address"
                    />
                  </label>
                </div>

                <button
                  className="settings-save-button"
                  onClick={saveProfile}
                >
                  <Save size={16} />
                  Save Profile
                </button>
              </div>
            )}

            {activeSection === "appearance" && (
              <div className="settings-section">
                <div className="settings-section-heading">
                  <div>
                    <h2>Appearance</h2>
                    <p>Choose your preferred application appearance.</p>
                  </div>
                  <Palette size={23} />
                </div>

                <div className="settings-theme-options">
                  <button
                    className={`settings-theme-card ${
                      theme === "light" ? "selected" : ""
                    }`}
                    onClick={() => setTheme("light")}
                  >
                    <Sun size={25} />
                    <strong>Light Mode</strong>
                    <span>Bright and clean appearance</span>
                    {theme === "light" && <CheckCircle2 size={18} />}
                  </button>

                  <button
                    className={`settings-theme-card ${
                      theme === "dark" ? "selected" : ""
                    }`}
                    onClick={() => setTheme("dark")}
                  >
                    <Moon size={25} />
                    <strong>Dark Mode</strong>
                    <span>Dark appearance preference</span>
                    {theme === "dark" && <CheckCircle2 size={18} />}
                  </button>
                </div>

                <p className="settings-note">
                  Theme preference is saved in this browser. Full dark-mode
                  styling across all pages requires theme support in their
                  shared styles.
                </p>
              </div>
            )}

            {activeSection === "preferences" && (
              <div className="settings-section">
                <div className="settings-section-heading">
                  <div>
                    <h2>Application Preferences</h2>
                    <p>Configure your preferred data display settings.</p>
                  </div>
                  <SlidersHorizontal size={23} />
                </div>

                <div className="settings-form-grid">
                  <label>
                    Date Format
                    <select
                      value={preferences.dateFormat}
                      onChange={(event) =>
                        setPreferences({
                          ...preferences,
                          dateFormat: event.target.value,
                        })
                      }
                    >
                      <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                      <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                      <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                    </select>
                  </label>

                  <label>
                    Reporting Currency
                    <select
                      value={preferences.currency}
                      onChange={(event) =>
                        setPreferences({
                          ...preferences,
                          currency: event.target.value,
                        })
                      }
                    >
                      <option value="GBP">GBP (£)</option>
                    </select>
                  </label>

                  <label>
                    Data Refresh Preference
                    <select
                      value={preferences.refreshInterval}
                      onChange={(event) =>
                        setPreferences({
                          ...preferences,
                          refreshInterval: event.target.value,
                        })
                      }
                    >
                      <option value="30">30 seconds</option>
                      <option value="60">60 seconds</option>
                      <option value="300">5 minutes</option>
                      <option value="manual">Manual refresh</option>
                    </select>
                  </label>
                </div>

                <p className="settings-note">
                  These preferences are stored locally. They do not
                  automatically change refresh behaviour on other pages.
                </p>

                <button
                  className="settings-save-button"
                  onClick={savePreferences}
                >
                  <Save size={16} />
                  Save Preferences
                </button>
              </div>
            )}

            {activeSection === "system" && (
              <div className="settings-section">
                <div className="settings-section-heading">
                  <div>
                    <h2>System Status</h2>
                    <p>Check the connection to the InsightIQ backend.</p>
                  </div>
                  <Server size={23} />
                </div>

                <div className="settings-health-card">
                  <div className="settings-health-icon">
                    <Activity size={24} />
                  </div>

                  <div className="settings-health-info">
                    <h3>Backend API</h3>
                    <p>{health.message}</p>
                  </div>

                  <span
                    className={`settings-health-status ${health.status}`}
                  >
                    {health.status === "healthy"
                      ? "Connected"
                      : health.status === "error"
                        ? "Disconnected"
                        : health.status === "checking"
                          ? "Checking"
                          : "Unknown"}
                  </span>
                </div>

                <button
                  className="settings-save-button"
                  onClick={checkBackendHealth}
                  disabled={health.loading}
                >
                  <RefreshCw
                    size={16}
                    className={health.loading ? "settings-spin" : ""}
                  />
                  {health.loading ? "Checking..." : "Check Connection"}
                </button>
              </div>
            )}

            {activeSection === "about" && (
              <div className="settings-section">
                <div className="settings-section-heading">
                  <div>
                    <h2>About InsightIQ</h2>
                    <p>Application information and technology stack.</p>
                  </div>
                  <Info size={23} />
                </div>

                <div className="settings-about-brand">
                  <div className="settings-about-logo">
                    <Activity size={32} />
                  </div>
                  <h2>InsightIQ</h2>
                  <p>AI-Powered Business Intelligence Platform</p>
                  <span>Version 1.0.0</span>
                </div>

                <div className="settings-tech-grid">
                  {[
                    ["Frontend", "React + Vite"],
                    ["Backend", "Python + FastAPI"],
                    ["Data Analysis", "Pandas + NumPy"],
                    ["Machine Learning", "Scikit-learn"],
                    ["Visualization", "Recharts"],
                    ["Database", "CSV-based data storage"],
                  ].map(([label, value]) => (
                    <div className="settings-tech-card" key={label}>
                      <span>{label}</span>
                      <strong>{value}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>

        <footer className="settings-footer">
          InsightIQ · Application Settings
        </footer>
      </main>
    </div>
  );
}

export default Settings;