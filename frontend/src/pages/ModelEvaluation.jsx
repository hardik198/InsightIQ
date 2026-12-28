import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from "recharts";

import {
  BrainCircuit,
  Target,
  Activity,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Info,
  TrendingUp,
  TrendingDown,
  CalendarDays,
  Layers3,
  Gauge,
  ShieldCheck,
  Download,
  FileJson,
  FileSpreadsheet,
  Clock,
  Radio,
  Search,
  ArrowDownWideNarrow,
  Sparkles,
  Award,
  Scale,
  Flame,
} from "lucide-react";

import Sidebar from "../components/Sidebar";
import api from "../services/api";

import "./ModelEvaluation.css";

const GBP_TO_INR = 118.8872;
const REFRESH_INTERVAL = 60000;

const TABS = [
  { id: "overview", label: "Overview & Benchmark" },
  { id: "diagnostics", label: "Error Diagnostics" },
  { id: "folds", label: "Walk-Forward Folds" },
  { id: "reliability", label: "Reliability & Export" },
];

function ModelEvaluation() {
  const [metrics, setMetrics] = useState(null);
  const [comparison, setComparison] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const [activeTab, setActiveTab] = useState("overview");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);

  const [dateRange, setDateRange] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState("fold");
  const [chartView, setChartView] = useState("comparison");

  const showToast = (message) => {
    setToast(message);
    setTimeout(() => setToast(""), 3200);
  };

  // ==========================================
  // FORMATTERS
  // ==========================================

  const formatCurrency = (value) => {
    if (
      value == null ||
      !Number.isFinite(Number(value))
    ) {
      return "N/A";
    }

    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(Number(value) * GBP_TO_INR);
  };

  const formatAxisCurrency = (value) => {
    const converted = Number(value) * GBP_TO_INR;

    if (!Number.isFinite(converted)) {
      return "";
    }

    const abs = Math.abs(converted);
    const sign = converted < 0 ? "-" : "";

    if (abs >= 10000000) {
      return `${sign}₹${(abs / 10000000).toFixed(1)}Cr`;
    }

    if (abs >= 100000) {
      return `${sign}₹${(abs / 100000).toFixed(1)}L`;
    }

    if (abs >= 1000) {
      return `${sign}₹${(abs / 1000).toFixed(1)}K`;
    }

    return `${sign}₹${abs.toFixed(0)}`;
  };

  const formatPercent = (value) => {
    if (
      value == null ||
      !Number.isFinite(Number(value))
    ) {
      return "N/A";
    }

    return `${Number(value).toFixed(2)}%`;
  };

  const formatDate = (value) => {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  };

  const formatTime = (value) => {
    if (!value) return "Not updated";

    return new Date(value).toLocaleTimeString(
      "en-IN",
      {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }
    );
  };

  // ==========================================
  // CUSTOM CHART TOOLTIP
  // ==========================================

  const CustomComparisonTooltip = ({ active, payload, label }) => {
    if (!active || !payload || !payload.length) return null;

    const row = payload[0]?.payload;
    if (!row) return null;

    const actual = Number(row.Actual_Revenue);
    const predicted = Number(row.Predicted_Revenue);
    const diff = predicted - actual;
    const ape =
      actual !== 0 ? (Math.abs(diff) / Math.abs(actual)) * 100 : 0;

    return (
      <div className="evaluation-custom-tooltip">
        <div className="tooltip-date">{formatDate(label)}</div>
        <div className="tooltip-row">
          <span className="dot green" />
          <span>Actual</span>
          <strong>{formatCurrency(actual)}</strong>
        </div>
        <div className="tooltip-row">
          <span className="dot purple" />
          <span>Predicted</span>
          <strong>{formatCurrency(predicted)}</strong>
        </div>
        <div className="tooltip-divider" />
        <div className="tooltip-row">
          <span>Error (Pred − Act)</span>
          <strong className={diff >= 0 ? "pos" : "neg"}>
            {diff >= 0 ? "+" : ""}
            {formatCurrency(diff)}
          </strong>
        </div>
        <div className="tooltip-row">
          <span>Absolute % Error</span>
          <strong>{ape.toFixed(1)}%</strong>
        </div>
      </div>
    );
  };

  // ==========================================
  // API FETCH
  // ==========================================

  const fetchEvaluationData = useCallback(
    async (isBackground = false) => {
      if (isBackground) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      try {
        const [
          metricsResponse,
          comparisonResponse,
        ] = await Promise.all([
          api.get("/forecast/model-metrics"),
          api.get("/forecast/actual-vs-predicted"),
        ]);

        const metricsData = metricsResponse.data;
        const records = comparisonResponse.data?.comparison;

        if (
          !metricsData ||
          typeof metricsData !== "object"
        ) {
          throw new Error(
            "Invalid model evaluation response."
          );
        }

        if (!Array.isArray(records)) {
          throw new Error(
            "Invalid actual vs predicted response."
          );
        }

        const sortedRecords = [...records]
          .filter((item) => {
            const dateValid =
              !Number.isNaN(
                new Date(item.Date).getTime()
              );

            const actualValid =
              Number.isFinite(
                Number(item.Actual_Revenue)
              );

            const predictedValid =
              Number.isFinite(
                Number(item.Predicted_Revenue)
              );

            return (
              dateValid &&
              actualValid &&
              predictedValid
            );
          })
          .sort(
            (a, b) =>
              new Date(a.Date).getTime() -
              new Date(b.Date).getTime()
          )
          .map((item) => {
            const actual = Number(item.Actual_Revenue);
            const predicted = Number(item.Predicted_Revenue);
            const residual = predicted - actual;
            const absError = Math.abs(residual);
            const ape =
              actual !== 0
                ? (absError / Math.abs(actual)) * 100
                : 0;

            return {
              ...item,
              Residual: residual,
              Abs_Error: absError,
              APE: ape,
            };
          });

        setMetrics(metricsData);
        setComparison(sortedRecords);
        setLastUpdated(new Date());
      } catch (err) {
        console.error(
          "Model Evaluation API Error:",
          err
        );

        setError(
          err.response?.data?.detail ||
            err.message ||
            "Unable to load model evaluation data."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchEvaluationData();
  }, [fetchEvaluationData]);

  // ==========================================
  // AUTOMATIC REFRESH
  // ==========================================

  useEffect(() => {
    if (!autoRefresh) return undefined;

    const interval = setInterval(() => {
      fetchEvaluationData(true);
    }, REFRESH_INTERVAL);

    return () => clearInterval(interval);
  }, [autoRefresh, fetchEvaluationData]);

  // ==========================================
  // FOLD DATA
  // ==========================================

  const foldResults = useMemo(() => {
    if (!Array.isArray(metrics?.fold_results)) {
      return [];
    }

    return metrics.fold_results.map((fold) => ({
      ...fold,
      name: `Fold ${fold.fold}`,
    }));
  }, [metrics]);

  const sortedFolds = useMemo(() => {
    return [...foldResults].sort((a, b) => {
      if (sortBy === "mae") {
        return Number(a.mae) - Number(b.mae);
      }

      if (sortBy === "wape") {
        return Number(a.wape) - Number(b.wape);
      }

      return Number(a.fold) - Number(b.fold);
    });
  }, [foldResults, sortBy]);

  // ==========================================
  // DATE FILTER
  // ==========================================

  const filteredComparison = useMemo(() => {
    if (dateRange === "all") {
      return comparison;
    }

    const days = Number(dateRange);

    const latestDate = comparison.length
      ? new Date(
          comparison[comparison.length - 1].Date
        )
      : new Date();

    const startDate = new Date(latestDate);

    startDate.setUTCDate(
      startDate.getUTCDate() - days
    );

    return comparison.filter((item) => {
      const date = new Date(item.Date);

      return (
        date >= startDate &&
        date <= latestDate
      );
    });
  }, [comparison, dateRange]);

  const searchedComparison = useMemo(() => {
    if (!searchTerm.trim()) {
      return filteredComparison;
    }

    return filteredComparison.filter((item) =>
      formatDate(item.Date)
        .toLowerCase()
        .includes(searchTerm.toLowerCase())
    );
  }, [filteredComparison, searchTerm]);

  // ==========================================
  // RESIDUAL, BIAS & OUTLIER ANALYSIS
  // ==========================================

  const residualAnalysis = useMemo(() => {
    if (!filteredComparison.length) {
      return {
        count: 0,
        mae: null,
        rmse: null,
        wape: null,
        mbe: null,
        overCount: 0,
        underCount: 0,
        overPercent: 50,
      };
    }

    let absoluteError = 0;
    let squaredError = 0;
    let signedError = 0;
    let totalActual = 0;
    let overCount = 0;
    let underCount = 0;

    filteredComparison.forEach((item) => {
      const actual = Number(item.Actual_Revenue);
      const predicted = Number(item.Predicted_Revenue);
      const diff = predicted - actual;

      absoluteError += Math.abs(diff);
      squaredError += diff * diff;
      signedError += diff;
      totalActual += Math.abs(actual);

      if (diff >= 0) overCount += 1;
      else underCount += 1;
    });

    const count = filteredComparison.length;

    return {
      count,
      mae: absoluteError / count,
      rmse: Math.sqrt(squaredError / count),
      wape:
        totalActual > 0
          ? (absoluteError / totalActual) * 100
          : null,
      mbe: signedError / count,
      overCount,
      underCount,
      overPercent: (overCount / count) * 100,
    };
  }, [filteredComparison]);

  const topErrorDays = useMemo(() => {
    return [...filteredComparison]
      .sort((a, b) => b.Abs_Error - a.Abs_Error)
      .slice(0, 5);
  }, [filteredComparison]);

  // ==========================================
  // MODEL COMPARISON & VERDICT
  // ==========================================

  const modelBeatsBaseline =
    Number.isFinite(Number(metrics?.mae)) &&
    Number.isFinite(Number(metrics?.baseline_mae)) &&
    Number(metrics.mae) < Number(metrics.baseline_mae);

  const improvement = Number(
    metrics?.mae_improvement_percent
  );

  const estimatedAccuracy =
    metrics?.wape != null &&
    Number.isFinite(Number(metrics.wape))
      ? Math.max(0, 100 - Number(metrics.wape))
      : null;

  const modelHealth = useMemo(() => {
    if (modelBeatsBaseline && estimatedAccuracy >= 80) {
      return {
        label: "Production Ready",
        tone: "success",
      };
    }
    if (modelBeatsBaseline) {
      return {
        label: "Beats Baseline",
        tone: "info",
      };
    }
    return {
      label: "Needs Tuning",
      tone: "warning",
    };
  }, [modelBeatsBaseline, estimatedAccuracy]);

  const comparisonSummary = useMemo(() => {
    if (
      metrics?.mae == null ||
      metrics?.baseline_mae == null
    ) {
      return "Baseline comparison data is unavailable.";
    }

    if (modelBeatsBaseline) {
      return (
        "The machine learning model achieved lower MAE " +
        "than the baseline on the validation data."
      );
    }

    if (
      Number(metrics.mae) >
      Number(metrics.baseline_mae)
    ) {
      return (
        "The baseline achieved lower MAE " +
        "than the machine learning model."
      );
    }

    return (
      "Both models achieved equal MAE " +
      "on the validation data."
    );
  }, [metrics, modelBeatsBaseline]);

  // ==========================================
  // CSV & JSON EXPORTS
  // ==========================================

  const downloadCSV = (data, filename, columns) => {
    if (!data.length) {
      showToast("No data available to export.");
      return;
    }

    const escapeCSV = (value) => {
      const text = String(value ?? "");
      return `"${text.replace(/"/g, '""')}"`;
    };

    const header = columns
      .map((column) => escapeCSV(column.label))
      .join(",");

    const rows = data.map((item) =>
      columns
        .map((column) => escapeCSV(item[column.key]))
        .join(",")
    );

    const csv = [header, ...rows].join("\n");

    const blob = new Blob(
      ["\uFEFF" + csv],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
    showToast(`Downloaded ${filename}`);
  };

  const exportComparison = () => {
    downloadCSV(
      filteredComparison,
      "insightiq_validation_comparison.csv",
      [
        { key: "Date", label: "Date" },
        {
          key: "Actual_Revenue",
          label: "Actual Revenue",
        },
        {
          key: "Predicted_Revenue",
          label: "Predicted Revenue",
        },
        { key: "Residual", label: "Prediction Error" },
      ]
    );
  };

  const exportFolds = () => {
    downloadCSV(
      foldResults,
      "insightiq_fold_results.csv",
      [
        { key: "fold", label: "Fold" },
        {
          key: "validation_start",
          label: "Validation Start",
        },
        {
          key: "validation_end",
          label: "Validation End",
        },
        { key: "mae", label: "Model MAE" },
        {
          key: "baseline_mae",
          label: "Baseline MAE",
        },
        { key: "rmse", label: "RMSE" },
        { key: "wape", label: "WAPE" },
      ]
    );
  };

  const exportJSON = () => {
    const report = {
      application: "InsightIQ",
      report_type: "Model Evaluation",
      generated_at: new Date().toISOString(),
      model_metrics: metrics,
      validation_comparison: filteredComparison,
      residual_analysis: residualAnalysis,
      top_error_days: topErrorDays,
      note:
        "This report contains historical validation results. " +
        "It does not guarantee future forecasting performance.",
    };

    const blob = new Blob(
      [JSON.stringify(report, null, 2)],
      { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "insightiq_model_evaluation.json";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
    showToast("Downloaded insightiq_model_evaluation.json");
  };

  // ==========================================
  // LOADING & ERROR STATES
  // ==========================================

  if (loading) {
    return (
      <div className="evaluation-layout">
        <Sidebar />
        <main className="evaluation-page">
          <div className="evaluation-loading">
            <RefreshCw size={30} className="evaluation-spin" />
            <h2>Loading Model Evaluation</h2>
            <p>Connecting to forecasting evaluation services...</p>
          </div>
        </main>
      </div>
    );
  }

  if (error && !metrics) {
    return (
      <div className="evaluation-layout">
        <Sidebar />
        <main className="evaluation-page">
          <div className="evaluation-error">
            <AlertCircle size={36} />
            <h2>Evaluation Unavailable</h2>
            <p>{error}</p>
            <button
              className="evaluation-primary-button"
              onClick={() => fetchEvaluationData()}
            >
              <RefreshCw size={16} />
              Try Again
            </button>
          </div>
        </main>
      </div>
    );
  }

  // ==========================================
  // MAIN PAGE
  // ==========================================

  return (
    <div className="evaluation-layout">
      <Sidebar />

      <main className="evaluation-page">
        {/* TOAST */}
        {toast && (
          <div className="evaluation-toast" role="status">
            <CheckCircle2 size={16} />
            <span>{toast}</span>
          </div>
        )}

        {/* HEADER */}
        <header className="evaluation-header">
          <div>
            <span className="evaluation-eyebrow">
              WORKSPACE / MODEL EVALUATION
            </span>
            <h1>Model Evaluation</h1>
            <p>
              Forecast accuracy, residual diagnostics, and walk-forward validation.
            </p>
          </div>

          <div className="evaluation-header-actions">
            <div className="evaluation-live-status">
              <span
                className={
                  autoRefresh
                    ? "evaluation-live-dot active"
                    : "evaluation-live-dot"
                }
              />
              {autoRefresh ? "Auto-refresh ON" : "Auto-refresh OFF"}
            </div>

            <button
              className="evaluation-refresh-button"
              onClick={() => fetchEvaluationData(true)}
              disabled={refreshing}
            >
              <RefreshCw
                size={15}
                className={refreshing ? "evaluation-spin" : ""}
              />
              {refreshing ? "Refreshing..." : "Refresh"}
            </button>
          </div>
        </header>

        <div className="evaluation-content">
          {/* LIVE MONITORING BAR */}
          <section className="evaluation-monitor-bar">
            <div className="evaluation-monitor-item">
              <span className="evaluation-monitor-icon">
                <Radio size={17} />
              </span>
              <div>
                <span>Monitoring</span>
                <strong>{autoRefresh ? "Active" : "Paused"}</strong>
              </div>
            </div>

            <div className="evaluation-monitor-item">
              <span className="evaluation-monitor-icon">
                <Clock size={17} />
              </span>
              <div>
                <span>Last Updated</span>
                <strong>{formatTime(lastUpdated)}</strong>
              </div>
            </div>

            <div className="evaluation-monitor-item">
              <span className="evaluation-monitor-icon">
                <Activity size={17} />
              </span>
              <div>
                <span>Validation Records</span>
                <strong>
                  {comparison.length.toLocaleString("en-IN")}
                </strong>
              </div>
            </div>

            <button
              className="evaluation-monitor-toggle"
              onClick={() => setAutoRefresh((prev) => !prev)}
            >
              {autoRefresh ? "Pause Monitoring" : "Resume Monitoring"}
            </button>
          </section>

          {error && (
            <div className="evaluation-warning">
              <AlertCircle size={20} />
              <div>
                <strong>Refresh warning</strong>
                <p>
                  The latest refresh failed. Previously loaded evaluation
                  data is still displayed. {error}
                </p>
              </div>
            </div>
          )}

          {/* HERO BANNER */}
          <section className="evaluation-hero">
            <div className="evaluation-hero-content">
              <span className="evaluation-hero-label">
                <Sparkles size={13} />
                INSIGHTIQ FORECASTING ENGINE
              </span>

              <h2>{metrics.model_name || "Forecasting Model"}</h2>

              <p>
                Historical sales forecasting evaluated using{" "}
                {metrics.validation_method || "historical validation"}.
              </p>

              <div className="evaluation-hero-meta">
                <span>
                  <CalendarDays size={15} />
                  {metrics.validation_days ?? "N/A"} Validation Days
                </span>

                <span>
                  <Layers3 size={15} />
                  {metrics.validation_folds ?? "N/A"} Folds
                </span>

                {estimatedAccuracy !== null && (
                  <span className="evaluation-hero-accuracy">
                    <CheckCircle2 size={15} />
                    {estimatedAccuracy.toFixed(1)}% Forecast Accuracy
                  </span>
                )}

                <span className={`evaluation-health-pill ${modelHealth.tone}`}>
                  <Award size={14} />
                  {modelHealth.label}
                </span>
              </div>
            </div>

            <div className="evaluation-hero-icon">
              <BrainCircuit size={42} />
            </div>
          </section>

          {/* SECTION NAVIGATION TABS */}
          <nav
            className="evaluation-tabs"
            aria-label="Model evaluation sections"
          >
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={activeTab === tab.id ? "active" : ""}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          {/* =========================================
              TAB 1: OVERVIEW & BENCHMARK
          ========================================= */}
          {activeTab === "overview" && (
            <>
              <section className="evaluation-section">
                <div className="evaluation-section-heading">
                  <div>
                    <span className="evaluation-kicker">PERFORMANCE</span>
                    <h2>Model Performance</h2>
                    <p>
                      Key metrics calculated from historical validation data.
                    </p>
                  </div>

                  <span className="evaluation-badge">
                    <Activity size={15} />
                    Evaluation Metrics
                  </span>
                </div>

                <div className="evaluation-metric-grid">
                  <article className="evaluation-metric-card accent-purple">
                    <div className="evaluation-metric-icon purple">
                      <Target size={21} />
                    </div>
                    <span>Mean Absolute Error (MAE)</span>
                    <h3>{formatCurrency(metrics.mae)}</h3>
                    <p>Average absolute prediction error.</p>
                  </article>

                  <article className="evaluation-metric-card accent-blue">
                    <div className="evaluation-metric-icon blue">
                      <Activity size={21} />
                    </div>
                    <span>Root Mean Squared Error (RMSE)</span>
                    <h3>{formatCurrency(metrics.rmse)}</h3>
                    <p>Penalises larger prediction errors.</p>
                  </article>

                  <article className="evaluation-metric-card accent-green">
                    <div className="evaluation-metric-icon green">
                      <Gauge size={21} />
                    </div>
                    <span>Weighted Absolute % Error (WAPE)</span>
                    <h3>{formatPercent(metrics.wape)}</h3>
                    <p>Relative error compared with actual revenue.</p>
                  </article>

                  <article className="evaluation-metric-card accent-orange">
                    <div className="evaluation-metric-icon orange">
                      {improvement >= 0 ? (
                        <TrendingUp size={21} />
                      ) : (
                        <TrendingDown size={21} />
                      )}
                    </div>
                    <span>MAE Improvement vs Baseline</span>
                    <h3>
                      {formatPercent(metrics.mae_improvement_percent)}
                    </h3>
                    <p>Reported improvement over the baseline.</p>
                  </article>
                </div>

                <div className="evaluation-insight">
                  <Info size={18} />
                  <p>
                    <strong>Metric guide:</strong> MAE measures average error,
                    RMSE penalises larger errors, and WAPE measures error
                    relative to actual revenue. Lower error is better.
                  </p>
                </div>
              </section>

              <section className="evaluation-section">
                <div className="evaluation-section-heading">
                  <div>
                    <span className="evaluation-kicker">BENCHMARKING</span>
                    <h2>Model vs Baseline</h2>
                    <p>
                      Compare forecasting performance against the benchmark.
                    </p>
                  </div>
                </div>

                <div className="evaluation-comparison-grid">
                  <article
                    className={`evaluation-comparison-card ${
                      modelBeatsBaseline ? "winner" : ""
                    }`}
                  >
                    <div className="evaluation-comparison-title">
                      <span className="evaluation-metric-icon purple">
                        <BrainCircuit size={20} />
                      </span>
                      <div>
                        <h3>
                          {metrics.model_name || "Forecasting Model"}
                        </h3>
                        <span>Machine Learning Model</span>
                      </div>
                      {modelBeatsBaseline && (
                        <span className="evaluation-winner-badge">
                          <Award size={14} />
                          Lower Error
                        </span>
                      )}
                    </div>

                    <div className="evaluation-comparison-value">
                      <span>MAE</span>
                      <strong>{formatCurrency(metrics.mae)}</strong>
                    </div>
                    <div className="evaluation-comparison-value">
                      <span>RMSE</span>
                      <strong>{formatCurrency(metrics.rmse)}</strong>
                    </div>
                    <div className="evaluation-comparison-value">
                      <span>WAPE</span>
                      <strong>{formatPercent(metrics.wape)}</strong>
                    </div>
                  </article>

                  <article
                    className={`evaluation-comparison-card ${
                      !modelBeatsBaseline &&
                      metrics?.mae != null &&
                      metrics?.baseline_mae != null &&
                      Number(metrics.mae) > Number(metrics.baseline_mae)
                        ? "winner"
                        : ""
                    }`}
                  >
                    <div className="evaluation-comparison-title">
                      <span className="evaluation-metric-icon blue">
                        <Activity size={20} />
                      </span>
                      <div>
                        <h3>
                          {metrics.baseline_model || "Baseline Model"}
                        </h3>
                        <span>Benchmark Model</span>
                      </div>
                    </div>

                    <div className="evaluation-comparison-value">
                      <span>MAE</span>
                      <strong>{formatCurrency(metrics.baseline_mae)}</strong>
                    </div>
                    <div className="evaluation-comparison-value">
                      <span>RMSE</span>
                      <strong>{formatCurrency(metrics.baseline_rmse)}</strong>
                    </div>
                    <div className="evaluation-comparison-value">
                      <span>WAPE</span>
                      <strong>{formatPercent(metrics.baseline_wape)}</strong>
                    </div>
                  </article>
                </div>

                <div className="evaluation-insight">
                  {modelBeatsBaseline ? (
                    <CheckCircle2 size={20} />
                  ) : (
                    <Info size={20} />
                  )}
                  <p>
                    <strong>
                      {modelBeatsBaseline
                        ? "Model outperformed the baseline on MAE"
                        : "Baseline comparison"}
                    </strong>
                    <br />
                    {comparisonSummary}
                  </p>
                </div>
              </section>
            </>
          )}

          {/* =========================================
              TAB 2: ERROR DIAGNOSTICS
          ========================================= */}
          {activeTab === "diagnostics" && (
            <section className="evaluation-section">
              <div className="evaluation-section-heading">
                <div>
                  <span className="evaluation-kicker">
                    PREDICTION ANALYSIS
                  </span>
                  <h2>Actual vs Predicted Revenue</h2>
                  <p>
                    Inspect daily forecast accuracy, bias direction, and
                    outlier errors.
                  </p>
                </div>

                <span className="evaluation-badge">
                  {filteredComparison.length} Records
                </span>
              </div>

              {/* FILTER TOOLBAR */}
              <div className="evaluation-toolbar">
                <div className="evaluation-filter-group">
                  <CalendarDays size={16} />
                  <select
                    value={dateRange}
                    onChange={(event) => setDateRange(event.target.value)}
                    aria-label="Select validation date range"
                  >
                    <option value="all">All Dates</option>
                    <option value="30">Last 30 Days</option>
                    <option value="60">Last 60 Days</option>
                    <option value="90">Last 90 Days</option>
                  </select>
                </div>

                <div className="evaluation-search">
                  <Search size={16} />
                  <input
                    type="text"
                    placeholder="Search validation date..."
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                  />
                </div>

                <div className="evaluation-view-toggle">
                  <button
                    type="button"
                    className={chartView === "comparison" ? "active" : ""}
                    onClick={() => setChartView("comparison")}
                  >
                    Actual vs Predicted
                  </button>
                  <button
                    type="button"
                    className={chartView === "residuals" ? "active" : ""}
                    onClick={() => setChartView("residuals")}
                  >
                    Daily Error
                  </button>
                </div>

                <button
                  className="evaluation-export-button"
                  onClick={exportComparison}
                >
                  <Download size={15} />
                  Export CSV
                </button>
              </div>

              {/* MAIN CHART */}
              <div className="evaluation-chart-card">
                {searchedComparison.length > 0 ? (
                  <div className="evaluation-chart">
                    <ResponsiveContainer width="100%" height="100%">
                      {chartView === "comparison" ? (
                        <AreaChart
                          data={searchedComparison}
                          margin={{
                            top: 12,
                            right: 20,
                            left: 12,
                            bottom: 8,
                          }}
                        >
                          <defs>
                            <linearGradient
                              id="actualGrad"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="5%"
                                stopColor="#16a34a"
                                stopOpacity={0.22}
                              />
                              <stop
                                offset="95%"
                                stopColor="#16a34a"
                                stopOpacity={0}
                              />
                            </linearGradient>
                            <linearGradient
                              id="predGrad"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="5%"
                                stopColor="#5e50e8"
                                stopOpacity={0.22}
                              />
                              <stop
                                offset="95%"
                                stopColor="#5e50e8"
                                stopOpacity={0}
                              />
                            </linearGradient>
                          </defs>

                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="Date"
                            tickFormatter={formatDate}
                            interval="preserveStartEnd"
                          />
                          <YAxis tickFormatter={formatAxisCurrency} />
                          <Tooltip content={<CustomComparisonTooltip />} />
                          <Legend />

                          <Area
                            type="monotone"
                            dataKey="Actual_Revenue"
                            name="Actual Revenue"
                            stroke="#16a34a"
                            strokeWidth={2.5}
                            fill="url(#actualGrad)"
                            activeDot={{ r: 5 }}
                          />

                          <Area
                            type="monotone"
                            dataKey="Predicted_Revenue"
                            name="Predicted Revenue"
                            stroke="#5e50e8"
                            strokeWidth={2.5}
                            fill="url(#predGrad)"
                            activeDot={{ r: 5 }}
                          />
                        </AreaChart>
                      ) : (
                        <BarChart
                          data={searchedComparison}
                          margin={{
                            top: 12,
                            right: 20,
                            left: 12,
                            bottom: 8,
                          }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="Date"
                            tickFormatter={formatDate}
                            interval="preserveStartEnd"
                          />
                          <YAxis tickFormatter={formatAxisCurrency} />
                          <Tooltip content={<CustomComparisonTooltip />} />
                          <ReferenceLine
                            y={0}
                            stroke="#7c8499"
                            strokeDasharray="3 3"
                          />
                          <Bar
                            dataKey="Residual"
                            name="Daily Error"
                            radius={[4, 4, 0, 0]}
                          >
                            {searchedComparison.map((entry, index) => (
                              <Cell
                                key={`cell-${index}`}
                                fill={
                                  entry.Residual >= 0
                                    ? "#5e50e8"
                                    : "#f43f5e"
                                }
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      )}
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="evaluation-empty">
                    No matching validation records found.
                  </div>
                )}
              </div>

              {/* FORECAST BIAS & RESIDUAL SUMMARY */}
              <div className="evaluation-diagnostics-grid">
                <article className="evaluation-bias-card">
                  <div className="evaluation-chart-heading">
                    <h3>
                      <Scale size={17} /> Forecast Bias Analysis
                    </h3>
                    <span>
                      Mean Bias:{" "}
                      <strong>
                        {residualAnalysis.mbe != null &&
                        residualAnalysis.mbe >= 0
                          ? "+"
                          : ""}
                        {formatCurrency(residualAnalysis.mbe)}
                      </strong>
                    </span>
                  </div>

                  <p className="evaluation-bias-copy">
                    Checks whether predictions systematically overshoot or
                    undershoot actual revenue across the selected window.
                  </p>

                  <div className="evaluation-bias-bar">
                    <div
                      className="bias-over"
                      style={{
                        width: `${residualAnalysis.overPercent}%`,
                      }}
                    />
                  </div>

                  <div className="evaluation-bias-legend">
                    <span>
                      <i className="dot purple" /> Over-predicted:{" "}
                      <strong>
                        {residualAnalysis.overCount} days (
                        {residualAnalysis.overPercent.toFixed(1)}%)
                      </strong>
                    </span>
                    <span>
                      <i className="dot red" /> Under-predicted:{" "}
                      <strong>
                        {residualAnalysis.underCount} days (
                        {(100 - residualAnalysis.overPercent).toFixed(1)}%)
                      </strong>
                    </span>
                  </div>
                </article>

                <article className="evaluation-bias-card">
                  <div className="evaluation-chart-heading">
                    <h3>
                      <Flame size={17} /> Top 5 Highest-Error Days
                    </h3>
                    <span>Outlier Inspection</span>
                  </div>

                  <div className="evaluation-outlier-list">
                    {topErrorDays.length > 0 ? (
                      topErrorDays.map((item) => (
                        <div
                          className="evaluation-outlier-row"
                          key={item.Date}
                        >
                          <span>{formatDate(item.Date)}</span>
                          <span>
                            Act: <b>{formatCurrency(item.Actual_Revenue)}</b>
                          </span>
                          <span
                            className={
                              item.Residual >= 0
                                ? "outlier-tag pos"
                                : "outlier-tag neg"
                            }
                          >
                            {item.Residual >= 0 ? "+" : ""}
                            {formatCurrency(item.Residual)} (
                            {item.APE.toFixed(0)}%)
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="evaluation-empty">
                        No records available.
                      </div>
                    )}
                  </div>
                </article>
              </div>

              {/* FILTERED RESIDUAL METRICS */}
              <div className="evaluation-metric-grid">
                <article className="evaluation-metric-card accent-purple">
                  <div className="evaluation-metric-icon purple">
                    <Target size={21} />
                  </div>
                  <span>Displayed MAE</span>
                  <h3>{formatCurrency(residualAnalysis.mae)}</h3>
                  <p>Average absolute error in filtered records.</p>
                </article>

                <article className="evaluation-metric-card accent-blue">
                  <div className="evaluation-metric-icon blue">
                    <Activity size={21} />
                  </div>
                  <span>Displayed RMSE</span>
                  <h3>{formatCurrency(residualAnalysis.rmse)}</h3>
                  <p>Root mean squared error in filtered records.</p>
                </article>

                <article className="evaluation-metric-card accent-green">
                  <div className="evaluation-metric-icon green">
                    <Gauge size={21} />
                  </div>
                  <span>Displayed WAPE</span>
                  <h3>{formatPercent(residualAnalysis.wape)}</h3>
                  <p>Weighted percentage error in filtered records.</p>
                </article>

                <article className="evaluation-metric-card accent-orange">
                  <div className="evaluation-metric-icon orange">
                    <Layers3 size={21} />
                  </div>
                  <span>Records Analysed</span>
                  <h3>{residualAnalysis.count}</h3>
                  <p>Number of records used in this calculation.</p>
                </article>
              </div>
            </section>
          )}

          {/* =========================================
              TAB 3: WALK-FORWARD FOLDS
          ========================================= */}
          {activeTab === "folds" && (
            <section className="evaluation-section">
              <div className="evaluation-section-heading">
                <div>
                  <span className="evaluation-kicker">VALIDATION</span>
                  <h2>Walk-Forward Validation</h2>
                  <p>
                    Performance across sequential historical validation
                    periods.
                  </p>
                </div>

                <button
                  className="evaluation-export-button"
                  onClick={exportFolds}
                >
                  <Download size={15} />
                  Export Folds
                </button>
              </div>

              {foldResults.length > 0 ? (
                <div className="evaluation-chart-card">
                  <div className="evaluation-chart-heading">
                    <h3>Model vs Baseline MAE</h3>
                    <span>Lower is better</span>
                  </div>

                  <div className="evaluation-chart">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={foldResults}
                        margin={{
                          top: 12,
                          right: 20,
                          left: 12,
                          bottom: 8,
                        }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                        />
                        <XAxis dataKey="name" />
                        <YAxis tickFormatter={formatAxisCurrency} />
                        <Tooltip
                          formatter={(value) => formatCurrency(value)}
                        />
                        <Legend />

                        <Bar
                          dataKey="mae"
                          name="Model MAE"
                          fill="#5e50e8"
                          radius={[6, 6, 0, 0]}
                        />
                        <Bar
                          dataKey="baseline_mae"
                          name="Baseline MAE"
                          fill="#94a3b8"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              ) : (
                <div className="evaluation-empty">
                  Fold-level results are unavailable.
                </div>
              )}

              <div className="evaluation-table-card">
                <div className="evaluation-chart-heading">
                  <h3>Validation Details</h3>

                  <div className="evaluation-table-controls">
                    <ArrowDownWideNarrow size={16} />
                    <select
                      value={sortBy}
                      onChange={(event) => setSortBy(event.target.value)}
                    >
                      <option value="fold">Sort by Fold</option>
                      <option value="mae">Sort by MAE</option>
                      <option value="wape">Sort by WAPE</option>
                    </select>
                  </div>
                </div>

                <div className="evaluation-table-wrapper">
                  <table className="evaluation-table">
                    <thead>
                      <tr>
                        <th>Fold</th>
                        <th>Start Date</th>
                        <th>End Date</th>
                        <th>Model MAE</th>
                        <th>Baseline MAE</th>
                        <th>WAPE</th>
                        <th>Result</th>
                      </tr>
                    </thead>

                    <tbody>
                      {sortedFolds.length > 0 ? (
                        sortedFolds.map((fold) => {
                          const better =
                            Number(fold.mae) < Number(fold.baseline_mae);

                          return (
                            <tr key={fold.fold}>
                              <td>
                                <strong>Fold {fold.fold}</strong>
                              </td>
                              <td>{formatDate(fold.validation_start)}</td>
                              <td>{formatDate(fold.validation_end)}</td>
                              <td>{formatCurrency(fold.mae)}</td>
                              <td>{formatCurrency(fold.baseline_mae)}</td>
                              <td>{formatPercent(fold.wape)}</td>
                              <td>
                                <span
                                  className={
                                    better
                                      ? "evaluation-result success"
                                      : "evaluation-result neutral"
                                  }
                                >
                                  {better ? "Better" : "Not Better"}
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan="7" className="evaluation-empty">
                            No validation results available.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {/* =========================================
              TAB 4: RELIABILITY & EXPORT
          ========================================= */}
          {activeTab === "reliability" && (
            <>
              <section className="evaluation-section">
                <div className="evaluation-section-heading">
                  <div>
                    <span className="evaluation-kicker">RELIABILITY</span>
                    <h2>Prediction Uncertainty</h2>
                    <p>
                      Historical calibration and uncertainty information.
                    </p>
                  </div>
                </div>

                <div className="evaluation-calibration-grid">
                  <article className="evaluation-calibration-card">
                    <span className="evaluation-metric-icon purple">
                      <ShieldCheck size={21} />
                    </span>
                    <span>Target Coverage</span>
                    <h3>
                      {metrics.target_prediction_interval_coverage != null
                        ? `${(
                            Number(
                              metrics.target_prediction_interval_coverage
                            ) * 100
                          ).toFixed(0)}%`
                        : "N/A"}
                    </h3>
                    <p>Configured interval coverage.</p>
                  </article>

                  <article className="evaluation-calibration-card">
                    <span className="evaluation-metric-icon green">
                      <Activity size={21} />
                    </span>
                    <span>Empirical Coverage</span>
                    <h3>
                      {formatPercent(
                        metrics.calibration_empirical_coverage_percent
                      )}
                    </h3>
                    <p>Measured on calibration samples.</p>
                  </article>

                  <article className="evaluation-calibration-card">
                    <span className="evaluation-metric-icon orange">
                      <Target size={21} />
                    </span>
                    <span>Uncertainty Margin</span>
                    <h3>
                      {formatCurrency(
                        metrics.empirical_uncertainty_margin
                      )}
                    </h3>
                    <p>Historical absolute-error margin.</p>
                  </article>

                  <article className="evaluation-calibration-card">
                    <span className="evaluation-metric-icon blue">
                      <Layers3 size={21} />
                    </span>
                    <span>Calibration Samples</span>
                    <h3>
                      {metrics.calibration_sample_count != null
                        ? Number(
                            metrics.calibration_sample_count
                          ).toLocaleString("en-IN")
                        : "N/A"}
                    </h3>
                    <p>Historical errors used for calibration.</p>
                  </article>
                </div>

                <div className="evaluation-warning">
                  <Info size={20} />
                  <div>
                    <strong>Evaluation limitation</strong>
                    <p>
                      {metrics.evaluation_note ||
                        "Historical calibration results do not guarantee future prediction interval coverage."}
                    </p>
                  </div>
                </div>
              </section>

              <section className="evaluation-section">
                <div className="evaluation-section-heading">
                  <div>
                    <span className="evaluation-kicker">REPORTING</span>
                    <h2>Export Evaluation Report</h2>
                    <p>Download the current model evaluation data.</p>
                  </div>
                </div>

                <div className="evaluation-report-grid">
                  <article className="evaluation-report-card">
                    <div className="evaluation-report-icon purple">
                      <FileJson size={24} />
                    </div>
                    <div>
                      <h3>Complete JSON Report</h3>
                      <p>
                        Metrics, validation records, bias, and outlier
                        analysis.
                      </p>
                    </div>
                    <button
                      onClick={exportJSON}
                      className="evaluation-export-button"
                    >
                      <Download size={15} />
                      Download JSON
                    </button>
                  </article>

                  <article className="evaluation-report-card">
                    <div className="evaluation-report-icon green">
                      <FileSpreadsheet size={24} />
                    </div>
                    <div>
                      <h3>Validation CSV</h3>
                      <p>
                        Export actual, predicted, and daily error records.
                      </p>
                    </div>
                    <button
                      onClick={exportComparison}
                      className="evaluation-export-button"
                    >
                      <Download size={15} />
                      Download CSV
                    </button>
                  </article>
                </div>
              </section>

              <section className="evaluation-summary">
                <div className="evaluation-summary-icon">
                  <CheckCircle2 size={24} />
                </div>
                <div>
                  <span>MODEL REPORT</span>
                  <h2>Evaluation Summary</h2>
                  <p>
                    <strong>
                      {metrics.model_name || "Forecasting Model"}
                    </strong>{" "}
                    was evaluated using{" "}
                    {metrics.validation_method || "historical validation"}.
                    The evaluation contains{" "}
                    {metrics.validation_folds ?? "N/A"} folds and{" "}
                    {metrics.validation_days ?? "N/A"} validation days.
                  </p>
                  <p>{comparisonSummary}</p>
                  <p>
                    These results represent historical validation
                    performance and do not guarantee future accuracy.
                  </p>
                </div>
              </section>
            </>
          )}
        </div>

        {/* FOOTER */}
        <footer className="evaluation-footer">
          <span>© 2026 InsightIQ Intelligence Platform</span>
          <span>Model Evaluation & Monitoring</span>
        </footer>
      </main>
    </div>
  );
}

export default ModelEvaluation;