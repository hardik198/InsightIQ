import { useCallback, useEffect, useMemo, useState } from "react";

import {
  Database,
  FileSpreadsheet,
  Search,
  Upload,
  Download,
  RefreshCw,
  Eye,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  X,
  HardDrive,
  Rows3,
  Columns3,
  FolderOpen,
  Activity,
  FileWarning,
  CircleCheck,
  Clock3,
  Layers3,
} from "lucide-react";

import Sidebar from "../components/Sidebar";
import api from "../services/api";

import "./DataManagement.css";

const PAGE_SIZE = 10;

const formatBytes = (bytes) => {
  const value = Number(bytes);

  if (!Number.isFinite(value) || value < 0) return "—";
  if (value === 0) return "0 Bytes";

  const units = ["Bytes", "KB", "MB", "GB", "TB"];
  const index = Math.min(
    Math.floor(Math.log(value) / Math.log(1024)),
    units.length - 1
  );

  return `${(value / Math.pow(1024, index)).toFixed(2)} ${units[index]}`;
};

const formatNumber = (value) => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  const number = Number(value);

  return Number.isFinite(number)
    ? number.toLocaleString("en-IN")
    : "—";
};

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.detail ||
  error?.message ||
  fallback;

function DataManagement() {
  const [datasets, setDatasets] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [category, setCategory] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedDataset, setSelectedDataset] = useState(null);
  const [preview, setPreview] = useState(null);
  const [quality, setQuality] = useState(null);

  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");
  const [uploadError, setUploadError] = useState("");

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [previewPage, setPreviewPage] = useState(1);

  // =====================================
  // FETCH DATASETS
  // =====================================

  const fetchDatasets = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const response = await api.get("/data/datasets");

      const datasetList = response.data?.datasets;

      if (!Array.isArray(datasetList)) {
        throw new Error("Invalid dataset response received from server.");
      }

      setDatasets(datasetList);
    } catch (err) {
      console.error("Dataset loading error:", err);

      setError(
        getErrorMessage(
          err,
          "Unable to load datasets. Check your backend connection."
        )
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchDatasets();
  }, [fetchDatasets]);

  // =====================================
  // FILTER DATASETS
  // =====================================

  const filteredDatasets = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    return datasets.filter((dataset) => {
      const filename = String(dataset.filename || "").toLowerCase();

      const matchesSearch = filename.includes(search);

      const matchesCategory =
        category === "all" || dataset.category === category;

      return matchesSearch && matchesCategory;
    });
  }, [datasets, searchTerm, category]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredDatasets.length / PAGE_SIZE)
  );

  const safePage = Math.min(currentPage, totalPages);

  const paginatedDatasets = filteredDatasets.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  // =====================================
  // DASHBOARD STATISTICS
  // =====================================

  const totalRows = datasets.reduce(
    (sum, item) => sum + (Number(item.rows) || 0),
    0
  );

  const unknownRowCounts = datasets.filter(
    (item) => item.rows === null || item.rows === undefined
  ).length;

  const totalColumns = datasets.reduce(
    (sum, item) => sum + (Number(item.columns) || 0),
    0
  );

  const totalStorage = datasets.reduce(
    (sum, item) => sum + (Number(item.size_bytes) || 0),
    0
  );

  const rawCount = datasets.filter(
    (item) => item.category === "raw"
  ).length;

  const processedCount = datasets.filter(
    (item) => item.category === "processed"
  ).length;

  const externalCount = datasets.filter(
    (item) => item.category === "external"
  ).length;

  // =====================================
  // OPEN DATASET
  // =====================================

  const openDataset = async (dataset) => {
    setSelectedDataset(dataset);

    setPreview(null);
    setQuality(null);

    setDetailError("");
    setPreviewPage(1);
    setDetailLoading(true);

    const datasetId = encodeURIComponent(dataset.dataset_id);

    const previewRequest = api.get(
      `/data/datasets/${datasetId}/preview`,
      {
        params: {
          limit: PAGE_SIZE,
          offset: 0,
        },
      }
    );

    const qualityRequest = api.get(
      `/data/datasets/${datasetId}/quality`
    );

    try {
      const results = await Promise.allSettled([
        previewRequest,
        qualityRequest,
      ]);

      const [previewResult, qualityResult] = results;

      let hasResult = false;
      const errors = [];

      if (previewResult.status === "fulfilled") {
        setPreview(previewResult.value.data);
        hasResult = true;
      } else {
        console.error("Preview error:", previewResult.reason);

        errors.push(
          getErrorMessage(
            previewResult.reason,
            "Dataset preview could not be loaded."
          )
        );
      }

      if (qualityResult.status === "fulfilled") {
        setQuality(qualityResult.value.data);
        hasResult = true;
      } else {
        console.error("Quality analysis error:", qualityResult.reason);

        errors.push(
          getErrorMessage(
            qualityResult.reason,
            "Data quality analysis could not be loaded."
          )
        );
      }

      if (!hasResult) {
        setDetailError(errors.join(" "));
      } else if (errors.length > 0) {
        setDetailError(errors.join(" "));
      }
    } finally {
      setDetailLoading(false);
    }
  };

  // =====================================
  // CHANGE PREVIEW PAGE
  // =====================================

  const changePreviewPage = async (page) => {
    if (!selectedDataset || !preview || detailLoading) return;

    const maxPage = Math.max(
      1,
      Math.ceil(preview.total_rows / PAGE_SIZE)
    );

    const nextPage = Math.min(
      Math.max(1, page),
      maxPage
    );

    setPreviewPage(nextPage);
    setDetailLoading(true);
    setDetailError("");

    try {
      const response = await api.get(
        `/data/datasets/${encodeURIComponent(
          selectedDataset.dataset_id
        )}/preview`,
        {
          params: {
            limit: PAGE_SIZE,
            offset: (nextPage - 1) * PAGE_SIZE,
          },
        }
      );

      setPreview(response.data);
    } catch (err) {
      console.error("Preview pagination error:", err);

      setDetailError(
        getErrorMessage(err, "Unable to load preview.")
      );
    } finally {
      setDetailLoading(false);
    }
  };

  // =====================================
  // CLOSE MODAL
  // =====================================

  const closeDataset = () => {
    setSelectedDataset(null);
    setPreview(null);
    setQuality(null);
    setDetailError("");
    setPreviewPage(1);
  };

  // =====================================
  // DOWNLOAD DATASET
  // =====================================

  const downloadDataset = async (dataset) => {
    try {
      const response = await api.get(
        `/data/datasets/${encodeURIComponent(
          dataset.dataset_id
        )}/download`,
        {
          responseType: "blob",
        }
      );

      const url = URL.createObjectURL(response.data);

      const link = document.createElement("a");

      link.href = url;
      link.download = dataset.filename;

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Download error:", err);

      setError(
        getErrorMessage(err, "Unable to download dataset.")
      );
    }
  };

  // =====================================
  // UPLOAD DATASET
  // =====================================

  const handleUpload = async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setUploadMessage("");
    setUploadError("");

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setUploadError("Only CSV files are supported.");

      event.target.value = "";
      return;
    }

    const formData = new FormData();

    formData.append("file", file);

    try {
      setUploading(true);

      const response = await api.post(
        "/data/upload",
        formData
      );

      setUploadMessage(
        response.data?.message || "Dataset uploaded successfully."
      );

      setSearchTerm("");
      setCategory("all");
      setCurrentPage(1);

      await fetchDatasets(true);
    } catch (err) {
      console.error("Upload error:", err);

      setUploadError(
        getErrorMessage(err, "Dataset upload failed.")
      );
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  // =====================================
  // CATEGORY FILTER
  // =====================================

  const selectCategory = (value) => {
    setCategory(category === value ? "all" : value);
    setCurrentPage(1);
  };

  // =====================================
  // MAIN UI
  // =====================================

  return (
    <div className="data-dashboard">

      <Sidebar
        mobileMenuOpen={mobileMenuOpen}
        onNavigate={() => setMobileMenuOpen(false)}
      />

      <main className="data-main">

        {/* HEADER */}

        <header className="data-topbar">

          <div className="data-topbar-left">

            <button
              className="data-mobile-menu"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle menu"
            >
              <Database size={21} />
            </button>

            <div>
              <div className="data-breadcrumb">
                Workspace <span>/</span> Data Management
              </div>

              <h2>Data Management</h2>
            </div>

          </div>

          <div className="data-topbar-right">

            <div className="data-connection">
              <span />
              Data Workspace
            </div>

            <div className="data-avatar">IQ</div>

          </div>

        </header>

        <div className="data-content">

          {/* HERO */}

          <section className="data-hero">

            <div className="data-hero-content">

              <div className="data-eyebrow">
                <Activity size={14} />
                INSIGHTIQ DATA INTELLIGENCE
              </div>

              <h1>
                Manage Your
                <br />
                <span>Business Data</span>
              </h1>

              <p>
                Explore datasets, monitor data quality, preview records
                and manage your business data from one central workspace.
              </p>

              <div className="data-hero-meta">

                <span>
                  <Database size={15} />
                  Dataset Explorer
                </span>

                <span>
                  <ShieldCheck size={15} />
                  Data Quality
                </span>

                <span>
                  <Upload size={15} />
                  Dataset Upload
                </span>

              </div>

            </div>

            <div className="data-hero-visual">

              <div className="data-hero-circle circle-one" />
              <div className="data-hero-circle circle-two" />

              <div className="data-hero-icon">
                <Database size={49} />
              </div>

            </div>

          </section>

          {/* ALERTS */}

          {error && (
            <div className="data-alert error">
              <AlertCircle size={17} />

              <span>{error}</span>

              <button onClick={() => fetchDatasets(true)}>
                Retry
              </button>
            </div>
          )}

          {uploadMessage && (
            <div className="data-alert success">
              <CheckCircle2 size={17} />
              {uploadMessage}
            </div>
          )}

          {uploadError && (
            <div className="data-alert error">
              <AlertCircle size={17} />
              {uploadError}
            </div>
          )}

          {/* OVERVIEW */}

          <section className="data-section">

            <div className="data-section-heading">

              <div>
                <span className="data-eyebrow-small">
                  DATA OVERVIEW
                </span>

                <h2>Dataset Statistics</h2>

                <p>
                  Overview of your available datasets
                </p>
              </div>

              <button
                className="data-refresh-button"
                onClick={() => fetchDatasets(true)}
                disabled={refreshing}
              >
                <RefreshCw
                  size={15}
                  className={refreshing ? "spinning" : ""}
                />

                {refreshing ? "Refreshing..." : "Refresh"}
              </button>

            </div>

            <div className="data-kpi-grid">

              <div className="data-kpi-card">

                <div className="data-kpi-icon purple">
                  <Database size={21} />
                </div>

                <span>TOTAL DATASETS</span>

                <h3>
                  {loading ? "..." : formatNumber(datasets.length)}
                </h3>

                <p>Available dataset files</p>

              </div>

              <div className="data-kpi-card">

                <div className="data-kpi-icon blue">
                  <Rows3 size={21} />
                </div>

                <span>TOTAL RECORDS</span>

                <h3>
                  {loading
                    ? "..."
                    : unknownRowCounts > 0
                      ? `${formatNumber(totalRows)}+`
                      : formatNumber(totalRows)}
                </h3>

                <p>
                  {unknownRowCounts > 0
                    ? "Some dataset row counts are unavailable"
                    : "Combined dataset rows"}
                </p>

              </div>

              <div className="data-kpi-card">

                <div className="data-kpi-icon green">
                  <Columns3 size={21} />
                </div>

                <span>TOTAL COLUMNS</span>

                <h3>
                  {loading ? "..." : formatNumber(totalColumns)}
                </h3>

                <p>Across all datasets</p>

              </div>

              <div className="data-kpi-card">

                <div className="data-kpi-icon orange">
                  <HardDrive size={21} />
                </div>

                <span>TOTAL STORAGE</span>

                <h3>
                  {loading ? "..." : formatBytes(totalStorage)}
                </h3>

                <p>Combined file size</p>

              </div>

            </div>

          </section>

          {/* CATEGORIES */}

          <section className="data-section">

            <div className="data-section-heading">

              <div>
                <span className="data-eyebrow-small">
                  DATA ORGANIZATION
                </span>

                <h2>Dataset Categories</h2>

                <p>
                  Explore datasets by their storage location
                </p>
              </div>

            </div>

            <div className="data-category-grid">

              <button
                className={`data-category-card ${
                  category === "raw" ? "selected" : ""
                }`}
                onClick={() => selectCategory("raw")}
              >

                <div className="category-icon raw">
                  <FolderOpen size={23} />
                </div>

                <div>
                  <span>RAW DATA</span>

                  <h3>
                    {loading ? "..." : rawCount}
                  </h3>

                  <p>Original source datasets</p>
                </div>

              </button>

              <button
                className={`data-category-card ${
                  category === "processed" ? "selected" : ""
                }`}
                onClick={() => selectCategory("processed")}
              >

                <div className="category-icon processed">
                  <FileSpreadsheet size={23} />
                </div>

                <div>
                  <span>PROCESSED DATA</span>

                  <h3>
                    {loading ? "..." : processedCount}
                  </h3>

                  <p>Cleaned and transformed datasets</p>
                </div>

              </button>

              <button
                className={`data-category-card ${
                  category === "external" ? "selected" : ""
                }`}
                onClick={() => selectCategory("external")}
              >

                <div className="category-icon external">
                  <Upload size={23} />
                </div>

                <div>
                  <span>EXTERNAL DATA</span>

                  <h3>
                    {loading ? "..." : externalCount}
                  </h3>

                  <p>Uploaded datasets</p>
                </div>

              </button>

            </div>

          </section>

          {/* DATASET EXPLORER */}

          <section className="data-table-card">

            <div className="data-table-header">

              <div>
                <span className="data-eyebrow-small">
                  DATASET MANAGEMENT
                </span>

                <h2>Dataset Explorer</h2>

                <p>
                  Browse, inspect and download your datasets
                </p>
              </div>

              <label
                className="data-upload-button"
                aria-disabled={uploading}
              >

                {uploading ? (
                  <RefreshCw size={16} className="spinning" />
                ) : (
                  <Upload size={16} />
                )}

                {uploading ? "Uploading..." : "Upload CSV"}

                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleUpload}
                  disabled={uploading}
                  hidden
                />

              </label>

            </div>

            {/* SEARCH */}

            <div className="data-table-toolbar">

              <div className="data-search">

                <Search size={17} />

                <input
                  type="text"
                  placeholder="Search datasets by filename..."
                  value={searchTerm}
                  onChange={(event) => {
                    setSearchTerm(event.target.value);
                    setCurrentPage(1);
                  }}
                />

                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm("")}
                    aria-label="Clear search"
                  >
                    <X size={15} />
                  </button>
                )}

              </div>

              <select
                value={category}
                onChange={(event) => {
                  setCategory(event.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter datasets by category"
              >
                <option value="all">All Categories</option>
                <option value="raw">Raw Data</option>
                <option value="processed">Processed Data</option>
                <option value="external">External Data</option>
              </select>

            </div>

            {/* TABLE */}

            <div className="data-table-responsive">

              <table className="data-table">

                <thead>
                  <tr>
                    <th>DATASET</th>
                    <th>CATEGORY</th>
                    <th>FORMAT</th>
                    <th>ROWS</th>
                    <th>COLUMNS</th>
                    <th>FILE SIZE</th>
                    <th>ACTIONS</th>
                  </tr>
                </thead>

                <tbody>

                  {loading ? (
                    <tr>
                      <td colSpan="7" className="data-empty">
                        <RefreshCw
                          size={19}
                          className="spinning"
                        />
                        <span>Loading your datasets...</span>
                      </td>
                    </tr>
                  ) : paginatedDatasets.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="data-empty">
                        <FileWarning size={24} />
                        <strong>No datasets found</strong>
                        <span>
                          Try changing your search or category filter.
                        </span>
                      </td>
                    </tr>
                  ) : (
                    paginatedDatasets.map((dataset) => (
                      <tr key={dataset.dataset_id}>

                        <td>
                          <div className="dataset-name">

                            <div className="dataset-file-icon">
                              <FileSpreadsheet size={18} />
                            </div>

                            <strong>{dataset.filename}</strong>

                          </div>
                        </td>

                        <td>
                          <span
                            className={`dataset-badge ${dataset.category}`}
                          >
                            {dataset.category}
                          </span>
                        </td>

                        <td>
                          {String(dataset.format || "").toUpperCase()}
                        </td>

                        <td>
                          {formatNumber(dataset.rows)}
                        </td>

                        <td>
                          {formatNumber(dataset.columns)}
                        </td>

                        <td>
                          {formatBytes(dataset.size_bytes)}
                        </td>

                        <td>
                          <div className="dataset-actions">

                            <button
                              onClick={() => openDataset(dataset)}
                              title="Preview dataset"
                              aria-label={`Preview ${dataset.filename}`}
                            >
                              <Eye size={16} />
                            </button>

                            <button
                              onClick={() => downloadDataset(dataset)}
                              title="Download dataset"
                              aria-label={`Download ${dataset.filename}`}
                            >
                              <Download size={16} />
                            </button>

                          </div>
                        </td>

                      </tr>
                    ))
                  )}

                </tbody>

              </table>

            </div>

            {/* PAGINATION */}

            <div className="data-pagination">

              <span>
                Showing{" "}
                {filteredDatasets.length === 0
                  ? 0
                  : (safePage - 1) * PAGE_SIZE + 1}
                {" "}to{" "}
                {Math.min(
                  safePage * PAGE_SIZE,
                  filteredDatasets.length
                )}
                {" "}of {filteredDatasets.length} datasets
              </span>

              <div>

                <button
                  onClick={() => setCurrentPage(safePage - 1)}
                  disabled={safePage === 1}
                  aria-label="Previous page"
                >
                  <ChevronLeft size={17} />
                </button>

                <span>
                  Page {safePage} of {totalPages}
                </span>

                <button
                  onClick={() => setCurrentPage(safePage + 1)}
                  disabled={safePage === totalPages}
                  aria-label="Next page"
                >
                  <ChevronRight size={17} />
                </button>

              </div>

            </div>

          </section>

          {/* FOOTER */}

          <footer className="data-footer">
            <span>© 2026 InsightIQ. All rights reserved.</span>
            <span>Data Management Workspace</span>
          </footer>

        </div>

      </main>

      {/* DATASET DETAIL MODAL */}

      {selectedDataset && (

        <div
          className="dataset-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeDataset();
            }
          }}
        >

          <div
            className="dataset-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dataset-modal-title"
          >

            <div className="dataset-modal-header">

              <div>
                <span>DATASET DETAILS</span>

                <h2 id="dataset-modal-title">
                  {selectedDataset.filename}
                </h2>
              </div>

              <button
                onClick={closeDataset}
                aria-label="Close dataset details"
              >
                <X size={20} />
              </button>

            </div>

            {detailError && (
              <div className="data-alert error">
                <AlertCircle size={16} />
                {detailError}
              </div>
            )}

            {detailLoading && (
              <div className="modal-loading">
                <RefreshCw size={22} className="spinning" />
                Loading dataset information...
              </div>
            )}

            {/* QUALITY SUMMARY */}

            {quality && (

              <div className="quality-summary">

                <div>
                  <span>ROWS</span>
                  <strong>{formatNumber(quality.total_rows)}</strong>
                </div>

                <div>
                  <span>COLUMNS</span>
                  <strong>{formatNumber(quality.total_columns)}</strong>
                </div>

                <div>
                  <span>MISSING VALUES</span>
                  <strong>{formatNumber(quality.missing_values)}</strong>
                </div>

                <div>
                  <span>DUPLICATE ROWS</span>
                  <strong>{formatNumber(quality.duplicate_rows)}</strong>
                </div>

              </div>

            )}

            {/* QUALITY ANALYSIS */}

            {quality && (

              <section className="quality-section">

                <div className="modal-section-heading">
                  <ShieldCheck size={18} />
                  <h3>Column Data Quality</h3>
                </div>

                <div className="modal-table-wrap">

                  <table className="data-table quality-table">

                    <thead>
                      <tr>
                        <th>COLUMN</th>
                        <th>DATA TYPE</th>
                        <th>MISSING</th>
                        <th>MISSING %</th>
                        <th>UNIQUE</th>
                      </tr>
                    </thead>

                    <tbody>

                      {(quality.columns || []).map((column) => (
                        <tr key={column.column}>

                          <td>
                            <strong>{column.column}</strong>
                          </td>

                          <td>{column.data_type}</td>

                          <td>
                            {formatNumber(column.missing_values)}
                          </td>

                          <td>
                            {column.missing_percentage}%
                          </td>

                          <td>
                            {formatNumber(column.unique_values)}
                          </td>

                        </tr>
                      ))}

                    </tbody>

                  </table>

                </div>

              </section>

            )}

            {/* DATA PREVIEW */}

            {preview && (

              <section className="preview-section">

                <div className="modal-section-heading">
                  <Eye size={18} />
                  <h3>Dataset Preview</h3>
                </div>

                <div className="modal-table-wrap">

                  <table className="data-table preview-table">

                    <thead>
                      <tr>
                        {(preview.columns || []).map((column) => (
                          <th key={column}>{column}</th>
                        ))}
                      </tr>
                    </thead>

                    <tbody>

                      {(preview.data || []).map((row, index) => (
                        <tr key={`${previewPage}-${index}`}>

                          {(preview.columns || []).map((column) => (
                            <td key={column}>
                              {row[column] === null ||
                              row[column] === undefined
                                ? "—"
                                : String(row[column])}
                            </td>
                          ))}

                        </tr>
                      ))}

                    </tbody>

                  </table>

                </div>

                <div className="preview-pagination">

                  <span>
                    Showing {preview.data?.length || 0} records
                    of {formatNumber(preview.total_rows)}
                  </span>

                  <div>

                    <button
                      onClick={() => changePreviewPage(previewPage - 1)}
                      disabled={previewPage === 1 || detailLoading}
                      aria-label="Previous preview page"
                    >
                      <ChevronLeft size={16} />
                    </button>

                    <span>
                      Page {previewPage} of{" "}
                      {Math.max(
                        1,
                        Math.ceil(preview.total_rows / PAGE_SIZE)
                      )}
                    </span>

                    <button
                      onClick={() => changePreviewPage(previewPage + 1)}
                      disabled={
                        detailLoading ||
                        previewPage >= Math.ceil(
                          preview.total_rows / PAGE_SIZE
                        )
                      }
                      aria-label="Next preview page"
                    >
                      <ChevronRight size={16} />
                    </button>

                  </div>

                </div>

              </section>

            )}

            {!detailLoading && !quality && !preview && !detailError && (
              <div className="modal-loading">
                No dataset information available.
              </div>
            )}

            {/* MODAL FOOTER */}

            <div className="dataset-modal-footer">

              <button
                className="modal-close-button"
                onClick={closeDataset}
              >
                Close
              </button>

              <button
                className="modal-download-button"
                onClick={() => downloadDataset(selectedDataset)}
              >
                <Download size={15} />
                Download Dataset
              </button>

            </div>

          </div>

        </div>

      )}

    </div>
  );
}

export default DataManagement;