import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  Crown,
  Download,
  Filter,
  Info,
  Layers3,
  Lightbulb,
  RefreshCw,
  Search,
  Sparkles,
  Target,
  UserRound,
  Users,
  ChartPie,
} from "lucide-react";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import Sidebar from "../components/Sidebar";
import api from "../services/api";
import "./CustomerIntelligence.css";

const COLORS = [
  "#5e50e8",
  "#269b82",
  "#e69a42",
  "#438bd1",
  "#d66a7d",
  "#8a91a5",
];

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "groups", label: "Customer groups" },
  { id: "watch", label: "Customers to watch" },
  { id: "predict", label: "Predict a customer" },
  { id: "advanced", label: "Advanced analytics" },
];

const PREDICTION_PRESETS = [
  {
    label: "Champion",
    Recency: "7",
    Frequency: "15",
    Monetary: "18500",
  },
  {
    label: "Regular",
    Recency: "30",
    Frequency: "5",
    Monetary: "4500",
  },
  {
    label: "At Risk",
    Recency: "145",
    Frequency: "2",
    Monetary: "1200",
  },
];

const SEGMENT_HELP = {
  Champions: {
    title: "Your best customers",
    detail:
      "These customers bought recently and purchase frequently. Focus on loyalty and appreciation.",
    action:
      "Reward them with loyalty benefits, early access or exclusive offers.",
  },

  "Recent Customers": {
    title: "New or recently active customers",
    detail:
      "These customers have purchased recently, but may not have built a regular buying habit yet.",
    action:
      "Welcome them and encourage a second purchase with useful follow-up offers.",
  },

  "At Risk": {
    title: "Customers who may need attention",
    detail:
      "These customers have not purchased recently despite having a history of repeat purchases.",
    action:
      "Consider a personal check-in or a relevant return offer.",
  },

  "Loyal Customers": {
    title: "Regular customers",
    detail:
      "These customers have a strong purchase history and are worth keeping engaged.",
    action:
      "Maintain the relationship with relevant recommendations and loyalty rewards.",
  },

  "Lost / Regular Customers": {
    title: "Other or less active customers",
    detail:
      "This group contains customers who do not fit the other RFM rules. Their activity levels can vary.",
    action:
      "Review their purchase history before choosing a campaign.",
  },
};

const toFiniteNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(toFiniteNumber(value));

const number = (value) =>
  toFiniteNumber(value).toLocaleString("en-IN");

const percent = (value) =>
  `${toFiniteNumber(value).toFixed(1)}%`;

