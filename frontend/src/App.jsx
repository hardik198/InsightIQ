import {
    BrowserRouter,
    Routes,
    Route,
    Navigate
} from "react-router-dom";

import { AuthProvider, useAuth } from "./context/AuthContext";

import Overview from "./pages/Overview";
import SalesAnalytics from "./pages/SalesAnalytics";
import CustomerIntelligence from "./pages/CustomerIntelligence";
import PredictiveAnalytics from "./pages/PredictiveAnalytics";
import DataManagement from "./pages/DataManagement";
import ModelEvaluation from "./pages/ModelEvaluation";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import Login from "./pages/Login";

// Protect dashboard pages
function ProtectedRoute({ children }) {
    const { isAuthenticated, loading } = useAuth();

    if (loading) {
        return <div>Checking authentication...</div>;
    }

    return isAuthenticated
        ? children
        : <Navigate to="/login" replace />;
}

// Redirect logged-in users away from login
function PublicRoute({ children }) {
    const { isAuthenticated, loading } = useAuth();

    if (loading) {
        return <div>Checking authentication...</div>;
    }

    return isAuthenticated
        ? <Navigate to="/" replace />
        : children;
}

function AppRoutes() {
    return (
        <Routes>
            <Route
                path="/login"
                element={
                    <PublicRoute>
                        <Login />
                    </PublicRoute>
                }
            />

            <Route
                path="/"
                element={
                    <ProtectedRoute>
                        <Overview />
                    </ProtectedRoute>
                }
            />

            <Route
                path="/sales"
                element={
                    <ProtectedRoute>
                        <SalesAnalytics />
                    </ProtectedRoute>
                }
            />

            <Route
                path="/customers"
                element={
                    <ProtectedRoute>
                        <CustomerIntelligence />
                    </ProtectedRoute>
                }
            />

            <Route
                path="/predictive"
                element={
                    <ProtectedRoute>
                        <PredictiveAnalytics />
                    </ProtectedRoute>
                }
            />

            <Route
                path="/model-evaluation"
                element={
                    <ProtectedRoute>
                        <ModelEvaluation />
                    </ProtectedRoute>
                }
            />

            <Route
                path="/data"
                element={
                    <ProtectedRoute>
                        <DataManagement />
                    </ProtectedRoute>
                }
            />

            <Route
                path="/reports"
                element={
                    <ProtectedRoute>
                        <Reports />
                    </ProtectedRoute>
                }
            />

            <Route
                path="/settings"
                element={
                    <ProtectedRoute>
                        <Settings />
                    </ProtectedRoute>
                }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}

function App() {
    return (
        <BrowserRouter>
            <AuthProvider>
                <AppRoutes />
            </AuthProvider>
        </BrowserRouter>
    );
}

export default App;