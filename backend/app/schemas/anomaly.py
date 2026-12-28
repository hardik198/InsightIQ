
from pydantic import BaseModel, Field


class AnomalyCustomer(BaseModel):

    Recency: float = Field(ge=0)
    Frequency: float = Field(ge=0)
    Monetary: float = Field(ge=0)


class AnomalyPredictionRequest(BaseModel):

    customers: list[AnomalyCustomer]


class AnomalyPredictionResult(BaseModel):

    label: str
    anomaly_score: float


class AnomalyPredictionResponse(BaseModel):

    predictions: list[AnomalyPredictionResult]
    total_customers: int
    model: str