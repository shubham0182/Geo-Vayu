from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import uvicorn
import numpy as np

from temperature_model import TemperaturePredictor
from rainfall_model import RainfallPredictor
from aqi_model import AQIPredictor

app = FastAPI(
    title="India Climate Digital Twin - AI Service",
    description="ML-powered climate prediction microservice",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

temp_predictor = TemperaturePredictor()
rain_predictor = RainfallPredictor()
aqi_predictor = AQIPredictor()

class TemperatureRequest(BaseModel):
    state: str
    historical_temperature: Optional[float] = 28.0
    rainfall: Optional[float] = 15.0
    humidity: Optional[float] = 65.0
    days: Optional[int] = 30

class RainfallRequest(BaseModel):
    state: str
    temperature: Optional[float] = 28.0
    humidity: Optional[float] = 65.0
    days: Optional[int] = 30

class AQIRequest(BaseModel):
    state: str
    temperature: Optional[float] = 28.0
    humidity: Optional[float] = 65.0
    rainfall: Optional[float] = 15.0
    days: Optional[int] = 30

class InsightRequest(BaseModel):
    state: str
    temperature: float
    rainfall: float
    humidity: float
    aqi: float

@app.get("/")
def root():
    return {
        "service": "India Climate Digital Twin AI Service",
        "version": "1.0.0",
        "models": ["temperature", "rainfall", "aqi"],
        "status": "operational"
    }

@app.get("/health")
def health():
    return {"status": "healthy", "models_loaded": True}

@app.post("/predict/temperature")
def predict_temperature(req: TemperatureRequest):
    try:
        result = temp_predictor.predict_with_confidence(
            historical_temp=req.historical_temperature,
            rainfall=req.rainfall,
            humidity=req.humidity,
            days=min(req.days, 90)
        )
        return {
            "state": req.state,
            "type": "temperature",
            "unit": "°C",
            **result
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/predict/rainfall")
def predict_rainfall(req: RainfallRequest):
    try:
        result = rain_predictor.predict_with_confidence(
            temperature=req.temperature,
            humidity=req.humidity,
            days=min(req.days, 90)
        )
        return {
            "state": req.state,
            "type": "rainfall",
            "unit": "mm",
            **result
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/predict/aqi")
def predict_aqi(req: AQIRequest):
    try:
        result = aqi_predictor.predict_with_confidence(
            temperature=req.temperature,
            humidity=req.humidity,
            rainfall=req.rainfall,
            days=min(req.days, 90)
        )
        return {
            "state": req.state,
            "type": "aqi",
            "unit": "AQI",
            **result
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/insights/generate")
def generate_insights(req: InsightRequest):
    try:
        insights = []
        temp_status = "above" if req.temperature > 30 else "within"
        insights.append(
            f"In {req.state}, the current temperature of {req.temperature}°C is {temp_status} normal seasonal ranges."
        )

        if req.rainfall < 10:
            rain_comment = "dry conditions that may require irrigation planning"
        elif req.rainfall > 30:
            rain_comment = "heavy precipitation that may cause waterlogging"
        else:
            rain_comment = "moderate precipitation levels"
        insights.append(f"Rainfall at {req.rainfall}mm indicates {rain_comment}.")

        if req.humidity > 70:
            insights.append(f"Humidity at {req.humidity}% creates conditions favorable for precipitation.")
        else:
            insights.append(f"Humidity at {req.humidity}% indicates relatively dry air conditions.")

        if req.aqi > 200:
            aqi_status = "unhealthy"
            recommendation = "Limit outdoor activities. Use air purifiers indoors."
        elif req.aqi > 100:
            aqi_status = "unhealthy for sensitive groups"
            recommendation = "Sensitive groups should limit outdoor exertion."
        else:
            aqi_status = "moderate"
            recommendation = "Air quality is acceptable for most individuals."

        insights.append(f"AQI reading of {req.aqi} is {aqi_status}.")
        insights.append(f"Recommendation: {recommendation}")

        summary = (
            f"{req.state} climate analysis: Temperature {req.temperature}°C, "
            f"Rainfall {req.rainfall}mm, Humidity {req.humidity}%, AQI {req.aqi}. "
            f"Conditions are {aqi_status}."
        )

        return {
            "state": req.state,
            "insights": insights,
            "summary": summary,
            "generated_by": "ai-climate-engine"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
