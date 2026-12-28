import { useEffect, useMemo, useState } from "react";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

import {
  TrendingUp,
  CalendarDays,
  IndianRupee,
  BrainCircuit,
  Target,
  Activity,
  RefreshCw,
  ChartNoAxesCombined,
  Info,
  CheckCircle2,
  BarChart3,
  Search,
  Download,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Percent,
} from "lucide-react";

import Sidebar from "../components/Sidebar";
import api from "../services/api";
import "./PredictiveAnalytics.css";

// Original dataset values are in GBP.
// This is a fixed display conversion rate.
const GBP_TO_INR = 118.8872;


function PredictiveAnalytics() {
  const [forecast, setForecast] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [comparison, setComparison] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Daily forecast table controls
  const [searchDate, setSearchDate] = useState("");
  const [sortBy, setSortBy] = useState("date");
  const [sortDirection, setSortDirection] = useState("asc");


  // =====================================
  // CURRENCY FORMATTING
  // =====================================

  const toINR = (value) =>
    (Number(value) || 0) * GBP_TO_INR;

  const formatCurrency = (value) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(toINR(value));

  const formatAxisCurrency = (value) => {
    const converted = toINR(value);

    if (converted >= 10000000) {
      return `₹${(converted / 10000000).toFixed(1)}Cr`;
    }

    if (converted >= 100000) {
      return `₹${(converted / 100000).toFixed(1)}L`;
    }

    if (converted >= 1000) {
      return `₹${(converted / 1000).toFixed(1)}K`;
    }

    return `₹${converted.toFixed(0)}`;
  };


  // =====================================
  // DATE FORMATTING
  // =====================================

  const formatDate = (date) => {
    if (!date) return "-";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return date;
    }

    return parsedDate.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  };


  // =====================================
  // FETCH API DATA
  // =====================================

  const fetchData = async () => {
    setLoading(true);
    setError("");

    try {
      const [
        forecastResponse,
        metricsResponse,
        comparisonResponse,
      ] = await Promise.all([
        api.get("/forecast/next-7-days"),
        api.get("/forecast/model-metrics"),
        api.get("/forecast/actual-vs-predicted"),
      ]);

      const forecastData = forecastResponse.data;
      const metricsData = metricsResponse.data;
      const comparisonData = comparisonResponse.data;

      setForecast(forecastData.forecast || []);
      setMetrics(metricsData);
      setComparison(comparisonData.comparison || []);

    } catch (err) {
      console.error(
        "Predictive Analytics Error:",
        err
      );

      setError(
        err.response?.data?.detail ||
        err.message ||
        "Something went wrong while loading data."
      );

    } finally {
      setLoading(false);
    }
  };


  useEffect(() => {
    fetchData();
  }, []);


  // =====================================
  // FORECAST CALCULATIONS
  // =====================================

  const totalRevenue = forecast.reduce(
    (total, item) =>
      total + Number(item.Predicted_Revenue || 0),
    0
  );

  const averageRevenue =
    forecast.length > 0
      ? totalRevenue / forecast.length
      : 0;

  const highestRevenue =
    forecast.length > 0
      ? Math.max(
          ...forecast.map((item) =>
            Number(item.Predicted_Revenue || 0)
          )
        )
      : 0;

  const totalLowerEstimate = forecast.reduce(
    (total, item) =>
      total + Number(item.Lower_Estimate || 0),
    0
  );

  const totalUpperEstimate = forecast.reduce(
    (total, item) =>
      total + Number(item.Upper_Estimate || 0),
    0
  );


  // =====================================
  // DAILY FORECAST DATA
  // =====================================

  const dailyForecast = useMemo(() => {
    return forecast.map((item, index) => {
      const revenue = Number(
        item.Predicted_Revenue || 0
      );

      const lowerEstimate = Number(
        item.Lower_Estimate || 0
      );

      const upperEstimate = Number(
        item.Upper_Estimate || 0
      );

      const intervalWidth = Number(
        item.Interval_Width ||
        upperEstimate - lowerEstimate
      );

      const difference = revenue - averageRevenue;

      const contribution =
        totalRevenue > 0
          ? (revenue / totalRevenue) * 100
          : 0;

      const revenueLevel =
        revenue > averageRevenue
          ? "Above Average"
          : revenue < averageRevenue
            ? "Below Average"
            : "At Average";

      return {
        ...item,

        day: index + 1,

        revenue,
        lowerEstimate,
        upperEstimate,
        intervalWidth,

        difference,
        contribution,
        revenueLevel,
      };
    });

  }, [
    forecast,
    averageRevenue,
    totalRevenue,
  ]);


  // =====================================
  // SEARCH AND SORT
  // =====================================

  const filteredForecast = useMemo(() => {
    const search = searchDate.trim().toLowerCase();

    const rows = dailyForecast.filter((item) => {
      const dateText = formatDate(item.Date).toLowerCase();

      const rawDate = String(
        item.Date || ""
      ).toLowerCase();

      return (
        !search ||
        dateText.includes(search) ||
        rawDate.includes(search) ||
        `day ${item.day}`.includes(search)
      );
    });

    return [...rows].sort((a, b) => {
      let result = 0;

      if (sortBy === "revenue") {
        result = a.revenue - b.revenue;

      } else if (sortBy === "contribution") {
        result = a.contribution - b.contribution;

      } else {
        result =
          new Date(a.Date).getTime() -
          new Date(b.Date).getTime();
      }

      return sortDirection === "asc"
        ? result
        : -result;
    });

  }, [
    dailyForecast,
    searchDate,
    sortBy,
    sortDirection,
  ]);


  // =====================================
  // TABLE SORTING
  // =====================================

  const handleSort = (field) => {
    if (sortBy === field) {
      setSortDirection((previous) =>
        previous === "asc" ? "desc" : "asc"
      );

    } else {
      setSortBy(field);

      setSortDirection(
        field === "date" ? "asc" : "desc"
      );
    }
  };


  const getSortIcon = (field) => {
    if (sortBy !== field) {
      return <ArrowUpDown size={14} />;
    }

    return sortDirection === "asc"
      ? <ArrowUp size={14} />
      : <ArrowDown size={14} />;
  };


  // =====================================
  // DOWNLOAD FORECAST CSV
  // =====================================

  const downloadForecastCSV = () => {
    if (!filteredForecast.length) return;

    const headers = [
      "Day",
      "Date",
      "Predicted Revenue (INR)",
      "Lower Estimate (INR)",
      "Upper Estimate (INR)",
      "Interval Width (INR)",
      "Difference from Average (INR)",
      "Revenue Contribution (%)",
      "Revenue Level",
    ];

    const rows = filteredForecast.map((item) => [
      item.day,
      item.Date,

      toINR(item.revenue).toFixed(2),

      toINR(item.lowerEstimate).toFixed(2),

      toINR(item.upperEstimate).toFixed(2),

      toINR(item.intervalWidth).toFixed(2),

      toINR(item.difference).toFixed(2),

      item.contribution.toFixed(2),

      item.revenueLevel,
    ]);

    const csvContent = [
      headers.join(","),

      ...rows.map((row) =>
        row
          .map((value) =>
            `"${String(value).replace(/"/g, '""')}"`
          )
          .join(",")
      ),
    ].join("\n");

    const blob = new Blob(
      ["\uFEFF" + csvContent],
      {
        type: "text/csv;charset=utf-8;",
      }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download =
      "InsightIQ_Daily_Sales_Forecast.csv";

    document.body.appendChild(link);

    link.click();

    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  };


  // =====================================
  // RENDER
  // =====================================

  return (
    <div className="predictive-layout">

      <Sidebar />

      <main className="predictive-page">

        {/* HEADER */}

        <header className="predictive-header">

          <div>
            <p className="predictive-eyebrow">
              WORKSPACE / PREDICTIVE ANALYTICS
            </p>

            <h1>Sales Forecast</h1>

            <p>
              Understand future sales performance using
              historical data and machine learning.
            </p>
          </div>

          <button
            className="predictive-refresh-btn"
            onClick={fetchData}
            disabled={loading}
          >
            <RefreshCw
              size={16}
              className={
                loading ? "predictive-spin" : ""
              }
            />

            {loading
              ? "Refreshing..."
              : "Refresh Data"}
          </button>

        </header>


        {/* LOADING */}

        {loading && (
          <div className="predictive-message">

            <RefreshCw
              size={25}
              className="predictive-spin"
            />

            <h3>Preparing your sales forecast</h3>

            <p>
              Loading forecast results and model evaluation.
            </p>

          </div>
        )}


        {/* ERROR */}

        {!loading && error && (
          <div className="predictive-error">

            <Info size={22} />

            <div>
              <h3>Unable to load prediction data</h3>

              <p>{error}</p>

              <button onClick={fetchData}>
                Try Again
              </button>
            </div>

          </div>
        )}


        {!loading && !error && (
          <>

            {/* INTRODUCTION */}

            <section className="predictive-intro">

              <div className="predictive-intro-icon">
                <BrainCircuit size={30} />
              </div>

              <div>
                <span>YOUR BUSINESS AT A GLANCE</span>

                <h2>
                  What could your sales look like next?
                </h2>

                <p>
                  This page uses a machine learning model
                  trained on historical sales patterns to
                  estimate revenue for the next 7 days.
                </p>
              </div>

              <div className="predictive-model-status">
                <CheckCircle2 size={16} />

                <span>
                  {metrics?.model_name ||
                    "ML Forecast Model"}
                </span>
              </div>

            </section>


            {/* CURRENCY INFORMATION */}

            <div className="predictive-explanation">

              <Info size={18} />

              <p>
                <strong>Currency:</strong> Monetary values
                are displayed in INR. Original dataset values
                are converted from GBP using the configured
                rate of ₹{GBP_TO_INR.toFixed(4)} per GBP.
                This is a fixed display conversion, not a live
                exchange rate.
              </p>

            </div>


            {/* FORECAST SUMMARY */}

            <section className="predictive-section">

              <div className="predictive-section-heading">

                <div>
                  <span className="predictive-kicker">
                    BUSINESS OVERVIEW
                  </span>

                  <h2>Your Sales Forecast</h2>

                  <p>
                    A quick summary of expected sales
                    during the next 7 days.
                  </p>
                </div>

              </div>


              <div className="prediction-cards">

                {/* TOTAL REVENUE */}

                <article className="prediction-card">

                  <div className="prediction-card-top">

                    <div className="prediction-card-icon purple">
                      <IndianRupee size={21} />
                    </div>

                    <span className="prediction-card-tag">
                      7 DAYS
                    </span>

                  </div>

                  <span>Total Predicted Revenue</span>

                  <h2>
                    {formatCurrency(totalRevenue)}
                  </h2>

                  <small>
                    Expected revenue across all forecast days
                  </small>

                </article>


                {/* AVERAGE REVENUE */}

                <article className="prediction-card">

                  <div className="prediction-card-top">

                    <div className="prediction-card-icon blue">
                      <CalendarDays size={21} />
                    </div>

                    <span className="prediction-card-tag">
                      DAILY
                    </span>

                  </div>

                  <span>Average Daily Revenue</span>

                  <h2>
                    {formatCurrency(averageRevenue)}
                  </h2>

                  <small>
                    Average predicted revenue per day
                  </small>

                </article>


                {/* HIGHEST REVENUE */}

                <article className="prediction-card">

                  <div className="prediction-card-top">

                    <div className="prediction-card-icon green">
                      <TrendingUp size={21} />
                    </div>

                    <span className="prediction-card-tag">
                      HIGHEST
                    </span>

                  </div>

                  <span>Highest Predicted Revenue</span>

                  <h2>
                    {formatCurrency(highestRevenue)}
                  </h2>

                  <small>
                    Highest daily forecast value
                  </small>

                </article>

              </div>

            </section>


            {/* FUTURE FORECAST CHART */}

            <section className="prediction-chart-section">

              <div className="prediction-section-heading">

                <div>
                  <span className="predictive-kicker">
                    FUTURE PERFORMANCE
                  </span>

                  <h2>7-Day Sales Forecast</h2>

                  <p>
                    Compare predicted revenue with the
                    historical-error-based lower and upper estimates.
                  </p>
                </div>

                <span className="forecast-badge">
                  <ChartNoAxesCombined size={15} />
                  ML Forecast
                </span>

              </div>


              {forecast.length > 0 ? (

                <div className="prediction-chart">

                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                  >

                    <AreaChart
                      data={forecast}
                      margin={{
                        top: 15,
                        right: 20,
                        left: 10,
                        bottom: 5,
                      }}
                    >

                      <defs>

                        <linearGradient
                          id="forecastGradient"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >

                          <stop
                            offset="5%"
                            stopColor="#7161e8"
                            stopOpacity={0.3}
                          />

                          <stop
                            offset="95%"
                            stopColor="#7161e8"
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
                        tick={{ fontSize: 11 }}
                      />


                      <YAxis
                        tickFormatter={formatAxisCurrency}
                        tick={{ fontSize: 11 }}
                      />


                      <Tooltip
                        labelFormatter={formatDate}
                        formatter={(value, name) => [
                          formatCurrency(value),
                          name,
                        ]}
                      />


                      <Legend />


                      {/* UPPER ESTIMATE */}

                      <Area
                        type="monotone"
                        dataKey="Upper_Estimate"
                        name="Upper Estimate"
                        stroke="#9b91d9"
                        strokeWidth={2}
                        strokeDasharray="5 5"
                        fill="none"
                        connectNulls
                      />


                      {/* LOWER ESTIMATE */}

                      <Area
                        type="monotone"
                        dataKey="Lower_Estimate"
                        name="Lower Estimate"
                        stroke="#9b91d9"
                        strokeWidth={2}
                        strokeDasharray="5 5"
                        fill="none"
                        connectNulls
                      />


                      {/* MAIN PREDICTION */}

                      <Area
                        type="monotone"
                        dataKey="Predicted_Revenue"
                        name="Predicted Revenue"
                        stroke="#7161e8"
                        strokeWidth={3}
                        fill="url(#forecastGradient)"
                      />

                    </AreaChart>

                  </ResponsiveContainer>

                </div>

              ) : (

                <p className="predictive-empty">
                  No forecast records available.
                </p>

              )}


              <div className="predictive-explanation">

                <Info size={18} />

                <p>
                  <strong>How to understand this chart:</strong>
                  The main line represents predicted revenue.
                  The upper and lower lines show an empirical
                  historical-error range. These are estimates,
                  not guaranteed future limits.
                </p>

              </div>

            </section>


            {/* PREDICTION RANGE SUMMARY */}

            <section className="prediction-evaluation">

              <div className="prediction-section-heading">

                <div>
                  <span className="predictive-kicker">
                    PREDICTION UNCERTAINTY
                  </span>

                  <h2>Estimated Revenue Range</h2>

                  <p>
                    Understand the range around the total
                    seven-day revenue forecast.
                  </p>
                </div>

                <span className="forecast-badge">
                  {metrics?.prediction_interval_coverage != null
                    ? `${(
                        Number(
                          metrics.prediction_interval_coverage
                        ) * 100
                      ).toFixed(0)}% Nominal Coverage`
                    : "Empirical Range"}
                </span>

              </div>


              <div className="prediction-cards">

                <article className="prediction-card">

                  <div className="prediction-card-icon green">
                    <TrendingUp size={21} />
                  </div>

                  <span>Total Lower Estimate</span>

                  <h2>
                    {formatCurrency(totalLowerEstimate)}
                  </h2>

                  <small>
                    Sum of daily lower estimates
                  </small>

                </article>


                <article className="prediction-card">

                  <div className="prediction-card-icon purple">
                    <Target size={21} />
                  </div>

                  <span>Total Predicted Revenue</span>

                  <h2>
                    {formatCurrency(totalRevenue)}
                  </h2>

                  <small>
                    Sum of daily point predictions
                  </small>

                </article>


                <article className="prediction-card">

                  <div className="prediction-card-icon blue">
                    <Activity size={21} />
                  </div>

                  <span>Total Upper Estimate</span>

                  <h2>
                    {formatCurrency(totalUpperEstimate)}
                  </h2>

                  <small>
                    Sum of daily upper estimates
                  </small>

                </article>

              </div>


              <div className="evaluation-note">

                <Info size={20} />

                <div>
                  <strong>Understanding prediction uncertainty</strong>

                  <p>
                    These estimates use historical absolute
                    errors from walk-forward validation.
                    They describe an empirical error range,
                    not a guarantee that future revenue will
                    fall inside the range.
                  </p>

                  <p>
                    The same historical error margin is applied
                    to each forecast day. The total lower and
                    upper estimates are sums of the daily estimates.
                  </p>

                </div>

              </div>

            </section>


            {/* MODEL EVALUATION */}

            <section className="prediction-evaluation">

              <div className="prediction-section-heading">

                <div>
                  <span className="predictive-kicker">
                    MODEL PERFORMANCE
                  </span>

                  <h2>How reliable is the model?</h2>

                  <p>
                    Compare Random Forest performance against a
                    seasonal-naive baseline using historical
                    validation data.
                  </p>
                </div>

                <span className="forecast-badge">
                  {metrics?.validation_folds ?? 0}
                  {" "}Validation Folds
                </span>

              </div>


              <div className="prediction-cards evaluation-cards">

                {/* RANDOM FOREST MAE */}

                <article className="prediction-card">

                  <div className="prediction-card-icon purple">
                    <Target size={21} />
                  </div>

                  <span>Random Forest MAE</span>

                  <h2>
                    {metrics?.mae != null
                      ? formatCurrency(metrics.mae)
                      : "N/A"}
                  </h2>

                  <small>
                    Average absolute prediction error
                  </small>

                  <div className="predictive-metric-help">
                    Lower MAE means predictions are closer
                    to actual revenue.
                  </div>

                </article>


                {/* RANDOM FOREST WAPE */}

                <article className="prediction-card">

                  <div className="prediction-card-icon blue">
                    <Activity size={21} />
                  </div>

                  <span>Random Forest WAPE</span>

                  <h2>
                    {metrics?.wape != null
                      ? `${Number(metrics.wape).toFixed(2)}%`
                      : "N/A"}
                  </h2>

                  <small>
                    Weighted absolute percentage error
                  </small>

                  <div className="predictive-metric-help">
                    Lower WAPE generally indicates better
                    forecast accuracy.
                  </div>

                </article>


                {/* BASELINE MAE */}

                <article className="prediction-card">

                  <div className="prediction-card-icon green">
                    <Target size={21} />
                  </div>

                  <span>Baseline MAE</span>

                  <h2>
                    {metrics?.baseline_mae != null
                      ? formatCurrency(metrics.baseline_mae)
                      : "N/A"}
                  </h2>

                  <small>
                    Seasonal-naive model error
                  </small>

                </article>


                {/* BASELINE WAPE */}

                <article className="prediction-card">

                  <div className="prediction-card-icon blue">
                    <Percent size={21} />
                  </div>

                  <span>Baseline WAPE</span>

                  <h2>
                    {metrics?.baseline_wape != null
                      ? `${Number(metrics.baseline_wape).toFixed(2)}%`
                      : "N/A"}
                  </h2>

                  <small>
                    Baseline percentage error
                  </small>

                </article>

              </div>


              {/* MODEL COMPARISON */}

              <div className="evaluation-note">

                <Info size={20} />

                <div>

                  <strong>Model comparison</strong>

                  <p>
                    {metrics?.mae != null &&
                    metrics?.baseline_mae != null ? (

                      Number(metrics.mae) <
                      Number(metrics.baseline_mae) ? (

                        "Random Forest achieved a lower MAE than the seasonal-naive baseline on the validation data."

                      ) : Number(metrics.mae) >
                        Number(metrics.baseline_mae) ? (

                        "The seasonal-naive baseline achieved a lower MAE than Random Forest on the validation data."

                      ) : (

                        "Random Forest and the seasonal-naive baseline achieved equal MAE."

                      )

                    ) : (

                      "Baseline comparison data is not available."

                    )}
                  </p>


                  <p>
                    MAE improvement:{" "}

                    <strong>
                      {metrics?.mae_improvement_percent != null
                        ? `${Number(
                            metrics.mae_improvement_percent
                          ).toFixed(2)}%`
                        : "N/A"}
                    </strong>
                  </p>


                  <p>
                    Validation method: Walk-forward validation
                    across{" "}
                    {metrics?.validation_folds ?? "N/A"}
                    {" "}folds and{" "}
                    {metrics?.validation_days ?? "N/A"}
                    {" "}validation days.
                  </p>

                </div>

              </div>


              <div className="evaluation-note">

                <Info size={18} />

                <p>
                  Evaluation metrics describe historical
                  validation performance. They do not
                  guarantee future forecasting accuracy.
                </p>

              </div>

            </section>


            {/* ACTUAL VS PREDICTED */}

            <section className="prediction-chart-section">

              <div className="prediction-section-heading">

                <div>
                  <span className="predictive-kicker">
                    HISTORICAL VALIDATION
                  </span>

                  <h2>Actual vs Predicted Revenue</h2>

                  <p>
                    Compare real historical revenue with
                    the revenue predicted by the model.
                  </p>
                </div>

                <span className="forecast-badge">
                  {comparison.length} Records
                </span>

              </div>


              {comparison.length > 0 ? (

                <div className="prediction-chart">

                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                  >

                    <LineChart
                      data={comparison}
                      margin={{
                        top: 15,
                        right: 20,
                        left: 10,
                        bottom: 5,
                      }}
                    >

                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                      />


                      <XAxis
                        dataKey="Date"
                        tickFormatter={formatDate}
                        tick={{ fontSize: 10 }}
                        interval="preserveStartEnd"
                      />


                      <YAxis
                        tickFormatter={formatAxisCurrency}
                        tick={{ fontSize: 11 }}
                      />


                      <Tooltip
                        labelFormatter={formatDate}
                        formatter={(value, name) => [
                          formatCurrency(value),

                          name === "Actual_Revenue"
                            ? "Actual Revenue"
                            : "Predicted Revenue",
                        ]}
                      />


                      <Legend
                        formatter={(value) =>
                          value === "Actual_Revenue"
                            ? "Actual Revenue"
                            : "Predicted Revenue"
                        }
                      />


                      <Line
                        type="monotone"
                        dataKey="Actual_Revenue"
                        stroke="#16a36a"
                        strokeWidth={2.5}
                        dot={false}
                      />


                      <Line
                        type="monotone"
                        dataKey="Predicted_Revenue"
                        stroke="#7161e8"
                        strokeWidth={2.5}
                        dot={false}
                      />

                    </LineChart>

                  </ResponsiveContainer>

                </div>

              ) : (

                <p className="predictive-empty">
                  No historical comparison records available.
                </p>

              )}


              <div className="predictive-explanation">

                <Info size={18} />

                <p>
                  <strong>How to understand this chart:</strong>
                  When the two lines are closer together,
                  predicted revenue is closer to actual revenue.
                  Larger gaps indicate larger prediction errors.
                </p>

              </div>

            </section>


            {/* DAILY FORECAST DETAILS */}

            <section className="prediction-table-section daily-forecast-section">

              <div className="daily-forecast-header">

                <div>
                  <span className="predictive-kicker">
                    DAILY PERFORMANCE REPORT
                  </span>

                  <h2>Daily Forecast Details</h2>

                  <p>
                    Explore, compare, sort and export
                    your predicted daily sales.
                  </p>
                </div>


                <button
                  className="daily-export-btn"
                  onClick={downloadForecastCSV}
                  disabled={!filteredForecast.length}
                >
                  <Download size={16} />
                  Export CSV
                </button>

              </div>


              {/* DAILY SUMMARY */}

              <div className="daily-summary-grid">

                <div className="daily-summary-card">

                  <span>Total Forecast Days</span>

                  <strong>
                    {dailyForecast.length}
                  </strong>

                  <small>Available records</small>

                </div>


                <div className="daily-summary-card">

                  <span>Highest Daily Revenue</span>

                  <strong>
                    {formatCurrency(highestRevenue)}
                  </strong>

                  <small>Maximum predicted value</small>

                </div>


                <div className="daily-summary-card">

                  <span>Average Daily Revenue</span>

                  <strong>
                    {formatCurrency(averageRevenue)}
                  </strong>

                  <small>Across forecast period</small>

                </div>

              </div>


              {/* TABLE CONTROLS */}

              <div className="daily-table-toolbar">

                <div className="daily-search-box">

                  <Search size={17} />

                  <input
                    type="text"
                    placeholder="Search date or day..."
                    value={searchDate}
                    onChange={(event) =>
                      setSearchDate(event.target.value)
                    }
                  />


                  {searchDate && (
                    <button
                      type="button"
                      onClick={() => setSearchDate("")}
                      aria-label="Clear search"
                    >
                      ×
                    </button>
                  )}

                </div>


                <div className="daily-sort-controls">

                  <span>Sort by:</span>


                  <button
                    className={
                      sortBy === "date" ? "active" : ""
                    }
                    onClick={() => handleSort("date")}
                  >
                    Date
                    {getSortIcon("date")}
                  </button>


                  <button
                    className={
                      sortBy === "revenue" ? "active" : ""
                    }
                    onClick={() => handleSort("revenue")}
                  >
                    Revenue
                    {getSortIcon("revenue")}
                  </button>


                  <button
                    className={
                      sortBy === "contribution" ? "active" : ""
                    }
                    onClick={() => handleSort("contribution")}
                  >
                    Share
                    {getSortIcon("contribution")}
                  </button>

                </div>

              </div>


              {/* DATA TABLE */}

              <div className="prediction-table-wrapper">

                <table className="prediction-table daily-forecast-table">

                  <thead>

                    <tr>

                      <th>Day</th>

                      <th>Forecast Date</th>

                      <th>Predicted Revenue</th>

                      <th>Lower Estimate</th>

                      <th>Upper Estimate</th>

                      <th>Vs Average</th>

                      <th>Contribution</th>

                      <th>Revenue Level</th>

                    </tr>

                  </thead>


                  <tbody>

                    {filteredForecast.map((item) => {

                      const percentage =
                        highestRevenue > 0
                          ? (item.revenue / highestRevenue) * 100
                          : 0;

                      return (

                        <tr
                          key={`${item.Date}-${item.day}`}
                        >

                          {/* DAY */}

                          <td>

                            <span className="daily-day-number">
                              {String(item.day).padStart(2, "0")}
                            </span>

                          </td>


                          {/* DATE */}

                          <td>

                            <strong>
                              {formatDate(item.Date)}
                            </strong>

                          </td>


                          {/* PREDICTED REVENUE */}

                          <td>

                            <div className="daily-revenue-cell">

                              <strong>
                                {formatCurrency(item.revenue)}
                              </strong>

                              <div className="daily-revenue-track">

                                <div
                                  className="daily-revenue-fill"
                                  style={{
                                    width: `${percentage}%`,
                                  }}
                                />

                              </div>

                            </div>

                          </td>


                          {/* LOWER ESTIMATE */}

                          <td>
                            {formatCurrency(
                              item.lowerEstimate
                            )}
                          </td>


                          {/* UPPER ESTIMATE */}

                          <td>
                            {formatCurrency(
                              item.upperEstimate
                            )}
                          </td>


                          {/* VS AVERAGE */}

                          <td>

                            <span
                              className={
                                item.difference > 0
                                  ? "daily-variance positive"
                                  : item.difference < 0
                                    ? "daily-variance negative"
                                    : "daily-variance neutral"
                              }
                            >

                              {item.difference > 0
                                ? "+"
                                : ""}

                              {formatCurrency(
                                item.difference
                              )}

                            </span>

                          </td>


                          {/* CONTRIBUTION */}

                          <td>

                            <div className="daily-contribution">

                              <Percent size={13} />

                              {item.contribution.toFixed(1)}%

                            </div>

                          </td>


                          {/* REVENUE LEVEL */}

                          <td>

                            <span
                              className={`daily-level ${
                                item.difference > 0
                                  ? "above"
                                  : item.difference < 0
                                    ? "below"
                                    : "average"
                              }`}
                            >
                              {item.revenueLevel}
                            </span>

                          </td>

                        </tr>

                      );

                    })}


                    {filteredForecast.length === 0 && (

                      <tr>

                        <td colSpan="8">

                          <div className="daily-empty-state">

                            <Search size={24} />

                            <strong>
                              No matching forecast found
                            </strong>

                            <span>
                              Try another date or clear your search.
                            </span>

                          </div>

                        </td>

                      </tr>

                    )}

                  </tbody>

                </table>

              </div>


              {/* TABLE FOOTER */}

              <div className="daily-table-footer">

                <span>
                  Showing {filteredForecast.length} of{" "}
                  {dailyForecast.length} forecast records
                </span>


                <button
                  onClick={() => {
                    setSearchDate("");
                    setSortBy("date");
                    setSortDirection("asc");
                  }}
                >
                  Reset filters
                </button>

              </div>


              <div className="predictive-explanation">

                <Info size={18} />

                <p>
                  <strong>How to read this table:</strong>
                  Vs Average compares each day's forecast
                  with the average daily forecast. Contribution
                  shows that day's percentage of total forecast
                  revenue. Lower and upper estimates represent
                  an empirical historical-error range.
                </p>

              </div>

            </section>


            {/* METHODOLOGY */}

            <section className="predictive-methodology">

              <div className="predictive-methodology-heading">

                <div className="predictive-methodology-icon">
                  <BrainCircuit size={23} />
                </div>

                <div>

                  <span className="predictive-kicker">
                    UNDERSTANDING THE PROCESS
                  </span>

                  <h2>
                    How does sales forecasting work?
                  </h2>

                  <p>
                    A simple explanation of the machine
                    learning process used in this analysis.
                  </p>

                </div>

              </div>


              <div className="predictive-steps">

                {/* STEP 1 */}

                <article>

                  <span>01</span>

                  <BarChart3 size={21} />

                  <h3>Historical Data</h3>

                  <p>
                    The model uses previous daily sales
                    revenue as input data.
                  </p>

                </article>


                {/* STEP 2 */}

                <article>

                  <span>02</span>

                  <Activity size={21} />

                  <h3>Feature Engineering</h3>

                  <p>
                    Calendar information and previous
                    sales patterns are prepared as features.
                  </p>

                </article>


                {/* STEP 3 */}

                <article>

                  <span>03</span>

                  <BrainCircuit size={21} />

                  <h3>Machine Learning</h3>

                  <p>
                    A Random Forest model learns patterns
                    from historical sales data.
                  </p>

                </article>


                {/* STEP 4 */}

                <article>

                  <span>04</span>

                  <TrendingUp size={21} />

                  <h3>Future Prediction</h3>

                  <p>
                    The trained model estimates revenue
                    for the next seven days.
                  </p>

                </article>

              </div>

            </section>


            {/* FOOTER */}

            <footer className="predictive-footer">

              <span>
                InsightIQ · Predictive Analytics
              </span>

              <span>
                Data-driven insights for better decisions.
              </span>

            </footer>

          </>
        )}

      </main>

    </div>
  );
}

export default PredictiveAnalytics;