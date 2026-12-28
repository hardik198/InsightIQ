import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertCircle,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Code2,
  Copy,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Globe2,
  Package,
  RefreshCw,
  Search,
  Sparkles,
  Table2,
  TrendingUp,
  Users,
} from "lucide-react";

import Sidebar from "../components/Sidebar";
import api from "../services/api";
import "./Reports.css";

/* Static conversion rate matching ModelEvaluation.jsx */
const GBP_TO_INR = 118.8872;

const REPORT_ENDPOINTS = {
  dashboard: "/dashboard/kpis",
  salesSummary: "/sales/summary",
  monthlySales: "/sales/monthly-revenue",
  topProducts: "/sales/top-products?limit=10",
  countries: "/sales/country-performance?limit=10",
  customerSummary: "/customer-analytics/summary",
  lifetimeValue: "/customer-analytics/lifetime-value?limit=10",
  repeatPurchases: "/customer-analytics/repeat-purchases",
  retention: "/customer-analytics/retention",
  purchaseFrequency: "/customer-analytics/purchase-frequency",
  topCustomers: "/customer-analytics/top-customers?limit=10",
  forecast: "/forecast/next-7-days",
  modelMetrics: "/forecast/model-metrics",
  comparison: "/forecast/actual-vs-predicted",
};

const REPORT_LABELS = {
  dashboard: "Dashboard KPIs",
  salesSummary: "Sales Summary",
  monthlySales: "Monthly Sales",
  topProducts: "Top Products",
  countries: "Country Performance",
  customerSummary: "Customer Summary",
  lifetimeValue: "Customer Lifetime Value",
  repeatPurchases: "Repeat Purchases",
  retention: "Customer Retention",
  purchaseFrequency: "Purchase Frequency",
  topCustomers: "Top Customers",
  forecast: "Sales Forecast",
  modelMetrics: "Model Evaluation",
  comparison: "Actual vs Predicted",
};

const REPORT_GROUPS = [
  {
    id: "overview",
    title: "Business Overview",
    description: "High-level business performance indicators.",
    icon: Activity,
    accent: "purple",
    reports: ["dashboard", "salesSummary"],
  },
  {
    id: "sales",
    title: "Sales Intelligence",
    description: "Revenue, products and geographical performance.",
    icon: BarChart3,
    accent: "blue",
    reports: ["monthlySales", "topProducts", "countries"],
  },
  {
    id: "customers",
    title: "Customer Intelligence",
    description: "Customer value, purchase behaviour and retention.",
    icon: Users,
    accent: "green",
    reports: [
      "customerSummary",
      "lifetimeValue",
      "repeatPurchases",
      "retention",
      "purchaseFrequency",
      "topCustomers",
    ],
  },
  {
    id: "predictive",
    title: "Predictive Intelligence",
    description: "Forecast and machine learning model performance.",
    icon: TrendingUp,
    accent: "orange",
    reports: ["forecast", "modelMetrics", "comparison"],
  },
];

const formatNumber = (value, digits = 0) => {
  if (value === null || value === undefined || value === "") return "—";
  const number = Number(value);

  if (!Number.isFinite(number)) return String(value);

  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(number);
};

const formatCurrency = (value) => {
  if (value === null || value === undefined || value === "") return "—";
  const number = Number(value);

  if (!Number.isFinite(number)) return String(value);

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(number * GBP_TO_INR);
};

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return String(value);

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const downloadBlob = (content, filename, type) => {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  URL.revokeObjectURL(url);
};

const escapeCSV = (value) => {
  if (value === null || value === undefined) return "";

  const text = String(value);

  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
};

const convertToCSV = (rows) => {
  if (!Array.isArray(rows) || rows.length === 0) return "";

  const headers = [...new Set(rows.flatMap((row) => Object.keys(row)))];

  return [
    headers.map(escapeCSV).join(","),
    ...rows.map((row) =>
      headers.map((header) => escapeCSV(row[header])).join(",")
    ),
  ].join("\n");
};

