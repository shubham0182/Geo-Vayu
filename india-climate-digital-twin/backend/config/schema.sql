CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  organization VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS climate_data (
  id SERIAL PRIMARY KEY,
  state VARCHAR(100) NOT NULL,
  district VARCHAR(100),
  date DATE NOT NULL,
  temperature DECIMAL(5,2),
  rainfall DECIMAL(8,2),
  humidity DECIMAL(5,2),
  aqi INTEGER,
  wind_speed DECIMAL(5,2),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_climate_state ON climate_data(state);
CREATE INDEX IF NOT EXISTS idx_climate_date ON climate_data(date);
CREATE INDEX IF NOT EXISTS idx_climate_state_date ON climate_data(state, date);

CREATE TABLE IF NOT EXISTS simulations (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id),
  scenario_name VARCHAR(255),
  parameters JSONB,
  results JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS risk_assessments (
  id SERIAL PRIMARY KEY,
  state VARCHAR(100),
  district VARCHAR(100),
  flood_risk INTEGER,
  drought_risk INTEGER,
  heatwave_risk INTEGER,
  cyclone_risk INTEGER,
  overall_risk INTEGER,
  assessment_date DATE DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS alerts (
  id SERIAL PRIMARY KEY,
  alert_type VARCHAR(50),
  severity VARCHAR(20),
  title VARCHAR(255),
  description TEXT,
  state VARCHAR(100),
  district VARCHAR(100),
  is_active BOOLEAN DEFAULT true,
  expires_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
