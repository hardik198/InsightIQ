import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import "./theme.css";
import { applyGlobalTheme } from "./pages/Settings";

applyGlobalTheme(localStorage.getItem("insightiq_theme") || "light");
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
