import axios from "axios";

const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_BASE_URL ||
    (import.meta.env.DEV
      ? "http://127.0.0.1:8000"
      : "https://insightiq-1sub.onrender.com"),

  timeout: 60000,

  headers: {
    "Content-Type": "application/json",
  },
});

// Attach authentication token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("access_token");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Handle API errors
api.interceptors.response.use(
  (response) => response,

  (error) => {
    if (error.response?.status === 401) {
      console.error("Authentication failed. Please login again.");
    }

    if (error.code === "ECONNABORTED") {
      console.error("API request timed out.");
    }

    return Promise.reject(error);
  }
);

export default api;