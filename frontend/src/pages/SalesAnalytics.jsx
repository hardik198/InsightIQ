import { useEffect, useMemo, useState } from "react";

import {
  Search,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Wallet,
  ReceiptText,
  TrendingUp,
  Activity,
  Sparkles,
  Download,
  Menu,
  Globe,
  Package,
  BarChart3,
  CircleDollarSign,
  Database,
  RotateCcw,
  ArrowUpRight
} from "lucide-react";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from "recharts";

import Sidebar from "../components/Sidebar";
import api from "../services/api";

import "./SalesAnalytics.css";

// Currency formatter shared by the page and chart tooltip
const formatCurrency = (value) => {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 2
  }).format(Number(value) || 0);
};

// Custom tooltip declared outside the main component
function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) {
    return null;
  }

  return (
    <div className="sales-chart-tooltip">
      <p>{label}</p>

      <strong>
        {formatCurrency(payload[0].value)}
      </strong>
    </div>
  );
}

function SalesAnalytics() {
  const [monthlySales, setMonthlySales] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [countryPerformance, setCountryPerformance] = useState([]);

  const [loading, setLoading] = useState(true);
  const [advancedLoading, setAdvancedLoading] = useState(true);

  const [error, setError] = useState("");
  const [advancedError, setAdvancedError] = useState("");

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [sortOrder, setSortOrder] = useState("newest");

  const [currentPage, setCurrentPage] = useState(1);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const pageSize = 8;

  // =====================================
  // FORMAT MONTH
  // =====================================

  const formatMonth = (month) => {
    if (!month) return "N/A";

    const date = new Date(`${month}-01T12:00:00`);

    return date.toLocaleDateString("en-GB", {
      month: "short",
      year: "numeric"
    });
  };

  // =====================================
  // FETCH MONTHLY SALES
  // =====================================

  const fetchSalesData = async () => {
    try {
      const response = await api.get(
        "/sales/monthly-revenue"
      );

      setMonthlySales(
        response.data.monthly_sales || []
      );

      setError("");

    } catch (err) {
      console.error("Monthly Sales Error:", err);

      setError(
        "Unable to load monthly sales data."
      );

    } finally {
      setLoading(false);
    }
  };

  // =====================================
  // FETCH ADVANCED SALES DATA
  // =====================================

  const fetchAdvancedSalesData = async () => {
    try {
      const [
        productsResponse,
        countriesResponse
      ] = await Promise.all([
        api.get("/sales/top-products?limit=10"),
        api.get("/sales/country-performance?limit=10")
      ]);

      setTopProducts(
        productsResponse.data.top_products || []
      );

      setCountryPerformance(
        countriesResponse.data.country_performance || []
      );

      setAdvancedError("");

    } catch (err) {
      console.error("Advanced Sales Error:", err);

      setAdvancedError(
        "Unable to load product and country analytics."
      );

    } finally {
      setAdvancedLoading(false);
    }
  };

  // =====================================
  // LOAD DATA
  // =====================================

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchSalesData();
      fetchAdvancedSalesData();
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, []);

  // =====================================
  // FILTER MONTHLY SALES
  // =====================================

  const filteredSales = useMemo(() => {
    let result = [...monthlySales];

    if (startDate) {
      const startMonth = startDate.slice(0, 7);

      result = result.filter(
        item => item.month >= startMonth
      );
    }

    if (endDate) {
      const endMonth = endDate.slice(0, 7);

      result = result.filter(
        item => item.month <= endMonth
      );
    }

    if (searchTerm.trim()) {
      result = result.filter(item =>
        formatMonth(item.month)
          .toLowerCase()
          .includes(searchTerm.toLowerCase())
      );
    }

    result.sort((a, b) => {
      if (sortOrder === "newest") {
        return b.month.localeCompare(a.month);
      }

      if (sortOrder === "oldest") {
        return a.month.localeCompare(b.month);
      }

      if (sortOrder === "highest") {
        return Number(b.revenue) - Number(a.revenue);
      }

      return Number(a.revenue) - Number(b.revenue);
    });

    return result;

  }, [
    monthlySales,
    startDate,
    endDate,
    searchTerm,
    sortOrder
  ]);

  // =====================================
  // KPI CALCULATIONS
  // =====================================

  const totalRevenue = filteredSales.reduce(
    (sum, item) =>
      sum + Number(item.revenue || 0),
    0
  );

  const totalOrders = filteredSales.reduce(
    (sum, item) =>
      sum + Number(item.orders || 0),
    0
  );

  const averageRevenue =
    filteredSales.length > 0
      ? totalRevenue / filteredSales.length
      : 0;

  const averageOrderValue =
    totalOrders > 0
      ? totalRevenue / totalOrders
      : 0;

  // =====================================
  // BEST AND LOWEST MONTH
  // =====================================

  const highestMonth = filteredSales.length
    ? filteredSales.reduce((max, item) =>
        Number(item.revenue) > Number(max.revenue)
          ? item
          : max
      )
    : null;

  const lowestMonth = filteredSales.length
    ? filteredSales.reduce((min, item) =>
        Number(item.revenue) < Number(min.revenue)
          ? item
          : min
      )
    : null;

  // =====================================
  // CHART DATA
  // =====================================

  const chartData = [...filteredSales]
    .sort((a, b) =>
      a.month.localeCompare(b.month)
    )
    .map(item => ({
      month: formatMonth(item.month),
      revenue: Number(item.revenue || 0)
    }));

  // =====================================
  // PAGINATION
  // =====================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredSales.length / pageSize)
  );

  const paginatedSales = filteredSales.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  // =====================================
  // RESET FILTERS
  // =====================================

  const resetFilters = () => {
    setStartDate("");
    setEndDate("");
    setSearchTerm("");
    setSortOrder("newest");
    setCurrentPage(1);
  };

  // =====================================
  // CSV EXPORT
  // =====================================

  const exportCSV = () => {
    const headers = [
      "Month",
      "Revenue",
      "Orders",
      "Average Order Value"
    ];

    const rows = filteredSales.map(item => [
      item.month,
      item.revenue,
      item.orders,
      item.orders > 0
        ? (
            Number(item.revenue) /
            Number(item.orders)
          ).toFixed(2)
        : 0
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map(row => row.join(","))
    ].join("\n");

    const blob = new Blob(
      [csvContent],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = "InsightIQ_Sales_Report.csv";

    link.click();

    URL.revokeObjectURL(url);
  };

  // =====================================
  // PRODUCT VALUE HELPER
  // =====================================

  const getProductRevenue = (product) => {
    return Number(
      product.revenue ??
      product.total_revenue ??
      product.sales ??
      0
    );
  };

  const getProductName = (product) => {
    return (
      product.product_name ??
      product.name ??
      product.product ??
      "Product"
    );
  };

  // =====================================
  // COUNTRY VALUE HELPER
  // =====================================

  const getCountryRevenue = (country) => {
    return Number(
      country.revenue ??
      country.total_revenue ??
      country.sales ??
      0
    );
  };

  const getCountryName = (country) => {
    return (
      country.country ??
      country.country_name ??
      country.name ??
      "Unknown"
    );
  };

  const maxProductRevenue = Math.max(
    ...topProducts.map(getProductRevenue),
    1
  );

  const maxCountryRevenue = Math.max(
    ...countryPerformance.map(getCountryRevenue),
    1
  );

  // =====================================
  // MAIN RETURN
  // =====================================

  return (
    <div className="sales-dashboard">

      {/* SHARED SIDEBAR */}

      <Sidebar
        mobileMenuOpen={mobileMenuOpen}
        onNavigate={() => setMobileMenuOpen(false)}
      />

      {/* MAIN CONTENT */}

      <main className="sales-main">

        {/* TOP HEADER */}

        <header className="sales-topbar">

          <div className="topbar-left">

            <button
              className="mobile-menu-button"
              onClick={() =>
                setMobileMenuOpen(!mobileMenuOpen)
              }
              aria-label="Toggle menu"
            >
              <Menu size={22} />
            </button>

            <div>
              <div className="breadcrumb">
                Workspace <span>/</span> Sales Analytics
              </div>

              <h2>Sales Intelligence</h2>
            </div>

          </div>

          <div className="topbar-right">

            <div className="connection-status">
              <span></span>
              Data Connected
            </div>

            <div className="topbar-avatar">IQ</div>

          </div>

        </header>

        {/* SALES CONTENT */}

        <div className="sales-content">

          {/* HERO SECTION */}

          <section className="sales-hero">

            <div className="hero-content">

              <div className="hero-eyebrow">
                <Sparkles size={14} />
                INSIGHTIQ BUSINESS INTELLIGENCE
              </div>

              <h1>
                Understand Your
                <br />
                <span>Sales Performance</span>
              </h1>

              <p>
                Explore your sales performance, discover
                business opportunities and make smarter
                decisions using your sales data.
              </p>

              <div className="hero-meta">

                <span>
                  <Activity size={15} />
                  Real-time Analytics
                </span>

                <span>
                  <Database size={15} />
                  Data Driven Insights
                </span>

                <span>
                  <TrendingUp size={15} />
                  Performance Tracking
                </span>

              </div>

            </div>

            <div className="hero-visual">

              <div className="hero-circle circle-one"></div>
              <div className="hero-circle circle-two"></div>

              <div className="hero-icon">
                <BarChart3 size={48} />
              </div>

              <div className="hero-floating-card">

                <TrendingUp size={20} />

                <div>
                  <span>Sales Overview</span>
                  <strong>Business Growth</strong>
                </div>

              </div>

            </div>

          </section>

          {/* FILTER TOOLBAR */}

          <section className="sales-toolbar">

            <div className="toolbar-heading">

              <div className="toolbar-icon">
                <CalendarDays size={20} />
              </div>

              <div>
                <h3>Filter Sales Data</h3>
                <p>Select date range to explore sales</p>
              </div>

            </div>

            <div className="filter-controls">

              <div className="date-input-group">
                <label>START DATE</label>

                <input
                  type="month"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setCurrentPage(1);
                  }}
                />
              </div>

              <div className="date-input-group">
                <label>END DATE</label>

                <input
                  type="month"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setCurrentPage(1);
                  }}
                />
              </div>

              <button
                className="reset-button"
                onClick={resetFilters}
              >
                <RotateCcw size={14} />
                Reset
              </button>

            </div>

          </section>

          {/* ERROR MESSAGE */}

          {error && (
            <div className="chart-message error">
              {error}
            </div>
          )}

          {/* SALES OVERVIEW */}

          <section className="sales-section">

            <div className="section-heading">

              <div>
                <span className="section-eyebrow">
                  PERFORMANCE OVERVIEW
                </span>

                <h2>Sales Overview</h2>

                <p>
                  Key metrics of your business performance
                </p>
              </div>

              <div className="data-period">
                {filteredSales.length} Records
              </div>

            </div>

            {/* KPI CARDS */}

            <div className="sales-kpi-grid">

              <div className="sales-kpi-card">

                <div className="kpi-top">

                  <div className="kpi-icon purple">
                    <Wallet size={21} />
                  </div>

                  <span className="kpi-label">
                    TOTAL REVENUE
                  </span>

                </div>

                <h3>
                  {loading
                    ? "Loading..."
                    : formatCurrency(totalRevenue)}
                </h3>

                <p>
                  <TrendingUp size={14} />
                  Total generated revenue
                </p>

              </div>

              <div className="sales-kpi-card">

                <div className="kpi-top">

                  <div className="kpi-icon blue">
                    <ReceiptText size={21} />
                  </div>

                  <span className="kpi-label">
                    TOTAL ORDERS
                  </span>

                </div>

                <h3>
                  {loading
                    ? "Loading..."
                    : totalOrders.toLocaleString("en-GB")}
                </h3>

                <p>
                  <Activity size={14} />
                  Total customer orders
                </p>

              </div>

              <div className="sales-kpi-card">

                <div className="kpi-top">

                  <div className="kpi-icon green">
                    <CircleDollarSign size={21} />
                  </div>

                  <span className="kpi-label">
                    AVERAGE REVENUE
                  </span>

                </div>

                <h3>
                  {loading
                    ? "Loading..."
                    : formatCurrency(averageRevenue)}
                </h3>

                <p>
                  <TrendingUp size={14} />
                  Average monthly revenue
                </p>

              </div>

              <div className="sales-kpi-card">

                <div className="kpi-top">

                  <div className="kpi-icon orange">
                    <BarChart3 size={21} />
                  </div>

                  <span className="kpi-label">
                    AVERAGE ORDER VALUE
                  </span>

                </div>

                <h3>
                  {loading
                    ? "Loading..."
                    : formatCurrency(averageOrderValue)}
                </h3>

                <p>
                  <ArrowUpRight size={14} />
                  Revenue per order
                </p>

              </div>

            </div>

          </section>

          {/* CHART AND INSIGHTS */}

          <section className="sales-analysis-grid">

            {/* REVENUE CHART */}

            <div className="sales-chart-card">

              <div className="card-heading">

                <div>
                  <h2>Revenue Analytics</h2>

                  <p>
                    Monthly sales revenue performance
                  </p>
                </div>

                <div className="chart-legend">
                  <span></span>
                  Revenue
                </div>

              </div>

              <div className="sales-chart">

                {loading ? (

                  <div className="chart-message">
                    Loading sales chart...
                  </div>

                ) : chartData.length === 0 ? (

                  <div className="chart-message">
                    No sales data available.
                  </div>

                ) : (

                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                  >

                    <BarChart
                      data={chartData}
                      margin={{
                        top: 10,
                        right: 10,
                        left: 5,
                        bottom: 5
                      }}
                    >

                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#edf0f5"
                      />

                      <XAxis
                        dataKey="month"
                        tick={{
                          fill: "#9296a8",
                          fontSize: 10
                        }}
                        axisLine={false}
                        tickLine={false}
                      />

                      <YAxis
                        tick={{
                          fill: "#9296a8",
                          fontSize: 10
                        }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(value) =>
                          `£${Number(value).toLocaleString()}`
                        }
                      />

                      <Tooltip
                        content={<CustomTooltip />}
                      />

                      <Bar
                        dataKey="revenue"
                        fill="#6958e8"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={48}
                      />

                    </BarChart>

                  </ResponsiveContainer>

                )}

              </div>

            </div>

            {/* SALES INSIGHTS */}

            <div className="sales-insights-card">

              <div className="insights-heading">

                <div className="insights-icon">
                  <Sparkles size={20} />
                </div>

                <div>
                  <span>SMART ANALYTICS</span>
                  <h2>Sales Insights</h2>
                </div>

              </div>

              <div className="insight-item">

                <div className="insight-symbol purple">
                  <TrendingUp size={18} />
                </div>

                <div>
                  <span>Highest Revenue Month</span>

                  <strong>
                    {highestMonth
                      ? formatCurrency(highestMonth.revenue)
                      : "N/A"}
                  </strong>

                  <p>
                    {highestMonth
                      ? formatMonth(highestMonth.month)
                      : "No data available"}
                  </p>
                </div>

              </div>

              <div className="insight-item">

                <div className="insight-symbol orange">
                  <Activity size={18} />
                </div>

                <div>
                  <span>Lowest Revenue Month</span>

                  <strong>
                    {lowestMonth
                      ? formatCurrency(lowestMonth.revenue)
                      : "N/A"}
                  </strong>

                  <p>
                    {lowestMonth
                      ? formatMonth(lowestMonth.month)
                      : "No data available"}
                  </p>
                </div>

              </div>

              <div className="insight-item">

                <div className="insight-symbol green">
                  <Wallet size={18} />
                </div>

                <div>
                  <span>Average Order Value</span>

                  <strong>
                    {formatCurrency(averageOrderValue)}
                  </strong>

                  <p>
                    Revenue per customer order
                  </p>
                </div>

              </div>

              <div className="insights-footer">
                <Sparkles size={13} />
                Insights calculated from available sales data
              </div>

            </div>

          </section>

          {/* ADVANCED ANALYTICS */}

          <section className="sales-section">

            <div className="section-heading">

              <div>
                <span className="section-eyebrow">
                  BUSINESS INTELLIGENCE
                </span>

                <h2>Advanced Analytics</h2>

                <p>
                  Understand your products and country performance
                </p>
              </div>

            </div>

            <div className="advanced-sales-grid">

              {/* TOP PRODUCTS */}

              <div className="advanced-card">

                <div className="advanced-card-header">

                  <div>
                    <h2>Top Products</h2>

                    <p>
                      Best performing products by revenue
                    </p>
                  </div>

                  <div className="advanced-icon">
                    <Package size={21} />
                  </div>

                </div>

                {advancedLoading ? (

                  <div className="advanced-message">
                    Loading product analytics...
                  </div>

                ) : topProducts.length === 0 ? (

                  <div className="advanced-message">
                    No product data available.
                  </div>

                ) : (

                  <div className="advanced-list">

                    {topProducts.map((product, index) => {

                      const revenue = getProductRevenue(product);

                      const percentage =
                        (revenue / maxProductRevenue) * 100;

                      return (
                        <div
                          className="product-row"
                          key={product.product_id ?? index}
                        >

                          <div className="product-number">
                            {index + 1}
                          </div>

                          <div className="product-details">

                            <strong title={getProductName(product)}>
                              {getProductName(product)}
                            </strong>

                            <span>
                              Product Performance
                            </span>

                            <div className="product-progress">
                              <div
                                style={{
                                  width: `${percentage}%`
                                }}
                              ></div>
                            </div>

                          </div>

                          <strong className="product-revenue">
                            {formatCurrency(revenue)}
                          </strong>

                        </div>
                      );

                    })}

                  </div>

                )}

              </div>

              {/* COUNTRY PERFORMANCE */}

              <div className="advanced-card">

                <div className="advanced-card-header">

                  <div>
                    <h2>Country Performance</h2>

                    <p>
                      Revenue distribution by country
                    </p>
                  </div>

                  <div className="advanced-icon country-icon">
                    <Globe size={21} />
                  </div>

                </div>

                {advancedLoading ? (

                  <div className="advanced-message">
                    Loading country analytics...
                  </div>

                ) : countryPerformance.length === 0 ? (

                  <div className="advanced-message">
                    No country data available.
                  </div>

                ) : (

                  <div className="advanced-list">

                    {countryPerformance.map((country, index) => {

                      const revenue = getCountryRevenue(country);

                      const percentage =
                        (revenue / maxCountryRevenue) * 100;

                      return (
                        <div
                          className="country-row"
                          key={country.country_id ?? index}
                        >

                          <div className="country-rank">
                            #{index + 1}
                          </div>

                          <div className="country-details">

                            <strong title={getCountryName(country)}>
                              {getCountryName(country)}
                            </strong>

                            <span>
                              Country Revenue
                            </span>

                            <div className="country-progress">
                              <div
                                style={{
                                  width: `${percentage}%`
                                }}
                              ></div>
                            </div>

                          </div>

                          <strong className="country-revenue">
                            {formatCurrency(revenue)}
                          </strong>

                        </div>
                      );

                    })}

                  </div>

                )}

                {advancedError && (
                  <div className="advanced-message error">
                    {advancedError}
                  </div>
                )}

              </div>

            </div>

          </section>

          {/* SALES TABLE */}

          <section className="sales-table-card">

            <div className="table-header">

              <div>
                <span className="section-eyebrow">
                  SALES RECORDS
                </span>

                <h2>Monthly Sales Report</h2>

                <p>
                  Detailed view of monthly sales performance
                </p>
              </div>

              <button
                className="export-button"
                onClick={exportCSV}
                disabled={filteredSales.length === 0}
              >
                <Download size={15} />
                Export CSV
              </button>

            </div>

            {/* TABLE TOOLBAR */}

            <div className="table-toolbar">

              <div className="table-search">

                <Search size={16} />

                <input
                  type="text"
                  placeholder="Search month..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                />

              </div>

              <select
                className="sort-select"
                value={sortOrder}
                onChange={(e) => {
                  setSortOrder(e.target.value);
                  setCurrentPage(1);
                }}
              >

                <option value="newest">
                  Newest First
                </option>

                <option value="oldest">
                  Oldest First
                </option>

                <option value="highest">
                  Highest Revenue
                </option>

                <option value="lowest">
                  Lowest Revenue
                </option>

              </select>

            </div>

            {/* TABLE */}

            <div className="table-responsive">

              <table className="sales-table">

                <thead>
                  <tr>
                    <th>MONTH</th>
                    <th>REVENUE</th>
                    <th>ORDERS</th>
                    <th>AVERAGE ORDER VALUE</th>
                    <th>STATUS</th>
                  </tr>
                </thead>

                <tbody>

                  {loading ? (

                    <tr>
                      <td
                        colSpan="5"
                        className="empty-table"
                      >
                        Loading sales records...
                      </td>
                    </tr>

                  ) : paginatedSales.length === 0 ? (

                    <tr>
                      <td
                        colSpan="5"
                        className="empty-table"
                      >
                        No sales records found.
                      </td>
                    </tr>

                  ) : (

                    paginatedSales.map((item, index) => {

                      const orderValue =
                        Number(item.orders) > 0
                          ? Number(item.revenue) /
                            Number(item.orders)
                          : 0;

                      return (
                        <tr key={item.month || index}>

                          <td>
                            <div className="month-cell">

                              <div className="month-icon">
                                <CalendarDays size={16} />
                              </div>

                              <strong>
                                {formatMonth(item.month)}
                              </strong>

                            </div>
                          </td>

                          <td className="revenue-cell">
                            {formatCurrency(item.revenue)}
                          </td>

                          <td>
                            {Number(item.orders || 0).toLocaleString("en-GB")}
                          </td>

                          <td>
                            {formatCurrency(orderValue)}
                          </td>

                          <td>
                            <span className="record-status">
                              Available
                            </span>
                          </td>

                        </tr>
                      );

                    })

                  )}

                </tbody>

              </table>

            </div>

            {/* PAGINATION */}

            <div className="table-pagination">

              <span>
                Showing{" "}
                {filteredSales.length === 0
                  ? 0
                  : (currentPage - 1) * pageSize + 1}
                {" "}to{" "}
                {Math.min(
                  currentPage * pageSize,
                  filteredSales.length
                )}
                {" "}of {filteredSales.length} records
              </span>

              <div className="pagination-controls">

                <button
                  onClick={() =>
                    setCurrentPage(prev =>
                      Math.max(1, prev - 1)
                    )
                  }
                  disabled={currentPage === 1}
                  aria-label="Previous page"
                >
                  <ChevronLeft size={17} />
                </button>

                <span>
                  Page {currentPage} of {totalPages}
                </span>

                <button
                  onClick={() =>
                    setCurrentPage(prev =>
                      Math.min(totalPages, prev + 1)
                    )
                  }
                  disabled={currentPage === totalPages}
                  aria-label="Next page"
                >
                  <ChevronRight size={17} />
                </button>

              </div>

            </div>

          </section>

          {/* FOOTER */}

          <footer className="sales-footer">

            <span>
              © 2026 InsightIQ. All rights reserved.
            </span>

            <span>
              Sales Intelligence Dashboard
            </span>

          </footer>

        </div>

      </main>

    </div>
  );
}

export default SalesAnalytics;