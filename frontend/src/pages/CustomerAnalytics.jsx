import { useEffect, useState } from "react";

import {
  Users,
  Repeat,
  UserCheck,
  Wallet,
  TrendingUp,
  RefreshCw,
  ShoppingBag,
  Activity
} from "lucide-react";

import Sidebar from "../components/Sidebar";
import api from "../services/api";

import "./CustomerAnalytics.css";


function CustomerAnalytics() {

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchSummary = async () => {

    try {
      setLoading(true);
      setError("");

      const response = await api.get(
        "/customer-analytics/summary"
      );

      setSummary(response.data);

    } catch (err) {

      console.error(err);

      setError(
        err.response?.data?.detail ||
        "Unable to load customer analytics."
      );

    } finally {
      setLoading(false);
    }

  };

  useEffect(() => {
    fetchSummary();
  }, []);


  const formatNumber = (value) => {
    return new Intl.NumberFormat("en-IN").format(
      Number(value) || 0
    );
  };


  const formatCurrency = (value) => {
    return new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency: "GBP",
      maximumFractionDigits: 2
    }).format(Number(value) || 0);
  };


  const cards = [
    {
      title: "Total Customers",
      value: formatNumber(summary?.total_customers),
      description: "Identified customers",
      icon: Users,
      color: "purple"
    },
    {
      title: "Repeat Customers",
      value: formatNumber(summary?.repeat_customers),
      description: "Customers with multiple orders",
      icon: Repeat,
      color: "blue"
    },
    {
      title: "One-Time Customers",
      value: formatNumber(summary?.one_time_customers),
      description: "Customers with one order",
      icon: UserCheck,
      color: "orange"
    },
    {
      title: "Repeat Purchase Rate",
      value: `${summary?.repeat_purchase_rate ?? 0}%`,
      description: "Repeat purchase percentage",
      icon: TrendingUp,
      color: "green"
    },
    {
      title: "Total Customer Revenue",
      value: formatCurrency(summary?.total_customer_revenue),
      description: "Historical customer revenue",
      icon: Wallet,
      color: "pink"
    },
    {
      title: "Average Customer Value",
      value: formatCurrency(summary?.average_customer_value),
      description: "Historical revenue per customer",
      icon: ShoppingBag,
      color: "cyan"
    }
  ];


  return (

    <div className="customer-analytics-layout">

      <Sidebar />

      <main className="customer-analytics-page">

        <header className="ca-header">

          <div>

            <span className="ca-eyebrow">
              CUSTOMER INTELLIGENCE
            </span>

            <h1>Customer Analytics</h1>

            <p>
              Understand customer value, purchasing behaviour
              and retention performance.
            </p>

          </div>

          <button
            className="ca-refresh-btn"
            onClick={fetchSummary}
            disabled={loading}
          >
            <RefreshCw
              size={17}
              className={loading ? "ca-spin" : ""}
            />
            Refresh Data
          </button>

        </header>


        {loading && (

          <div className="ca-status-card">
            <RefreshCw size={25} className="ca-spin" />
            <p>Loading customer analytics...</p>
          </div>

        )}


        {!loading && error && (

          <div className="ca-error-card">

            <Activity size={30} />

            <h3>Unable to Load Customer Analytics</h3>

            <p>{error}</p>

            <button
              className="ca-retry-btn"
              onClick={fetchSummary}
            >
              Try Again
            </button>

          </div>

        )}


        {!loading && !error && summary && (

          <>

            <section className="ca-section">

              <div className="ca-section-heading">

                <div>
                  <h2>Customer Overview</h2>
                  <p>Key customer performance indicators</p>
                </div>

                <span className="ca-live-badge">
                  <span></span>
                  Live API Data
                </span>

              </div>


              <div className="ca-kpi-grid">

                {cards.map((card) => {

                  const Icon = card.icon;

                  return (

                    <div
                      className="ca-kpi-card"
                      key={card.title}
                    >

                      <div className="ca-kpi-top">

                        <span className="ca-kpi-label">
                          {card.title}
                        </span>

                        <div className={`ca-kpi-icon ${card.color}`}>
                          <Icon size={21} />
                        </div>

                      </div>

                      <div className="ca-kpi-value">
                        {card.value}
                      </div>

                      <div className="ca-kpi-description">
                        {card.description}
                      </div>

                    </div>

                  );

                })}

              </div>

            </section>


            <section className="ca-section">

              <div className="ca-section-heading">
                <div>
                  <h2>Customer Insights</h2>
                  <p>Customer purchasing performance</p>
                </div>
              </div>


              <div className="ca-insights-grid">

                <div className="ca-insight-card">

                  <div className="ca-insight-icon purple">
                    <Users size={22} />
                  </div>

                  <div>
                    <span>Customer Base</span>

                    <h3>
                      {formatNumber(summary.total_customers)}
                    </h3>

                    <p>
                      Customers with valid transaction history
                    </p>
                  </div>

                </div>


                <div className="ca-insight-card">

                  <div className="ca-insight-icon green">
                    <Repeat size={22} />
                  </div>

                  <div>
                    <span>Repeat Purchase</span>

                    <h3>
                      {summary.repeat_purchase_rate}%
                    </h3>

                    <p>
                      Customers who purchased more than once
                    </p>
                  </div>

                </div>


                <div className="ca-insight-card">

                  <div className="ca-insight-icon orange">
                    <Wallet size={22} />
                  </div>

                  <div>
                    <span>Historical Revenue</span>

                    <h3>
                      {formatCurrency(summary.total_customer_revenue)}
                    </h3>

                    <p>
                      Revenue from identified customers
                    </p>
                  </div>

                </div>

              </div>

            </section>


            <section className="ca-information-card">

              <div className="ca-information-icon">
                <Activity size={24} />
              </div>

              <div>
                <h3>Customer Analytics Engine</h3>

                <p>
                  Customer metrics are calculated from actual
                  transaction records using InsightIQ backend APIs.
                </p>
              </div>

            </section>


            <footer className="ca-footer">
              <span>InsightIQ · Customer Analytics</span>
              <span>Currency: GBP</span>
            </footer>

          </>

        )}

      </main>

    </div>

  );

}

export default CustomerAnalytics;