/* Reusable loading, error and empty states */
function StateMessage({
  loading,
  error,
  onRetry,
  empty = "No information is available yet.",
}) {
  if (loading) {
    return (
      <div className="ci-state">
        <RefreshCw className="ci-spin" size={20} />
        <strong>Loading customer information</strong>
        <span>This may take a moment.</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="ci-state ci-state-error">
        <AlertCircle size={22} />
        <strong>We couldn't load this information</strong>
        <span>{String(error)}</span>

        {onRetry && (
          <button
            className="ci-button ci-button-light"
            onClick={onRetry}
          >
            Try again
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="ci-state">
      <Info size={20} />
      <span>{empty}</span>
    </div>
  );
}

function CustomerIntelligence() {
  /* API data */
  const [customerData, setCustomerData] = useState(null);
  const [kmeansData, setKmeansData] = useState(null);
  const [anomalyData, setAnomalyData] = useState(null);

  /* Loading states */
  const [loading, setLoading] = useState(true);
  const [kmeansLoading, setKmeansLoading] = useState(true);
  const [anomalyLoading, setAnomalyLoading] = useState(true);

  /* Error states */
  const [error, setError] = useState("");
  const [kmeansError, setKmeansError] = useState("");
  const [anomalyError, setAnomalyError] = useState("");

  /* Navigation */
  const [activeTab, setActiveTab] = useState("overview");

  /* Anomaly search and filtering */
  const [search, setSearch] = useState("");
  const [anomalyFilter, setAnomalyFilter] = useState("All");
  const [anomalyPage, setAnomalyPage] = useState(1);

  /* Prediction form */
  const [form, setForm] = useState({
    Recency: "30",
    Frequency: "5",
    Monetary: "500",
  });

  const [prediction, setPrediction] = useState(null);
  const [predictionError, setPredictionError] = useState("");
  const [predicting, setPredicting] = useState(false);

  const PAGE_SIZE = 8;

  /* ---------------------------------
     API FUNCTIONS
  --------------------------------- */

  const fetchCustomers = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/customers/segments");
      setCustomerData(response.data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Customer summary is temporarily unavailable."
      );
    } finally {
      setLoading(false);
    }
  };

  const fetchKMeans = async () => {
    setKmeansLoading(true);
    setKmeansError("");

    try {
      const response = await api.get(
        "/customers/kmeans-segments"
      );

      setKmeansData(response.data);
    } catch (err) {
      setKmeansError(
        err.response?.data?.detail ||
          "Advanced grouping results are unavailable."
      );
    } finally {
      setKmeansLoading(false);
    }
  };

  const fetchAnomalies = async () => {
    setAnomalyLoading(true);
    setAnomalyError("");

    try {
      const response = await api.get("/anomaly/results");
      setAnomalyData(response.data);
    } catch (err) {
      setAnomalyError(
        err.response?.data?.detail ||
          "Customer activity checks are unavailable."
      );
    } finally {
      setAnomalyLoading(false);
    }
  };

  const refreshAll = () =>
    Promise.all([
      fetchCustomers(),
      fetchKMeans(),
      fetchAnomalies(),
    ]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshAll();
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, []);

  /* ---------------------------------
     DERIVED CUSTOMER DATA
  --------------------------------- */

  const segments = useMemo(() => {
    return Object.entries(
      customerData?.customer_segments || {}
    )
      .map(([name, value]) => ({
        name,
        value: toFiniteNumber(value),
      }))
      .filter((item) => item.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [customerData]);

  const segmentTotal = segments.reduce(
    (sum, item) => sum + item.value,
    0
  );

  const totalCustomers = toFiniteNumber(
    customerData?.total_customers,
    segmentTotal
  );

  const largest = segments[0] || {
    name: "Not available",
    value: 0,
  };

  const coverage = totalCustomers
    ? Math.min(
        100,
        (segmentTotal / totalCustomers) * 100
      )
    : 0;

  /* Anomaly records */
  const anomalies = Array.isArray(anomalyData?.results)
    ? anomalyData.results
    : [];

  const flagged = anomalies.filter(
    (item) =>
      String(item.label).toLowerCase() === "anomaly"
  );

  const flaggedCount = toFiniteNumber(
    anomalyData?.anomaly_count,
    flagged.length
  );

  const normalCount = toFiniteNumber(
    anomalyData?.normal_count,
    Math.max(0, anomalies.length - flagged.length)
  );

  /* Search and filter */
  const filteredAnomalies = anomalies.filter((item) => {
    const customerId = String(
      item.customer_id ?? ""
    ).toLowerCase();

    const matchesSearch = customerId.includes(
      search.toLowerCase().trim()
    );

    const matchesFilter =
      anomalyFilter === "All" ||
      String(item.label).toLowerCase() ===
        anomalyFilter.toLowerCase();

    return matchesSearch && matchesFilter;
  });

  const pageCount = Math.max(
    1,
    Math.ceil(filteredAnomalies.length / PAGE_SIZE)
  );

  const currentAnomalyPage = Math.min(anomalyPage, pageCount);

  const pageRows = filteredAnomalies.slice(
    (currentAnomalyPage - 1) * PAGE_SIZE,
    currentAnomalyPage * PAGE_SIZE
  );

  /* K-Means cluster distribution */
  const clusters = Object.entries(
    kmeansData?.cluster_distribution || {}
  ).map(([cluster, count]) => ({
    name: `Cluster ${cluster}`,
    count: toFiniteNumber(count),
  }));

  /* ---------------------------------
     CSV EXPORT
  --------------------------------- */

  const exportCsv = (filename, rows) => {
    if (!rows.length) return;

    const csv = rows
      .map((row) =>
        row
          .map(
            (value) =>
              `"${String(value ?? "").replace(/"/g, '""')}"`
          )
          .join(",")
      )
      .join("\n");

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
  };

  const exportSegments = () => {
    exportCsv(
      "InsightIQ_Customer_Groups.csv",
      [
        [
          "Customer group",
          "Customers",
          "Share of customers",
        ],
        ...segments.map((segment) => [
          segment.name,
          segment.value,
          `${
            totalCustomers
              ? (
                  (segment.value / totalCustomers) *
                  100
                ).toFixed(1)
              : 0
          }%`,
        ]),
      ]
    );
  };

  const exportAnomalies = () => {
    exportCsv(
      "InsightIQ_Customer_Activity_Review.csv",
      [
        [
          "Customer ID",
          "Days since last purchase",
          "Number of orders",
          "Total spend",
          "Review flag",
          "Anomaly score",
        ],
        ...anomalies.map((item) => [
          item.customer_id,
          item.recency,
          item.frequency,
          item.monetary,
          item.label,
          item.anomaly_score,
        ]),
      ]
    );
  };

  /* ---------------------------------
     CUSTOMER PREDICTION
  --------------------------------- */

  const predictCustomer = async (event) => {
    event.preventDefault();

    setPrediction(null);
    setPredictionError("");

    if (
      [
        form.Recency,
        form.Frequency,
        form.Monetary,
      ].some((value) => String(value).trim() === "")
    ) {
      setPredictionError(
        "Complete all three customer fields before running a prediction."
      );
      return;
    }

    const values = {
      Recency: Number(form.Recency),
      Frequency: Number(form.Frequency),
      Monetary: Number(form.Monetary),
    };

    if (
      Object.values(values).some(
        (value) => !Number.isFinite(value) || value < 0
      )
    ) {
      setPredictionError(
        "Please enter valid numbers. Values cannot be negative."
      );
      return;
    }

    if (values.Frequency < 1) {
      setPredictionError(
        "Number of orders must be at least 1."
      );
      return;
    }

    setPredicting(true);

    try {
      const response = await api.post(
        "/customers/predict",
        {
          customers: [values],
        }
      );

      const cluster = response.data?.predictions?.[0];

      if (
        cluster === undefined ||
        cluster === null ||
        !Number.isInteger(Number(cluster))
      ) {
        throw new Error(
          "The prediction service did not return a valid cluster ID."
        );
      }

      setPrediction({
        clusterLabel: `Cluster ${Number(cluster)}`,
        model:
          response.data?.model || "K-Means Clustering",
        inputs: values,
        note:
          "Prediction returned by the saved K-Means model trained on the customer RFM dataset.",
      });
    } catch (err) {
      const detail =
        err.response?.data?.detail ||
        err.message ||
        "Prediction could not be completed.";

      setPredictionError(String(detail));
    } finally {
      setPredicting(false);
    }
  };

  /* ---------------------------------
     OVERVIEW INSIGHTS
  --------------------------------- */

  const largestInfo = SEGMENT_HELP[largest.name];

  const recommendedSegment = segments.find(
    (segment) => segment.name === "At Risk"
  );

  const bestSegment = segments.find(
    (segment) => segment.name === "Champions"
  );

  /* ---------------------------------
     MAIN PAGE
  --------------------------------- */

  return (
    <div className="customer-dashboard">

      <Sidebar />

      <main className="customer-main">

        {/* HEADER */}

        <header className="customer-topbar">
          <div>
            <div className="customer-breadcrumb">
              Workspace
              <ChevronRight size={12} />
              Customer Intelligence
            </div>

            <h1>Customer Intelligence</h1>
          </div>

          <button
            className="ci-button ci-button-light"
            onClick={refreshAll}
            disabled={
              loading ||
              kmeansLoading ||
              anomalyLoading
            }
          >
            <RefreshCw
              size={15}
              className={
                loading ||
                kmeansLoading ||
                anomalyLoading
                  ? "ci-spin"
                  : ""
              }
            />
            Refresh data
          </button>
        </header>

        <div className="customer-content">

          {/* HERO SECTION */}

          <section className="ci-welcome">
            <div className="ci-welcome-copy">
              <span className="ci-kicker">
                <Sparkles size={14} />
                INSIGHTIQ CUSTOMER INTELLIGENCE
              </span>

              <h2>
                Understand Your
                <br />
                <em>Customer Behavior</em>
              </h2>

              <p>
                See who buys from you, who needs
                attention and where your business
                can build stronger customer relationships.
              </p>
            </div>

            <div className="ci-welcome-art">
              <div className="ci-art-circle">
                <Users size={42} />
              </div>

              <div className="ci-art-chip">
                <CheckCircle2 size={15} />
                Data-led decisions
              </div>
            </div>
          </section>

          {/* NAVIGATION TABS */}

          <nav
            className="ci-tabs"
            aria-label="Customer intelligence sections"
          >
            {TABS.map((tab) => (
              <button
                key={tab.id}
                className={
                  activeTab === tab.id ? "active" : ""
                }
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          {/* =================================
              OVERVIEW SECTION
          ================================= */}

          {activeTab === "overview" && (
            <>
              <section className="ci-section-heading">
                <div>
                  <span className="ci-kicker">
                    AT A GLANCE
                  </span>

                  <h2>Your customer picture</h2>

                  <p>
                    A quick summary of the customers
                    represented in your dataset.
                  </p>
                </div>

                <button
                  className="ci-button ci-button-primary"
                  onClick={exportSegments}
                  disabled={!segments.length}
                >
                  <Download size={15} />
                  Download summary
                </button>
              </section>

              {loading ? (
                <StateMessage loading />
              ) : error ? (
                <StateMessage
                  error={error}
                  onRetry={fetchCustomers}
                />
              ) : (
                <>
                  {/* KPI CARDS */}

                  <div className="ci-kpi-grid">

                    <article className="ci-kpi">
                      <span className="ci-kpi-icon purple">
                        <Users size={19} />
                      </span>

                      <span className="ci-kpi-label">
                        Customers in your dataset
                      </span>

                      <strong>
                        {number(totalCustomers)}
                      </strong>

                      <small>
                        Unique customers analysed
                      </small>
                    </article>

                    <article className="ci-kpi">
                      <span className="ci-kpi-icon green">
                        <Layers3 size={19} />
                      </span>

                      <span className="ci-kpi-label">
                        Customer groups
                      </span>

                      <strong>
                        {number(segments.length)}
                      </strong>

                      <small>
                        Groups identified from RFM rules
                      </small>
                    </article>

                    <article className="ci-kpi">
                      <span className="ci-kpi-icon amber">
                        <Crown size={19} />
                      </span>

                      <span className="ci-kpi-label">
                        Largest customer group
                      </span>

                      <strong className="ci-kpi-name">
                        {largest.name}
                      </strong>

                      <small>
                        {number(largest.value)} customers ·{" "}
                        {percent(
                          totalCustomers
                            ? (largest.value /
                                totalCustomers) *
                                100
                            : 0
                        )}
                      </small>
                    </article>

                    <article className="ci-kpi">
                      <span className="ci-kpi-icon blue">
                        <CheckCircle2 size={19} />
                      </span>

                      <span className="ci-kpi-label">
                        Group coverage
                      </span>

                      <strong>{percent(coverage)}</strong>

                      <small>
                        {number(segmentTotal)} of{" "}
                        {number(totalCustomers)} customers assigned
                      </small>
                    </article>

                  </div>

                  {/* CUSTOMER MIX */}

                  <div className="ci-grid-two">

                    <article className="ci-card">
                      <div className="ci-card-heading">
                        <div>
                          <span className="ci-kicker">
                            CUSTOMER MIX
                          </span>

                          <h3>
                            How your customers are grouped
                          </h3>

                          <p>
                            Each slice shows the share
                            of customers in a group.
                          </p>
                        </div>

                        <span className="ci-heading-icon">
                          <ChartPie size={19} />
                        </span>
                      </div>

                      {segments.length ? (
                        <div className="ci-chart-layout">
                          <div className="ci-pie">
                            <ResponsiveContainer
                              width="100%"
                              height={250}
                            >
                              <PieChart>
                                <Pie
                                  data={segments}
                                  dataKey="value"
                                  nameKey="name"
                                  innerRadius={62}
                                  outerRadius={95}
                                  paddingAngle={3}
                                >
                                  {segments.map(
                                    (segment, index) => (
                                      <Cell
                                        key={segment.name}
                                        fill={
                                          COLORS[
                                            index % COLORS.length
                                          ]
                                        }
                                      />
                                    )
                                  )}
                                </Pie>

                                <Tooltip
                                  formatter={(value) => [
                                    number(value),
                                    "Customers",
                                  ]}
                                />
                              </PieChart>
                            </ResponsiveContainer>

                            <div className="ci-pie-center">
                              <strong>
                                {number(totalCustomers)}
                              </strong>

                              <span>customers</span>
                            </div>
                          </div>

                          <div className="ci-legend">
                            {segments.map(
                              (segment, index) => (
                                <div
                                  className="ci-legend-row"
                                  key={segment.name}
                                >
                                  <span
                                    className="ci-dot"
                                    style={{
                                      background:
                                        COLORS[
                                          index % COLORS.length
                                        ],
                                    }}
                                  />

                                  <span>{segment.name}</span>

                                  <strong>
                                    {percent(
                                      totalCustomers
                                        ? (segment.value /
                                            totalCustomers) *
                                            100
                                        : 0
                                    )}
                                  </strong>
                                </div>
                              )
                            )}
                          </div>
                        </div>
                      ) : (
                        <StateMessage
                          empty="No customer groups were returned by the service."
                        />
                      )}
                    </article>

                    {/* LARGEST GROUP INSIGHT */}

                    <article className="ci-card ci-highlight-card">
                      <span className="ci-kicker">
                        WHAT THIS MEANS
                      </span>

                      <h3>
                        {largestInfo?.title ||
                          "Your largest group"}
                      </h3>

                      <p>
                        {largestInfo?.detail ||
                          "This is the largest group in the current customer dataset."}
                      </p>

                      <div className="ci-highlight-number">
                        <strong>
                          {number(largest.value)}
                        </strong>

                        <span>customers in this group</span>
                      </div>

                      <div className="ci-action-note">
                        <Lightbulb size={18} />

                        <span>
                          {largestInfo?.action ||
                            "Review this group to understand what action may be useful."}
                        </span>
                      </div>
                    </article>

                  </div>

                  {/* SUGGESTED ACTIONS */}

                  <section className="ci-card ci-next-actions">
                    <div className="ci-card-heading">
                      <div>
                        <span className="ci-kicker">
                          SUGGESTED NEXT STEPS
                        </span>

                        <h3>
                          Where to focus your attention
                        </h3>

                        <p>
                          Suggestions are based on the
                          customer group counts above.
                        </p>
                      </div>

                      <Lightbulb size={21} />
                    </div>

                    <div className="ci-suggestion-grid">

                      <div>
                        <span className="ci-suggestion-tag">
                          KEEP
                        </span>

                        <h4>
                          {bestSegment
                            ? "Recognise your Champions"
                            : "Build customer loyalty"}
                        </h4>

                        <p>
                          {bestSegment
                            ? `${number(
                                bestSegment.value
                              )} customers are in the Champions group. Consider loyalty rewards and personalised appreciation.`
                            : "Build repeat purchases with relevant follow-ups and useful offers."}
                        </p>
                      </div>

                      <div>
                        <span className="ci-suggestion-tag warning">
                          RE-ENGAGE
                        </span>

                        <h4>
                          {recommendedSegment
                            ? "Review customers at risk"
                            : "Watch for declining activity"}
                        </h4>

                        <p>
                          {recommendedSegment
                            ? `${number(
                                recommendedSegment.value
                              )} customers are classified as At Risk. Consider a targeted check-in or return campaign.`
                            : "Monitor purchase recency and review customers whose activity has slowed."}
                        </p>
                      </div>

                    </div>

                    <p className="ci-disclaimer">
                      These are decision-support suggestions,
                      not guaranteed outcomes. Validate campaign
                      choices against business context.
                    </p>
                  </section>
                </>
              )}
            </>
          )}

          {/* =================================
              CUSTOMER GROUPS SECTION
          ================================= */}

          {activeTab === "groups" && (
            <>
              <section className="ci-section-heading">
                <div>
                  <span className="ci-kicker">
                    RFM SEGMENTATION
                  </span>

                  <h2>Understand your customer groups</h2>

                  <p>
                    Explore customer groups based on
                    Recency, Frequency and Monetary values.
                  </p>
                </div>

                <button
                  className="ci-button ci-button-primary"
                  onClick={exportSegments}
                  disabled={!segments.length}
                >
                  <Download size={15} />
                  Export groups
                </button>
              </section>

              {loading ? (
                <StateMessage loading />
              ) : error ? (
                <StateMessage
                  error={error}
                  onRetry={fetchCustomers}
                />
              ) : (
                <>
                  <div className="ci-group-grid">
                    {segments.map((segment, index) => {
                      const info =
                        SEGMENT_HELP[segment.name] || {
                          title: segment.name,
                          detail:
                            "This group is identified from the customer segmentation results.",
                          action:
                            "Review customer behaviour before planning an action.",
                        };

                      return (
                        <article
                          className="ci-group-card"
                          key={segment.name}
                        >
                          <div className="ci-group-top">
                            <span
                              className="ci-group-color"
                              style={{
                                background:
                                  COLORS[
                                    index % COLORS.length
                                  ],
                              }}
                            />

                            CUSTOMER GROUP
                          </div>

                          <h3>{segment.name}</h3>

                          <strong className="ci-group-count">
                            {number(segment.value)}
                          </strong>

                          <p>{info.detail}</p>

                          <div className="ci-group-action">
                            <Lightbulb size={16} />
                            <span>{info.action}</span>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  <article className="ci-card ci-rfm-explainer">
                    <div className="ci-card-heading">
                      <div>
                        <span className="ci-kicker">
                          HOW IT WORKS
                        </span>

                        <h3>
                          Understanding RFM analysis
                        </h3>

                        <p>
                          Three important measures help
                          describe customer purchasing behaviour.
                        </p>
                      </div>

                      <BrainCircuit size={21} />
                    </div>

                    <div className="ci-rfm-grid">

                      <div>
                        <Activity size={21} />
                        <h4>Recency</h4>
                        <p>
                          How recently a customer made
                          their last purchase.
                        </p>
                      </div>

                      <div>
                        <ShoppingBagIcon />
                        <h4>Frequency</h4>
                        <p>
                          How often a customer purchases
                          from the business.
                        </p>
                      </div>

                      <div>
                        <Target size={21} />
                        <h4>Monetary</h4>
                        <p>
                          How much money a customer
                          has spent in total.
                        </p>
                      </div>

                    </div>
                  </article>
                </>
              )}
            </>
          )}

          {/* =================================
              ANOMALY DETECTION SECTION
          ================================= */}

          {activeTab === "watch" && (
            <>
              <section className="ci-section-heading">
                <div>
                  <span className="ci-kicker">
                    ISOLATION FOREST
                  </span>

                  <h2>Customers to watch</h2>

                  <p>
                    Review unusual purchasing patterns
                    identified by the anomaly detection model.
                  </p>
                </div>

                <button
                  className="ci-button ci-button-primary"
                  onClick={exportAnomalies}
                  disabled={!anomalies.length}
                >
                  <Download size={15} />
                  Export results
                </button>
              </section>

              {anomalyLoading ? (
                <StateMessage loading />
              ) : anomalyError ? (
                <StateMessage
                  error={anomalyError}
                  onRetry={fetchAnomalies}
                />
              ) : (
                <>
                  <div className="ci-kpi-grid ci-kpi-grid-three">

                    <article className="ci-kpi">
                      <span className="ci-kpi-icon purple">
                        <Users size={19} />
                      </span>

                      <span className="ci-kpi-label">
                        Customers analysed
                      </span>

                      <strong>
                        {number(
                          anomalyData?.total_customers ??
                            anomalies.length
                        )}
                      </strong>

                      <small>
                        Records checked by the model
                      </small>
                    </article>

                    <article className="ci-kpi">
                      <span className="ci-kpi-icon amber">
                        <ShieldAlertIcon />
                      </span>

                      <span className="ci-kpi-label">
                        Flagged for review
                      </span>

                      <strong>{number(flaggedCount)}</strong>

                      <small>
                        Unusual patterns identified
                      </small>
                    </article>

                    <article className="ci-kpi">
                      <span className="ci-kpi-icon green">
                        <CheckCircle2 size={19} />
                      </span>

                      <span className="ci-kpi-label">
                        Not flagged
                      </span>

                      <strong>{number(normalCount)}</strong>

                      <small>
                        No unusual pattern flagged by the model
                      </small>
                    </article>

                  </div>

                  <article className="ci-card">
                    <div className="ci-card-heading">
                      <div>
                        <span className="ci-kicker">
                          CUSTOMER REVIEW LIST
                        </span>

                        <h3>Activity patterns</h3>

                        <p>
                          Search by customer ID and filter
                          the results.
                        </p>
                      </div>

                      <span className="ci-heading-icon">
                        <Activity size={19} />
                      </span>
                    </div>

                    {/* SEARCH AND FILTER */}

                    <div className="ci-toolbar">
                      <label className="ci-search">
                        <Search size={16} />

                        <input
                          type="search"
                          aria-label="Search customer ID"
                          value={search}
                          onChange={(event) => {
                            setSearch(event.target.value);
                            setAnomalyPage(1);
                          }}
                          placeholder="Search customer ID"
                        />
                      </label>

                      <label className="ci-select">
                        <Filter size={16} />

                        <select
                          value={anomalyFilter}
                          onChange={(event) => {
                            setAnomalyFilter(event.target.value);
                            setAnomalyPage(1);
                          }}
                        >
                          <option value="All">
                            All customers
                          </option>

                          <option value="Anomaly">
                            Flagged for review
                          </option>

                          <option value="Normal">
                            Not flagged
                          </option>
                        </select>
                      </label>

                      <span className="ci-result-count">
                        {number(filteredAnomalies.length)} results
                      </span>
                    </div>

                    {/* CUSTOMER TABLE */}

                    <div className="ci-table-wrap">
                      <table className="ci-table">
                        <thead>
                          <tr>
                            <th>Customer ID</th>
                            <th>Days since last purchase</th>
                            <th>Orders</th>
                            <th>Total spend</th>
                            <th>Review status</th>
                          </tr>
                        </thead>

                        <tbody>
                          {pageRows.map((item) => (
                            <tr key={item.customer_id}>
                              <td>#{item.customer_id}</td>

                              <td>
                                {number(item.recency)} days
                              </td>

                              <td>
                                {number(item.frequency)}
                              </td>

                              <td>{money(item.monetary)}</td>

                              <td>
                                <span
                                  className={`ci-status ${
                                    String(item.label).toLowerCase() ===
                                    "anomaly"
                                      ? "flagged"
                                      : "clear"
                                  }`}
                                >
                                  {String(item.label).toLowerCase() ===
                                  "anomaly"
                                    ? "Review suggested"
                                    : "No flag"}
                                </span>
                              </td>
                            </tr>
                          ))}

                          {!pageRows.length && (
                            <tr>
                              <td
                                colSpan="5"
                                className="ci-empty-cell"
                              >
                                No customers match this search.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* PAGINATION */}

                    <div className="ci-pagination">
                      <span>
                        Page {currentAnomalyPage} of {pageCount}
                      </span>

                      <div>
                        <button
                          onClick={() =>
                            setAnomalyPage((page) =>
                              Math.max(1, page - 1)
                            )
                          }
                          disabled={currentAnomalyPage <= 1}
                        >
                          Previous
                        </button>

                        <button
                          onClick={() =>
                            setAnomalyPage((page) =>
                              Math.min(pageCount, page + 1)
                            )
                          }
                          disabled={currentAnomalyPage >= pageCount}
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  </article>

                  <p className="ci-disclaimer">
                    The anomaly model identifies records that
                    differ from typical patterns in the dataset.
                    Review the customer context before taking action.
                  </p>
                </>
              )}
            </>
          )}

          {/* =================================
              CUSTOMER PREDICTION SECTION
          ================================= */}

          {activeTab === "predict" && (
            <>
              <section className="ci-section-heading">
                <div>
                  <span className="ci-kicker">
                    TRY THE CUSTOMER MODEL
                  </span>

                  <h2>Predict a customer's group</h2>

                  <p>
                    Enter a customer's purchase history
                    to see which machine-learning group
                    the model assigns.
                  </p>
                </div>
              </section>

              <div className="ci-grid-two ci-predict-layout">

                {/* INPUT FORM */}

                <article className="ci-card">
                  <div className="ci-card-heading">
                    <div>
                      <span className="ci-kicker">
                        CUSTOMER DETAILS
                      </span>

                      <h3>Enter purchase information</h3>

                      <p>
                        Use actual customer history or test
                        with a quick sample profile.
                      </p>
                    </div>

                    <span className="ci-heading-icon">
                      <UserRound size={19} />
                    </span>
                  </div>

                  {/* Quick-fill demo presets */}
                  <div className="ci-presets">
                    <span>Quick fill:</span>
                    {PREDICTION_PRESETS.map((preset) => (
                      <button
                        type="button"
                        key={preset.label}
                        className="ci-preset-btn"
                        onClick={() => {
                          setForm({
                            Recency: preset.Recency,
                            Frequency: preset.Frequency,
                            Monetary: preset.Monetary,
                          });
                          setPredictionError("");
                        }}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <form
                    className="ci-form"
                    onSubmit={predictCustomer}
                  >
                    <label>
                      Days since last purchase
                      <span>Recency (days)</span>

                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={form.Recency}
                        onChange={(event) =>
                          setForm({
                            ...form,
                            Recency: event.target.value,
                          })
                        }
                        required
                      />
                    </label>

                    <label>
                      Number of orders
                      <span>Frequency (orders)</span>

                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={form.Frequency}
                        onChange={(event) =>
                          setForm({
                            ...form,
                            Frequency: event.target.value,
                          })
                        }
                        required
                      />
                    </label>

                    <label>
                      Total amount spent (₹)
                      <span>Monetary (INR)</span>

                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.Monetary}
                        onChange={(event) =>
                          setForm({
                            ...form,
                            Monetary: event.target.value,
                          })
                        }
                        required
                      />
                    </label>

                    {predictionError && (
                      <div className="ci-inline-error">
                        <AlertCircle size={16} />
                        {predictionError}
                      </div>
                    )}

                    <button
                      className="ci-button ci-button-primary ci-submit"
                      type="submit"
                      disabled={predicting}
                    >
                      {predicting ? (
                        <RefreshCw
                          size={16}
                          className="ci-spin"
                        />
                      ) : (
                        <Target size={16} />
                      )}

                      {predicting
                        ? "Checking customer..."
                        : "Predict customer group"}

                      <ArrowRight size={16} />
                    </button>
                  </form>
                </article>

                {/* PREDICTION RESULT */}

                <article className="ci-card ci-prediction-card">
                  <span className="ci-kicker">
                    PREDICTION OUTPUT
                  </span>

                  {prediction ? (
                    <>
                      <div className="ci-result-icon">
                        <CheckCircle2 size={26} />
                      </div>

                      <h3>Prediction complete</h3>

                      <p>
                        Based on the entered purchase history,
                        this customer belongs to:
                      </p>

                      <strong className="ci-cluster-result">
                        {prediction.clusterLabel}
                      </strong>

                      <div className="ci-predict-summary">
                        <div>
                          <span>Recency</span>
                          <b>{number(prediction.inputs.Recency)} d</b>
                        </div>

                        <div>
                          <span>Orders</span>
                          <b>{number(prediction.inputs.Frequency)}</b>
                        </div>

                        <div>
                          <span>Spend</span>
                          <b>{money(prediction.inputs.Monetary)}</b>
                        </div>
                      </div>

                      <p className="ci-disclaimer">
                        {prediction.note}
                      </p>

                      <div className="ci-model-label">
                        <BrainCircuit size={15} />
                        Model: {prediction.model}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="ci-result-icon muted">
                        <Target size={26} />
                      </div>

                      <h3>Your result will appear here</h3>

                      <p>
                        Enter the three purchase measures on the
                        left—or choose a quick-fill sample—and
                        click <strong>Predict customer group</strong>.
                      </p>

                      <div className="ci-model-label">
                        <Info size={15} />
                        Ready for prediction
                      </div>
                    </>
                  )}
                </article>

              </div>
            </>
          )}

          {/* =================================
              ADVANCED ANALYTICS SECTION
          ================================= */}

          {activeTab === "advanced" && (
            <>
              <section className="ci-section-heading">
                <div>
                  <span className="ci-kicker">
                    FOR ANALYSTS & INTERVIEWERS
                  </span>

                  <h2>Advanced analytics</h2>

                  <p>
                    Technical details behind the customer
                    insights, with plain-language explanations.
                  </p>
                </div>
              </section>

              {kmeansLoading ? (
                <StateMessage loading />
              ) : kmeansError ? (
                <StateMessage
                  error={kmeansError}
                  onRetry={fetchKMeans}
                />
              ) : (
                <>
                  {/* MODEL KPI CARDS */}

                  <div className="ci-kpi-grid ci-kpi-grid-three">

                    <article className="ci-kpi">
                      <span className="ci-kpi-icon purple">
                        <BrainCircuit size={19} />
                      </span>

                      <span className="ci-kpi-label">
                        Algorithm
                      </span>

                      <strong className="ci-kpi-name">
                        {kmeansData?.model || "K-Means"}
                      </strong>

                      <small>
                        Groups customers with similar RFM patterns
                      </small>
                    </article>

                    <article className="ci-kpi">
                      <span className="ci-kpi-icon blue">
                        <Layers3 size={19} />
                      </span>

                      <span className="ci-kpi-label">
                        Number of clusters
                      </span>

                      <strong>
                        {number(
                          kmeansData?.number_of_clusters
                        )}
                      </strong>

                      <small>
                        Groups identified by the model
                      </small>
                    </article>

                    <article className="ci-kpi">
                      <span className="ci-kpi-icon green">
                        <Target size={19} />
                      </span>

                      <span className="ci-kpi-label">
                        Silhouette score
                      </span>

                      <strong>
                        {typeof kmeansData?.silhouette_score ===
                        "number"
                          ? kmeansData.silhouette_score.toFixed(3)
                          : "N/A"}
                      </strong>

                      <small>
                        How separated the clusters are
                      </small>
                    </article>

                  </div>

                  <div className="ci-grid-two">

                    {/* CLUSTER DISTRIBUTION */}

                    <article className="ci-card">
                      <div className="ci-card-heading">
                        <div>
                          <span className="ci-kicker">
                            MODEL OUTPUT
                          </span>

                          <h3>
                            Customer distribution by cluster
                          </h3>

                          <p>
                            These are technical cluster IDs,
                            not pre-defined business labels.
                          </p>
                        </div>

                        <BarChart3 size={20} />
                      </div>

                      {clusters.length ? (
                        <ResponsiveContainer
                          width="100%"
                          height={250}
                        >
                          <BarChart data={clusters}>
                            <CartesianGrid
                              strokeDasharray="3 3"
                              vertical={false}
                            />

                            <XAxis dataKey="name" />

                            <YAxis allowDecimals={false} />

                            <Tooltip
                              formatter={(value) => [
                                number(value),
                                "Customers",
                              ]}
                            />

                            <Bar
                              dataKey="count"
                              fill="#5e50e8"
                              radius={[6, 6, 0, 0]}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      ) : (
                        <StateMessage
                          empty="Cluster distribution is not available."
                        />
                      )}
                    </article>

                    {/* MODEL QUALITY */}

                    <article className="ci-card">
                      <div className="ci-card-heading">
                        <div>
                          <span className="ci-kicker">
                            MODEL QUALITY
                          </span>

                          <h3>
                            How to read these scores
                          </h3>

                          <p>
                            These metrics describe clustering
                            structure, not business success.
                          </p>
                        </div>

                        <CircleHelp size={20} />
                      </div>

                      <div className="ci-metric-list">

                        <div>
                          <strong>Silhouette score</strong>

                          <p>
                            Closer to 1 generally means clusters
                            are more clearly separated. Near 0
                            means overlap; negative values can
                            indicate poor assignment.
                          </p>

                          <b>
                            {typeof kmeansData?.silhouette_score ===
                            "number"
                              ? kmeansData.silhouette_score.toFixed(4)
                              : "Not available"}
                          </b>
                        </div>

                        <div>
                          <strong>
                            Davies–Bouldin score
                          </strong>

                          <p>
                            Lower values generally indicate
                            more compact and separated clusters.
                          </p>

                          <b>
                            {typeof kmeansData?.davies_bouldin_score ===
                            "number"
                              ? kmeansData.davies_bouldin_score.toFixed(4)
                              : "Not available"}
                          </b>
                        </div>

                        <div>
                          <strong>
                            Calinski–Harabasz score
                          </strong>

                          <p>
                            Higher values generally indicate
                            stronger separation relative to
                            within-cluster spread.
                          </p>

                          <b>
                            {typeof kmeansData?.calinski_harabasz_score ===
                            "number"
                              ? kmeansData.calinski_harabasz_score.toFixed(2)
                              : "Not available"}
                          </b>
                        </div>

                      </div>
                    </article>

                  </div>

                  {/* CLUSTER CENTERS */}

                  {Array.isArray(
                    kmeansData?.cluster_centers
                  ) &&
                    kmeansData.cluster_centers.length > 0 && (
                      <article className="ci-card ci-centers-card">
                        <div className="ci-card-heading">
                          <div>
                            <span className="ci-kicker">
                              CLUSTER PROFILES
                            </span>

                            <h3>
                              Typical purchase pattern in
                              each cluster
                            </h3>

                            <p>
                              These are average model inputs
                              for each technical cluster,
                              not customer-facing segment names.
                            </p>
                          </div>

                          <Layers3 size={20} />
                        </div>

                        <div className="ci-centers-grid">
                          {kmeansData.cluster_centers.map(
                            (center, index) => (
                              <div
                                className="ci-center-item"
                                key={center.cluster ?? index}
                              >
                                <strong>
                                  Cluster{" "}
                                  {center.cluster ?? index}
                                </strong>

                                <div>
                                  <span>
                                    Days since purchase
                                  </span>

                                  <b>
                                    {toFiniteNumber(
                                      center.recency
                                    ).toFixed(1)}
                                  </b>
                                </div>

                                <div>
                                  <span>Orders</span>

                                  <b>
                                    {toFiniteNumber(
                                      center.frequency
                                    ).toFixed(1)}
                                  </b>
                                </div>

                                <div>
                                  <span>Total spend</span>

                                  <b>
                                    {money(center.monetary)}
                                  </b>
                                </div>
                              </div>
                            )
                          )}
                        </div>
                      </article>
                    )}

                  {/* METHODOLOGY */}

                  <article className="ci-card ci-method-card">
                    <div className="ci-card-heading">
                      <div>
                        <span className="ci-kicker">
                          METHOD EXPLAINED
                        </span>

                        <h3>
                          What happens behind the scenes?
                        </h3>
                      </div>

                      <BrainCircuit size={20} />
                    </div>

                    <div className="ci-method-steps">

                      <div>
                        <span>01</span>

                        <strong>Prepare RFM data</strong>

                        <p>
                          Use last purchase, order count
                          and total spend for each customer.
                        </p>
                      </div>

                      <div>
                        <span>02</span>

                        <strong>Scale the values</strong>

                        <p>
                          Transform and standardise features
                          so large spend values do not dominate
                          only because of their scale.
                        </p>
                      </div>

                      <div>
                        <span>03</span>

                        <strong>Find similar customers</strong>

                        <p>
                          K-Means groups customers based on
                          distance between their prepared values.
                        </p>
                      </div>

                      <div>
                        <span>04</span>

                        <strong>Review the groups</strong>

                        <p>
                          Use model metrics and business context
                          before deciding what action to take.
                        </p>
                      </div>

                    </div>
                  </article>
                </>
              )}
            </>
          )}

          {/* FOOTER */}

          <footer className="customer-footer">
            <span>
              InsightIQ · Customer Intelligence
            </span>

            <span>
              Customer data should guide decisions—not
              replace human judgement.
            </span>
          </footer>

        </div>
      </main>
    </div>
  );
}

/* Small icons kept as components for clarity */
function ShoppingBagIcon() {
  return <Activity size={21} />;
}

function ShieldAlertIcon() {
  return <AlertCircle size={19} />;
}

export default CustomerIntelligence;