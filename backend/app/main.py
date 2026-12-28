from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.anomaly import router as anomaly_router
from app.api.auth import router as auth_router
from app.api.customer_analytics import router as customer_analytics_router
from app.api.customers import router as customers_router
from app.api.dashboard import router as dashboard_router
from app.api.forecast import router as forecast_router
from app.api.sales import router as sales_router
from app.api.upload import router as upload_router


# ==========================================
# APPLICATION CONFIGURATION
# ==========================================

app = FastAPI(
    title="InsightIQ API",
    description="AI-Powered Business Intelligence Platform",
    version="1.0.0",
)


# ==========================================
# CORS CONFIGURATION
# ==========================================

ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "https://insightiq.pages.dev",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==========================================
# API ROUTERS
# ==========================================

app.include_router(auth_router)
app.include_router(dashboard_router)
app.include_router(sales_router)
app.include_router(customers_router)
app.include_router(customer_analytics_router)
app.include_router(forecast_router)
app.include_router(anomaly_router)
app.include_router(upload_router)


# ==========================================
# ROOT ENDPOINT
# ==========================================

@app.get("/", tags=["System"])
async def root():
    return {
        "success": True,
        "message": "Welcome to InsightIQ API",
        "version": app.version,
        "status": "running",
    }


# ==========================================
# HEALTH CHECK
# ==========================================

@app.get("/health", tags=["System"])
async def health_check():
    return {
        "success": True,
        "status": "healthy",
        "service": "InsightIQ API",
    }
