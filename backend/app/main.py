
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.anomaly import router as anomaly_router
from app.api.customer_analytics import router as customer_analytics_router
from app.api.customers import router as customers_router
from app.api.dashboard import router as dashboard_router
from app.api.forecast import router as forecast_router
from app.api.sales import router as sales_router
from app.api.upload import router as upload_router

from app.routers.auth import router as auth_router


# =====================================
# FASTAPI APPLICATION
# =====================================

app = FastAPI(
    title="InsightIQ API",
    description="AI-Powered Business Intelligence Platform",
    version="1.0.0"
)


# =====================================
# CORS CONFIGURATION
# =====================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "https://f7565608.insightiq-7r1.pages.dev",
        "https://ca4cb50d.insightiq-7r1.pages.dev",
        "https://insightiq-7r1.pages.dev",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =====================================
# HOME ROUTE
# =====================================

@app.get("/")
def home():
    return {
        "message": "Welcome to InsightIQ",
        "status": "Application Running Successfully"
    }


# =====================================
# HEALTH CHECK
# =====================================

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "project": "InsightIQ"
    }


# =====================================
# REGISTER API ROUTERS
# =====================================

app.include_router(dashboard_router)
app.include_router(customers_router)
app.include_router(forecast_router)
app.include_router(upload_router)
app.include_router(sales_router)
app.include_router(anomaly_router)
app.include_router(customer_analytics_router)
app.include_router(auth_router)