function Reports() {
  const [reports, setReports] = useState({});
  const [statuses, setStatuses] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [selectedReport, setSelectedReport] = useState("dashboard");
  const [activeCategory, setActiveCategory] = useState("all");
  const [previewMode, setPreviewMode] = useState("table");
  const [search, setSearch] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [toast, setToast] = useState("");

  const previewRef = useRef(null);

  const showToast = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3000);
  };

  const fetchReports = useCallback(async (manual = false) => {
    if (manual) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setErrorMessage("");

    const entries = Object.entries(REPORT_ENDPOINTS);

    const results = await Promise.allSettled(
      entries.map(([, endpoint]) => api.get(endpoint))
    );

    const nextReports = {};
    const nextStatuses = {};

    results.forEach((result, index) => {
      const key = entries[index][0];

      if (result.status === "fulfilled") {
        nextReports[key] = result.value.data;
        nextStatuses[key] = "success";
      } else {
        nextStatuses[key] = "error";
      }
    });

    setReports(nextReports);
    setStatuses(nextStatuses);
    setLastUpdated(new Date());

    const failedCount = results.filter(
      (result) => result.status === "rejected"
    ).length;

    if (failedCount === entries.length) {
      setErrorMessage(
        "Unable to connect to the reporting APIs. Check that the backend is running."
      );
    } else if (failedCount > 0) {
      setErrorMessage(
        `${failedCount} report source(s) could not be loaded. Other available reports are still accessible.`
      );
    }

    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    fetchReports();

    const interval = window.setInterval(() => {
      fetchReports(true);
    }, 60000);

    return () => window.clearInterval(interval);
  }, [fetchReports]);

  const availableCount = Object.values(statuses).filter(
    (status) => status === "success"
  ).length;

  const totalCount = Object.keys(REPORT_ENDPOINTS).length;

  const reportSearchResults = useMemo(() => {
    const query = search.trim().toLowerCase();

    return REPORT_GROUPS.filter(
      (group) => activeCategory === "all" || group.id === activeCategory
    )
      .map((group) => ({
        ...group,
        reports: group.reports.filter((key) =>
          !query ? true : REPORT_LABELS[key].toLowerCase().includes(query)
        ),
      }))
      .filter((group) => group.reports.length > 0);
  }, [search, activeCategory]);

  const getReportData = (key) => reports[key];

  const getRows = (key) => {
    const data = getReportData(key);

    if (!data) return [];

    if (Array.isArray(data)) return data;

    const preferredArrays = [
      "monthly_sales",
      "top_products",
      "country_performance",
      "customer_lifetime_value",
      "retention_data",
      "frequency_distribution",
      "top_customers",
      "forecast",
      "comparison",
      "fold_results",
    ];

    for (const field of preferredArrays) {
      if (Array.isArray(data[field])) return data[field];
    }

    return [data];
  };

  const exportJSON = (key) => {
    const data = getReportData(key);
    if (!data) return;

    downloadBlob(
      JSON.stringify(
        {
          report: REPORT_LABELS[key],
          generated_at: new Date().toISOString(),
          source_currency: "GBP",
          display_currency: "INR",
          exchange_rate_gbp_to_inr: GBP_TO_INR,
          data,
        },
        null,
        2
      ),
      `${key}-report.json`,
      "application/json"
    );
    showToast(`Exported ${REPORT_LABELS[key]} (JSON)`);
  };

  const exportCSV = (key) => {
    const rows = getRows(key);
    if (!rows.length) return;

    downloadBlob(
      "\uFEFF" + convertToCSV(rows),
      `${key}-report.csv`,
      "text/csv;charset=utf-8;"
    );
    showToast(`Exported ${REPORT_LABELS[key]} (CSV)`);
  };

  const copySelectedJSON = async () => {
    const data = getReportData(selectedReport);
    if (!data) return;

    try {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      showToast("Copied JSON payload to clipboard");
    } catch {
      showToast("Unable to copy to clipboard");
    }
  };

  const exportCompleteReport = () => {
    const availableReports = Object.fromEntries(
      Object.entries(reports).map(([key, value]) => [
        REPORT_LABELS[key],
        value,
      ])
    );

    downloadBlob(
      JSON.stringify(
        {
          application: "InsightIQ",
          report_generated_at: new Date().toISOString(),
          source_currency: "GBP",
          display_currency: "INR",
          exchange_rate_gbp_to_inr: GBP_TO_INR,
          available_reports: availableReports,
          unavailable_reports: Object.keys(REPORT_ENDPOINTS).filter(
            (key) => !reports[key]
          ),
        },
        null,
        2
      ),
      "InsightIQ-complete-report.json",
      "application/json"
    );
    showToast("Exported complete InsightIQ report bundle");
  };

  const handleSelectReport = (key) => {
    setSelectedReport(key);
    if (previewRef.current) {
      previewRef.current.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  };

  const renderValue = (key, value) => {
    if (value === null || value === undefined || value === "") return "—";
    if (typeof value === "boolean") return value ? "Yes" : "No";
    if (typeof value === "object") return JSON.stringify(value);

    const lowerKey = key.toLowerCase();

    if (lowerKey.includes("currency")) {
      return String(value);
    }

    /* Check percentages before currency so mae_improvement_percent stays % */
    if (
      lowerKey.includes("percent") ||
      lowerKey.includes("rate") ||
      lowerKey.includes("coverage") ||
      lowerKey.includes("improvement") ||
      lowerKey.includes("wape")
    ) {
      const numeric = Number(value);
      return Number.isFinite(numeric)
        ? `${formatNumber(numeric, 2)}%`
        : String(value);
    }

    if (
      lowerKey.includes("revenue") ||
      lowerKey.includes("value") ||
      lowerKey.includes("amount") ||
      lowerKey.includes("price") ||
      lowerKey.includes("spend") ||
      lowerKey.includes("monetary") ||
      lowerKey.includes("mae") ||
      lowerKey.includes("rmse") ||
      lowerKey.includes("uncertainty_margin")
    ) {
      return formatCurrency(value);
    }

    if (
      lowerKey.includes("date") ||
      lowerKey.includes("purchase") ||
      lowerKey.includes("validation_start") ||
      lowerKey.includes("validation_end")
    ) {
      return formatDate(value);
    }

    if (typeof value === "number") return formatNumber(value, 2);

    return String(value);
  };

  const selectedData = reports[selectedReport];
  const selectedRows = getRows(selectedReport);
  const selectedColumns = selectedRows.length
    ? Object.keys(selectedRows[0]).slice(0, 7)
    : [];
  const selectedAvailable = statuses[selectedReport] === "success";

  return (
    <div className="reports-layout">
      <Sidebar
        mobileMenuOpen={mobileMenuOpen}
        onNavigate={() => setMobileMenuOpen(false)}
      />

      <main className="reports-main">
        {toast && (
          <div className="reports-toast" role="status">
            <CheckCircle2 size={16} />
            <span>{toast}</span>
          </div>
        )}

        {/* STICKY HEADER */}
        <header className="reports-header">
          <div className="reports-header-left">
            <button
              className="reports-menu-button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-label="Toggle navigation"
            >
              <FileText size={20} />
            </button>

            <div>
              <div className="reports-eyebrow">WORKSPACE / REPORTS</div>
              <h1>Reports & Insights</h1>
              <p>
                Explore, preview, and export live business intelligence reports.
              </p>
            </div>
          </div>

          <div className="reports-header-actions">
            <button
              className="reports-button reports-button-secondary"
              onClick={() => fetchReports(true)}
              disabled={refreshing}
            >
              <RefreshCw
                size={15}
                className={refreshing ? "reports-spin" : ""}
              />
              {refreshing ? "Refreshing..." : "Refresh"}
            </button>

            <button
              className="reports-button reports-button-primary"
              onClick={exportCompleteReport}
              disabled={availableCount === 0}
            >
              <Download size={15} />
              Export All
            </button>
          </div>
        </header>

        <div className="reports-content">
          {errorMessage && (
            <div className="reports-alert">
              <AlertCircle size={18} />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* HERO BANNER */}
          <section className="reports-hero">
            <div className="reports-hero-copy">
              <span className="reports-hero-kicker">
                <Sparkles size={14} />
                INSIGHTIQ REPORTING CENTER
              </span>

              <h2>
                Executive Reports.
                <br />
                <em>Export-Ready Data.</em>
              </h2>

              <p>
                Access unified snapshots across sales, customers, and ML
                forecasting endpoints. Preview live records in INR or download
                clean CSV and JSON bundles.
              </p>

              <div className="reports-hero-pills">
                <span className="pill-live">
                  <CheckCircle2 size={14} />
                  {loading
                    ? "Checking sources..."
                    : `${availableCount} / ${totalCount} Sources Live`}
                </span>
                <span>
                  <Clock3 size={14} />
                  Auto-sync every 60s
                </span>
              </div>
            </div>

            <div className="reports-hero-art">
              <div className="reports-hero-icon">
                <FileSpreadsheet size={40} />
              </div>
            </div>
          </section>

          {/* SUMMARY CARDS */}
          <section className="reports-summary-grid">
            <div className="reports-summary-card accent-purple">
              <div className="reports-summary-icon purple">
                <FileText size={20} />
              </div>
              <div>
                <span className="reports-summary-label">Report Sources</span>
                <strong>{totalCount}</strong>
                <small>Connected API endpoints</small>
              </div>
            </div>

            <div className="reports-summary-card accent-green">
              <div className="reports-summary-icon green">
                <CheckCircle2 size={20} />
              </div>
              <div>
                <span className="reports-summary-label">
                  Available Sources
                </span>
                <strong>{loading ? "..." : availableCount}</strong>
                <small>Successfully loaded</small>
              </div>
            </div>

            <div className="reports-summary-card accent-blue">
              <div className="reports-summary-icon blue">
                <BarChart3 size={20} />
              </div>
              <div>
                <span className="reports-summary-label">
                  Report Categories
                </span>
                <strong>{REPORT_GROUPS.length}</strong>
                <small>Business intelligence areas</small>
              </div>
            </div>

            <div className="reports-summary-card accent-orange">
              <div className="reports-summary-icon orange">
                <Clock3 size={20} />
              </div>
              <div>
                <span className="reports-summary-label">Last Updated</span>
                <strong className="reports-updated-value">
                  {lastUpdated
                    ? lastUpdated.toLocaleTimeString("en-IN", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "—"}
                </strong>
                <small>Live backend sync</small>
              </div>
            </div>
          </section>

          {/* REPORT LIBRARY */}
          <section className="reports-workspace">
            <div className="reports-section-heading">
              <div>
                <span className="reports-kicker">CATALOG</span>
                <h2>Report Library</h2>
                <p>Select any report below to preview and export its data.</p>
              </div>

              <div className="reports-search">
                <Search size={16} />
                <input
                  type="search"
                  placeholder="Search reports..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
            </div>

            {/* CATEGORY FILTER PILLS */}
            <div className="reports-category-bar">
              <button
                type="button"
                className={activeCategory === "all" ? "active" : ""}
                onClick={() => setActiveCategory("all")}
              >
                All Categories ({totalCount})
              </button>
              {REPORT_GROUPS.map((group) => (
                <button
                  type="button"
                  key={group.id}
                  className={activeCategory === group.id ? "active" : ""}
                  onClick={() => setActiveCategory(group.id)}
                >
                  {group.title} ({group.reports.length})
                </button>
              ))}
            </div>

            <div className="reports-library-grid">
              {reportSearchResults.map((group) => {
                const GroupIcon = group.icon;

                return (
                  <article className="reports-group-card" key={group.title}>
                    <div className="reports-group-heading">
                      <div className={`reports-group-icon ${group.accent}`}>
                        <GroupIcon size={19} />
                      </div>
                      <div>
                        <h3>{group.title}</h3>
                        <p>{group.description}</p>
                      </div>
                    </div>

                    <div className="reports-group-list">
                      {group.reports.map((key) => {
                        const available = statuses[key] === "success";
                        const failed = statuses[key] === "error";

                        return (
                          <button
                            key={key}
                            type="button"
                            className={`reports-list-item ${
                              selectedReport === key ? "selected" : ""
                            }`}
                            onClick={() => handleSelectReport(key)}
                          >
                            <span className="reports-list-file-icon">
                              {key === "forecast" ? (
                                <TrendingUp size={16} />
                              ) : key === "topProducts" ? (
                                <Package size={16} />
                              ) : key === "countries" ? (
                                <Globe2 size={16} />
                              ) : (
                                <FileSpreadsheet size={16} />
                              )}
                            </span>

                            <span className="reports-list-name">
                              {REPORT_LABELS[key]}
                            </span>

                            <span
                              className={`reports-status-dot ${
                                available
                                  ? "available"
                                  : failed
                                    ? "failed"
                                    : "pending"
                              }`}
                              title={
                                available
                                  ? "Available"
                                  : failed
                                    ? "API unavailable"
                                    : "Loading"
                              }
                            />

                            <ChevronRight
                              size={15}
                              className="reports-list-arrow"
                            />
                          </button>
                        );
                      })}
                    </div>
                  </article>
                );
              })}
            </div>

            {reportSearchResults.length === 0 && (
              <div className="reports-empty">
                No reports match your search.
              </div>
            )}
          </section>

          {/* REPORT PREVIEW */}
          <section className="reports-preview-section" ref={previewRef}>
            <div className="reports-preview-header">
              <div>
                <div className="reports-preview-eyebrow">REPORT PREVIEW</div>
                <h2>{REPORT_LABELS[selectedReport]}</h2>
                <p>
                  Live data returned by{" "}
                  <code>{REPORT_ENDPOINTS[selectedReport]}</code>
                </p>
              </div>

              <div className="reports-preview-actions">
                <div className="reports-mode-toggle">
                  <button
                    type="button"
                    className={previewMode === "table" ? "active" : ""}
                    onClick={() => setPreviewMode("table")}
                  >
                    <Table2 size={14} />
                    Table
                  </button>
                  <button
                    type="button"
                    className={previewMode === "json" ? "active" : ""}
                    onClick={() => setPreviewMode("json")}
                  >
                    <Code2 size={14} />
                    Raw JSON
                  </button>
                </div>

                <button
                  className="reports-button reports-button-secondary"
                  onClick={copySelectedJSON}
                  disabled={!selectedAvailable}
                  title="Copy JSON"
                >
                  <Copy size={15} />
                  Copy
                </button>

                <button
                  className="reports-button reports-button-secondary"
                  onClick={() => exportJSON(selectedReport)}
                  disabled={!selectedAvailable}
                >
                  <FileJson size={15} />
                  JSON
                </button>

                <button
                  className="reports-button reports-button-primary"
                  onClick={() => exportCSV(selectedReport)}
                  disabled={!selectedAvailable || selectedRows.length === 0}
                >
                  <Download size={15} />
                  CSV
                </button>
              </div>
            </div>

            {loading && !selectedData ? (
              <div className="reports-loading">
                <RefreshCw size={22} className="reports-spin" />
                <span>Loading report data...</span>
              </div>
            ) : !selectedAvailable ? (
              <div className="reports-unavailable">
                <AlertCircle size={24} />
                <h3>Report data unavailable</h3>
                <p>
                  This API source did not return data. Check the backend and
                  required dataset or model output files.
                </p>
              </div>
            ) : previewMode === "json" ? (
              <pre className="reports-json-viewer">
                {JSON.stringify(selectedData, null, 2)}
              </pre>
            ) : (
              <>
                {selectedRows.length > 0 ? (
                  <div className="reports-table-wrapper">
                    <table className="reports-table">
                      <thead>
                        <tr>
                          {selectedColumns.map((column) => (
                            <th key={column}>{column.replaceAll("_", " ")}</th>
                          ))}
                        </tr>
                      </thead>

                      <tbody>
                        {selectedRows.slice(0, 12).map((row, index) => (
                          <tr key={`${selectedReport}-${index}`}>
                            {selectedColumns.map((column) => (
                              <td key={column}>
                                {renderValue(column, row[column])}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {selectedRows.length > 12 && (
                      <div className="reports-table-footer">
                        Showing 12 of {selectedRows.length} records. Export CSV
                        to access all returned records.
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="reports-unavailable">
                    <AlertCircle size={22} />
                    <h3>No preview records</h3>
                    <p>The API returned no tabular records for this report.</p>
                  </div>
                )}

                {Object.entries(selectedData || {}).filter(
                  ([, value]) => value === null || typeof value !== "object"
                ).length > 0 && (
                  <div className="reports-raw-details">
                    <h3>Report Summary Fields</h3>
                    <div className="reports-detail-grid">
                      {Object.entries(selectedData || {})
                        .filter(
                          ([, value]) =>
                            value === null || typeof value !== "object"
                        )
                        .slice(0, 8)
                        .map(([key, value]) => (
                          <div className="reports-detail-item" key={key}>
                            <span>{key.replaceAll("_", " ")}</span>
                            <strong>{renderValue(key, value)}</strong>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          <footer className="reports-footer">
            <span>© 2026 InsightIQ Reporting Workspace</span>
            <span>
              <CalendarDays size={14} />
              Display: INR (₹) · Converted from GBP (£) @ {GBP_TO_INR.toFixed(2)}
            </span>
          </footer>
        </div>
      </main>
    </div>
  );
}

export default Reports;