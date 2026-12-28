import { useEffect, useState, useCallback } from "react";

import api from "../services/api";
import Sidebar from "../components/Sidebar";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from "recharts";

import {
  Users,
  ShoppingCart,
  TrendingUp,
  BarChart3,
  Bell,
  Search,
  Activity,
  RefreshCw,
  ArrowUpRight,
  Database,
  Clock3
} from "lucide-react";

import "../App.css";

const PIE_COLORS = [
  "#6558e8",
  "#16a085",
  "#3498db",
  "#f39c12",
  "#e74c3c"
];

function Overview() {
  const [kpis, setKpis] = useState(null);

  const [monthlySales, setMonthlySales] = useState([]);
  const [salesError, setSalesError] = useState("");

  const [customerSegments, setCustomerSegments] = useState([]);
  const [customerError, setCustomerError] = useState("");
  const [customerTotal, setCustomerTotal] = useState(0);

  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Fetch dashboard KPIs
  const fetchDashboardData = useCallback(async () => {
    try {
      const response = await api.get("/dashboard/kpis");

      setKpis(response.data);
      setError("");
      setLastUpdated(new Date());

    } catch (err) {
      console.error("Dashboard API Error:", err);
      setError("Backend connection failed.");

    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch monthly revenue
  const fetchMonthlySales = useCallback(async () => {
    try {
      const response = await api.get("/sales/monthly-revenue");

      setMonthlySales(
        response.data.monthly_sales || []
      );

      setSalesError("");

    } catch (err) {
      console.error("Monthly Sales API Error:", err);

      setSalesError(
        "Unable to load monthly sales data."
      );
    }
  }, []);

  // Fetch customer segmentation
  const fetchCustomerSegments = useCallback(async () => {
    try {
      const response = await api.get("/customers/segments");

      const segmentData =
        response.data.customer_segments || {};

      const formattedData = Object.entries(
        segmentData
      ).map(([name, value]) => ({
        name,
        value: Number(value)
      }));

      setCustomerSegments(formattedData);

      setCustomerTotal(
        Number(response.data.total_customers || 0)
      );

      setCustomerError("");

    } catch (err) {
      console.error("Customer API Error:", err);

      setCustomerError(
        "Unable to load customer segments."
      );
    }
  }, []);

  // Load all dashboard data
  const loadAllData = useCallback(async () => {
    setRefreshing(true);

    try {
      await Promise.all([
        fetchDashboardData(),
        fetchMonthlySales(),
        fetchCustomerSegments()
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [
    fetchDashboardData,
    fetchMonthlySales,
    fetchCustomerSegments
  ]);

  // Initial load and automatic refresh
  useEffect(() => {
    loadAllData();

    const interval = setInterval(() => {
      loadAllData();
    }, 30000);

    return () => clearInterval(interval);
  }, [loadAllData]);

  // Currency formatting
  const formatCurrency = (value) => {
    return new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency: "GBP",
      maximumFractionDigits: 0
    }).format(Number(value || 0));
  };

  // Number formatting
  const formatNumber = (value) => {
    return Number(value || 0).toLocaleString("en-GB");
  };

  return (
    <div className="dashboard">

      {/* SAME SHARED SIDEBAR */}
      <Sidebar />

      {/* MAIN CONTENT */}
      <main className="main-content">

        {/* HEADER */}
        <header className="topbar">

          <div className="page-heading">

            <p className="breadcrumb">
              WORKSPACE / OVERVIEW
            </p>

            <h1>Business Overview</h1>

            <p className="subtitle">
              Monitor your business performance in one place.
            </p>

          </div>

          <div className="header-actions">

            <div className="search-box">
              <Search size={17} />

              <input
                type="text"
                placeholder="Search dashboard..."
              />
            </div>

            <button
              className="icon-button"
              type="button"
              aria-label="Notifications"
            >
              <Bell size={19} />
            </button>

            <button
              className="refresh-button"
              type="button"
              onClick={loadAllData}
              disabled={refreshing}
            >
              <RefreshCw size={16} />
              {refreshing ? "Refreshing..." : "Refresh"}
            </button>

          </div>

        </header>

        {/* CONNECTION STATUS */}
        <section className="status-bar">

          <div className="status-left">

            <span
              className={
                kpis
                  ? "status-dot online"
                  : "status-dot offline"
              }
            />

            <span>
              {kpis
                ? "Backend Connected"
                : "Connecting to backend"}
            </span>

            <span className="status-divider">
              |
            </span>

            <Database size={16} />

            <span>Online Retail Dataset</span>

          </div>

          <div className="status-right">

            <Clock3 size={15} />

            <span>
              {lastUpdated
                ? `Updated ${lastUpdated.toLocaleTimeString()}`
                : "Waiting for data"}
            </span>

          </div>

        </section>

        {/* ERROR */}
        {error && (
          <div className="error-box">
            {error} Please check whether FastAPI is running.
          </div>
        )}

        {/* PERFORMANCE HEADING */}
        <section className="section-heading">

          <div>
            <h2>Performance Overview</h2>
            <p>Your key business metrics</p>
          </div>

          <span className="live-label">
            <span className="live-dot" />
            LIVE DATA
          </span>

        </section>

        {/* KPI CARDS */}
        <section className="stats-grid">

          {/* REVENUE */}
          <div className="stat-card">

            <div className="stat-top">
              <div className="stat-icon purple">
                <TrendingUp size={21} />
              </div>

              <span className="stat-tag">SALES</span>
            </div>

            <p>Total Revenue</p>

            <h2>
              {loading
                ? "Loading..."
                : kpis
                  ? formatCurrency(kpis.total_revenue)
                  : "--"}
            </h2>

            <div className="stat-footer">
              <span>Positive sales transactions</span>
              <ArrowUpRight size={17} />
            </div>

          </div>

          {/* ORDERS */}
          <div className="stat-card">

            <div className="stat-top">
              <div className="stat-icon blue">
                <ShoppingCart size={21} />
              </div>

              <span className="stat-tag">ORDERS</span>
            </div>

            <p>Total Orders</p>

            <h2>
              {loading
                ? "Loading..."
                : kpis
                  ? formatNumber(kpis.total_orders)
                  : "--"}
            </h2>

            <div className="stat-footer">
              <span>Unique sales invoices</span>
              <ArrowUpRight size={17} />
            </div>

          </div>

          {/* CUSTOMERS */}
          <div className="stat-card">

            <div className="stat-top">
              <div className="stat-icon green">
                <Users size={21} />
              </div>

              <span className="stat-tag">CUSTOMERS</span>
            </div>

            <p>Total Customers</p>

            <h2>
              {loading
                ? "Loading..."
                : kpis
                  ? formatNumber(kpis.total_customers)
                  : "--"}
            </h2>

            <div className="stat-footer">
              <span>Unique customer accounts</span>
              <ArrowUpRight size={17} />
            </div>

          </div>

          {/* AVERAGE ORDER VALUE */}
          <div className="stat-card">

            <div className="stat-top">
              <div className="stat-icon orange">
                <BarChart3 size={21} />
              </div>

              <span className="stat-tag">AVERAGE</span>
            </div>

            <p>Average Order Value</p>

            <h2>
              {loading
                ? "Loading..."
                : kpis
                  ? formatCurrency(kpis.average_order_value)
                  : "--"}
            </h2>

            <div className="stat-footer">
              <span>Revenue per sales invoice</span>
              <ArrowUpRight size={17} />
            </div>

          </div>

        </section>

        {/* LOWER DASHBOARD */}
        <section className="bottom-grid">

          {/* MONTHLY REVENUE */}
          <div className="panel revenue-panel">

            <div className="panel-heading">

              <div>
                <h3>Monthly Revenue Analytics</h3>
                <p>Actual revenue generated each month</p>
              </div>

              <span className="panel-badge">
                Real Dataset
              </span>

            </div>

            {salesError && (
              <p className="error-box">
                {salesError}
              </p>
            )}

            {monthlySales.length > 0 ? (

              <ResponsiveContainer
                width="100%"
                height={320}
              >

                <BarChart data={monthlySales}>

                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11 }}
                  />

                  <YAxis
                    tick={{ fontSize: 11 }}
                  />

                  <Tooltip
                    formatter={(value) => [
                      formatCurrency(value),
                      "Revenue"
                    ]}
                  />

                  <Bar
                    dataKey="revenue"
                    fill="#6558e8"
                    radius={[6, 6, 0, 0]}
                    barSize={35}
                  />

                </BarChart>

              </ResponsiveContainer>

            ) : (

              !salesError && (
                <p className="customer-loading">
                  Loading monthly revenue...
                </p>
              )

            )}

          </div>

          {/* CUSTOMER INTELLIGENCE */}
          <div className="panel customer-panel">

            <div className="panel-heading customer-heading">

              <div>
                <h3>Customer Intelligence</h3>
                <p>Customer distribution by RFM segment</p>
              </div>

              <span className="panel-badge">
                RFM ANALYSIS
              </span>

            </div>

            {customerError && (
              <p className="error-box">
                {customerError}
              </p>
            )}

            {customerSegments.length > 0 ? (

              <div className="customer-content">

                {/* DONUT CHART */}
                <div className="customer-chart">

                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                  >

                    <PieChart>

                      <Pie
                        data={customerSegments}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius="55%"
                        outerRadius="78%"
                        paddingAngle={3}
                        stroke="none"
                      >

                        {customerSegments.map(
                          (segment, index) => (
                            <Cell
                              key={segment.name}
                              fill={
                                PIE_COLORS[
                                  index % PIE_COLORS.length
                                ]
                              }
                            />
                          )
                        )}

                      </Pie>

                      <Tooltip
                        formatter={(value) => [
                          formatNumber(value),
                          "Customers"
                        ]}
                      />

                    </PieChart>

                  </ResponsiveContainer>

                  <div className="donut-center">

                    <strong>
                      {formatNumber(customerTotal)}
                    </strong>

                    <span>Total Customers</span>

                  </div>

                </div>

                {/* SEGMENT DETAILS */}
                <div className="customer-details">

                  {customerSegments.map(
                    (segment, index) => {

                      const percentage =
                        customerTotal > 0
                          ? (segment.value / customerTotal) * 100
                          : 0;

                      return (
                        <div
                          className="segment-item"
                          key={segment.name}
                        >

                          <div className="segment-info">

                            <span
                              className="segment-color"
                              style={{
                                backgroundColor:
                                  PIE_COLORS[
                                    index % PIE_COLORS.length
                                  ]
                              }}
                            />

                            <span className="segment-name">
                              {segment.name}
                            </span>

                            <strong>
                              {percentage.toFixed(1)}%
                            </strong>

                          </div>

                          <div className="segment-bar">

                            <div
                              className="segment-bar-fill"
                              style={{
                                width: `${percentage}%`,
                                backgroundColor:
                                  PIE_COLORS[
                                    index % PIE_COLORS.length
                                  ]
                              }}
                            />

                          </div>

                          <small>
                            {formatNumber(segment.value)} customers
                          </small>

                        </div>
                      );
                    }
                  )}

                </div>

              </div>

            ) : (

              !customerError && (
                <p className="customer-loading">
                  Loading customer segments...
                </p>
              )

            )}

          </div>

          {/* SYSTEM STATUS */}
          <div className="panel system-panel">

            <div className="panel-heading">

              <div>
                <h3>System Status</h3>
                <p>InsightIQ platform connection</p>
              </div>

              <Activity size={20} />

            </div>

            <div className="system-row">

              <div className="system-icon">
                <Database size={18} />
              </div>

              <div className="system-info">
                <h4>Dataset</h4>
                <p>Online Retail CSV</p>
              </div>

              <span
                className={
                  kpis
                    ? "system-status success"
                    : "system-status failed"
                }
              >
                {kpis ? "Connected" : "Offline"}
              </span>

            </div>

            <div className="system-row">

              <div className="system-icon">
                <Activity size={18} />
              </div>

              <div className="system-info">
                <h4>Backend API</h4>
                <p>FastAPI Server</p>
              </div>

              <span
                className={
                  kpis
                    ? "system-status success"
                    : "system-status failed"
                }
              >
                {kpis ? "Running" : "Offline"}
              </span>

            </div>

            <div className="system-row">

              <div className="system-icon">
                <BarChart3 size={18} />
              </div>

              <div className="system-info">
                <h4>Frontend</h4>
                <p>React Application</p>
              </div>

              <span className="system-status success">
                Running
              </span>

            </div>

          </div>

        </section>

        {/* FOOTER */}
        <footer className="dashboard-footer">

          <span>© 2026 InsightIQ</span>

          <span>
            Business Intelligence & Predictive Analytics Platform
          </span>

        </footer>

      </main>

    </div>
  );
}

export default Overview;