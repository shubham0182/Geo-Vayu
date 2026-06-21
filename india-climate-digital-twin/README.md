# India Climate Digital Twin

AI-powered digital twin of India's climate system using publicly available national datasets. Visualizes historical climate data, simulates future conditions, and generates AI-driven insights.

## Architecture

```
india-climate-digital-twin/
├── frontend/          # HTML/CSS/JS dashboard
├── backend/           # Node.js + Express API
├── python-ai/         # FastAPI ML microservice
└── database/          # PostgreSQL schema
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | HTML5, CSS3, Vanilla JS, Leaflet.js, Chart.js |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| AI/ML | Python, FastAPI, Scikit-learn, Pandas, NumPy |
| Auth | JWT (JSON Web Tokens) |

## Features

- **Dashboard** - National climate overview with interactive India map (Leaflet), real-time digital twin panel
- **Analytics** - Temperature, rainfall, AQI charts with state comparison (Chart.js)
- **Simulation Engine** - Run what-if scenarios (+1°C/+2°C/+3°C warming, rainfall, emission scenarios)
- **AI Predictions** - ML models for temperature, rainfall, and AQI forecasting with confidence scores
- **Risk Assessment** - Flood, heatwave, cyclone, drought risk analysis with gauge visualizations
- **AI Insights** - Natural language climate insights and recommendations
- **Reports** - PDF and Excel report generation
- **Real-time Alerts** - Flood, heatwave, cyclone, air pollution notifications

## Setup

### Prerequisites

- Node.js 18+
- Python 3.9+
- PostgreSQL 14+

### Database

```bash
psql -U postgres -d india_climate_twin -f database/schema.sql
```

### Backend

```bash
cd backend
npm install
npm start
```

### Python AI Service

```bash
cd python-ai
pip install -r requirements.txt
python app.py
```

### Frontend

Serve the `frontend/` directory with any static server:

```bash
cd frontend
npx serve .
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | User registration |
| POST | `/api/auth/login` | User login |
| POST | `/api/auth/forgot-password` | Password reset |
| GET | `/api/climate/states` | List states |
| GET | `/api/climate/current` | Current climate data |
| GET | `/api/climate/historical` | Historical climate data |
| POST | `/api/predict/temperature` | Temperature prediction |
| POST | `/api/predict/rainfall` | Rainfall prediction |
| POST | `/api/predict/aqi` | AQI prediction |
| POST | `/api/simulate` | Run climate simulation |
| POST | `/api/risk-assessment` | Climate risk assessment |
| POST | `/api/insights/generate` | Generate AI insights |
| POST | `/api/reports/generate` | Generate PDF/Excel report |

## Data Sources

- IMD (India Meteorological Department)
- ISRO Climate Datasets
- National Remote Sensing Centre
- CPCB Air Quality Data
- Ministry of Earth Sciences
- Open Government Data Platform India

## License

MIT
