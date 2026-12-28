import { useEffect, useState } from "react";
import {
  Bell,
  CheckCircle2,
  Globe,
  Monitor,
  Moon,
  Palette,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
} from "lucide-react";

import Sidebar from "../components/Sidebar";
import { useAuth } from "../context/AuthContext";
import "./Settings.css";

const STORAGE_KEY = "insightiq_settings";

const DEFAULT_SETTINGS = {
  theme: "light", // "light" | "dark" | "system"
  currency: "INR",
  refreshInterval: "60",
  emailAlerts: true,
  anomalyAlerts: true,
  weeklyDigest: false,
};

export const applyGlobalTheme = (themeMode) => {
  const root = document.documentElement;
  if (themeMode === "system") {
    const prefersDark = window.matchMedia(
      "(prefers-color-scheme: dark)"
    ).matches;
    root.setAttribute("data-theme", prefersDark ? "dark" : "light");
  } else {
    root.setAttribute("data-theme", themeMode);
  }
  localStorage.setItem("insightiq_theme", themeMode);
};

function Settings() {
  const { user } = useAuth();

  const [settings, setSettings] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      const savedTheme = localStorage.getItem("insightiq_theme");
      return {
        ...DEFAULT_SETTINGS,
        ...(saved || {}),
        ...(savedTheme ? { theme: savedTheme } : {}),
      };
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const [displayName, setDisplayName] = useState(
    user?.full_name || "InsightIQ Admin"
  );
  const [roleTitle, setRoleTitle] = useState(
    user?.role || "Business Analyst"
  );
  const [toast, setToast] = useState("");

  const showToast = (msg) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 3000);
  };

  /* Apply theme immediately whenever changed */
  useEffect(() => {
    applyGlobalTheme(settings.theme);

    if (settings.theme === "system") {
      const media = window.matchMedia("(prefers-color-scheme: dark)");
      const listener = () => applyGlobalTheme("system");
      media.addEventListener("change", listener);
      return () => media.removeEventListener("change", listener);
    }
    return undefined;
  }, [settings.theme]);

  const handleThemeChange = (mode) => {
    const updated = { ...settings, theme: mode };
    setSettings(updated);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    showToast(
      `Theme switched to ${mode.charAt(0).toUpperCase() + mode.slice(1)} Mode`
    );
  };

  const handleSave = (event) => {
    event.preventDefault();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    showToast("Settings saved successfully");
  };

  const handleReset = () => {
    setSettings(DEFAULT_SETTINGS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_SETTINGS));
    applyGlobalTheme(DEFAULT_SETTINGS.theme);
    showToast("Settings reset to default");
  };

  return (
    <div className="settings-layout">
      <Sidebar />

      <main className="settings-main">
        {toast && (
          <div className="settings-toast" role="status">
            <CheckCircle2 size={16} />
            <span>{toast}</span>
          </div>
        )}

        {/* HEADER */}
        <header className="settings-header">
          <div>
            <span className="settings-eyebrow">WORKSPACE / SETTINGS</span>
            <h1>Platform Settings</h1>
            <p>
              Customize appearance, workspace defaults, and notification
              preferences.
            </p>
          </div>

          <div className="settings-header-actions">
            <button
              type="button"
              className="settings-btn settings-btn-secondary"
              onClick={handleReset}
            >
              <RotateCcw size={15} />
              Reset Defaults
            </button>

            <button
              type="button"
              className="settings-btn settings-btn-primary"
              onClick={handleSave}
            >
              <Save size={15} />
              Save Changes
            </button>
          </div>
        </header>

        <div className="settings-content">
          {/* HERO */}
          <section className="settings-hero">
            <div>
              <span className="settings-hero-kicker">
                <Sparkles size={14} />
                INSIGHTIQ PREFERENCES
              </span>
              <h2>
                Personalize Your
                <br />
                <em>Workspace Experience</em>
              </h2>
              <p>
                Changes to Dark & Light Mode apply instantly across Overview,
                Sales Analytics, Customer Intelligence, Model Evaluation, and
                Reports.
              </p>
            </div>
            <div className="settings-hero-icon">
              <Palette size={38} />
            </div>
          </section>

          <form className="settings-grid" onSubmit={handleSave}>
            {/* APPEARANCE (DARK / LIGHT MODE) */}
            <section className="settings-card settings-card-wide">
              <div className="settings-card-head">
                <span className="settings-icon purple">
                  <Palette size={20} />
                </span>
                <div>
                  <h3>Appearance & Theme</h3>
                  <p>
                    Switch the entire InsightIQ platform between Light, Dark, or
                    System theme.
                  </p>
                </div>
              </div>

              <div className="theme-selector-grid">
                <button
                  type="button"
                  className={`theme-option ${
                    settings.theme === "light" ? "active" : ""
                  }`}
                  onClick={() => handleThemeChange("light")}
                >
                  <div className="theme-preview light-preview">
                    <span className="tp-bar" />
                    <span className="tp-card" />
                  </div>
                  <div className="theme-option-label">
                    <Sun size={16} />
                    <strong>Light Mode</strong>
                  </div>
                  <small>Crisp white surfaces for bright environments</small>
                </button>

                <button
                  type="button"
                  className={`theme-option ${
                    settings.theme === "dark" ? "active" : ""
                  }`}
                  onClick={() => handleThemeChange("dark")}
                >
                  <div className="theme-preview dark-preview">
                    <span className="tp-bar" />
                    <span className="tp-card" />
                  </div>
                  <div className="theme-option-label">
                    <Moon size={16} />
                    <strong>Dark Mode</strong>
                  </div>
                  <small>Deep midnight indigo for low-light comfort</small>
                </button>

                <button
                  type="button"
                  className={`theme-option ${
                    settings.theme === "system" ? "active" : ""
                  }`}
                  onClick={() => handleThemeChange("system")}
                >
                  <div className="theme-preview system-preview">
                    <span className="tp-bar" />
                    <span className="tp-card" />
                  </div>
                  <div className="theme-option-label">
                    <Monitor size={16} />
                    <strong>System Default</strong>
                  </div>
                  <small>Automatically matches your Windows theme</small>
                </button>
              </div>
            </section>

            {/* PROFILE DETAILS */}
            <section className="settings-card">
              <div className="settings-card-head">
                <span className="settings-icon blue">
                  <User size={20} />
                </span>
                <div>
                  <h3>Account Profile</h3>
                  <p>Your display details across the platform.</p>
                </div>
              </div>

              <div className="settings-field">
                <label htmlFor="st-name">Full Name</label>
                <input
                  id="st-name"
                  type="text"
                  className="settings-input"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>

              <div className="settings-field">
                <label htmlFor="st-role">Role / Title</label>
                <input
                  id="st-role"
                  type="text"
                  className="settings-input"
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                />
              </div>

              <div className="settings-status-pill">
                <ShieldCheck size={16} />
                <span>Authenticated Session Active</span>
              </div>
            </section>

            {/* WORKSPACE DEFAULTS */}
            <section className="settings-card">
              <div className="settings-card-head">
                <span className="settings-icon green">
                  <Globe size={20} />
                </span>
                <div>
                  <h3>Workspace Defaults</h3>
                  <p>Configure currency display and live polling interval.</p>
                </div>
              </div>

              <div className="settings-field">
                <label htmlFor="st-currency">Display Currency</label>
                <select
                  id="st-currency"
                  className="settings-select"
                  value={settings.currency}
                  onChange={(e) =>
                    setSettings({ ...settings, currency: e.target.value })
                  }
                >
                  <option value="INR">Indian Rupee (₹ INR)</option>
                  <option value="GBP">British Pound (£ GBP)</option>
                  <option value="USD">US Dollar ($ USD)</option>
                </select>
              </div>

              <div className="settings-field">
                <label htmlFor="st-refresh">Auto-Refresh Interval</label>
                <select
                  id="st-refresh"
                  className="settings-select"
                  value={settings.refreshInterval}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      refreshInterval: e.target.value,
                    })
                  }
                >
                  <option value="30">Every 30 seconds</option>
                  <option value="60">Every 60 seconds</option>
                  <option value="300">Every 5 minutes</option>
                  <option value="0">Manual refresh only</option>
                </select>
              </div>
            </section>

            {/* NOTIFICATIONS */}
            <section className="settings-card settings-card-wide">
              <div className="settings-card-head">
                <span className="settings-icon orange">
                  <Bell size={20} />
                </span>
                <div>
                  <h3>Alerts & Notifications</h3>
                  <p>Control model monitoring and anomaly alerts.</p>
                </div>
              </div>

              <div className="settings-toggles">
                <label className="settings-toggle-row">
                  <div>
                    <strong>Anomaly Detection Alerts</strong>
                    <span>
                      Highlight unusual customer spending patterns in real time.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.anomalyAlerts}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        anomalyAlerts: e.target.checked,
                      })
                    }
                  />
                </label>

                <label className="settings-toggle-row">
                  <div>
                    <strong>Model Drift & Error Warnings</strong>
                    <span>
                      Notify when forecasting MAE exceeds the baseline model.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.emailAlerts}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        emailAlerts: e.target.checked,
                      })
                    }
                  />
                </label>

                <label className="settings-toggle-row">
                  <div>
                    <strong>Weekly Executive Digest</strong>
                    <span>
                      Compile a weekly KPI and forecast summary report.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.weeklyDigest}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        weeklyDigest: e.target.checked,
                      })
                    }
                  />
                </label>
              </div>
            </section>
          </form>

          <footer className="settings-footer">
            <span>© 2026 InsightIQ Intelligence Platform</span>
            <span>
              <RefreshCw size={13} /> Preferences synced locally
            </span>
          </footer>
        </div>
      </main>
    </div>
  );
}

export default Settings;