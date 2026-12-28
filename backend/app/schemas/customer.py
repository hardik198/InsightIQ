
from pydantic import BaseModel, Field


class CustomerRFM(BaseModel):

    Recency: float = Field(ge=0)
    Frequency: float = Field(ge=0)
    Monetary: float = Field(ge=0)


class CustomerPredictionRequest(BaseModel):

    customers: list[CustomerRFM]


class CustomerPredictionResponse(BaseModel):

    predictions: list[int]
    total_customers: int
    model: str