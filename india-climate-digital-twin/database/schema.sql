CREATE DATABASE IF NOT EXISTS india_climate_twin;

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    organization VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE climate_data (
    id SERIAL PRIMARY KEY,
    state VARCHAR(100) NOT NULL,
    district VARCHAR(100),
    date DATE NOT NULL,
    temperature DECIMAL(5,2),
    rainfall DECIMAL(8,2),
    humidity DECIMAL(5,2),
    aqi INTEGER,
    wind_speed DECIMAL(5,2),
    pressure DECIMAL(7,2),
    source VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_climate_state ON climate_data(state);
CREATE INDEX idx_climate_date ON climate_data(date);
CREATE INDEX idx_climate_state_date ON climate_data(state, date);

CREATE TABLE predictions (
    id SERIAL PRIMARY KEY,
    state VARCHAR(100) NOT NULL,
    district VARCHAR(100),
    prediction_type VARCHAR(50) NOT NULL,
    value DECIMAL(10,4) NOT NULL,
    confidence DECIMAL(5,2),
    valid_from DATE NOT NULL,
    valid_to DATE NOT NULL,
    model_version VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_predictions_state ON predictions(state);
CREATE INDEX idx_predictions_type ON predictions(prediction_type);

CREATE TABLE risk_assessments (
    id SERIAL PRIMARY KEY,
    state VARCHAR(100) NOT NULL,
    district VARCHAR(100),
    flood_risk DECIMAL(5,2) DEFAULT 0,
    drought_risk DECIMAL(5,2) DEFAULT 0,
    heatwave_risk DECIMAL(5,2) DEFAULT 0,
    cyclone_risk DECIMAL(5,2) DEFAULT 0,
    overall_risk DECIMAL(5,2) DEFAULT 0,
    assessment_date DATE NOT NULL,
    valid_until DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE simulations (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    scenario_name VARCHAR(255) NOT NULL,
    parameters JSONB NOT NULL,
    results JSONB,
    status VARCHAR(20) DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE alerts (
    id SERIAL PRIMARY KEY,
    alert_type VARCHAR(50) NOT NULL,
    severity VARCHAR(20) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    state VARCHAR(100),
    district VARCHAR(100),
    is_active BOOLEAN DEFAULT true,
    expires_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE reports (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    title VARCHAR(255) NOT NULL,
    report_type VARCHAR(50) NOT NULL,
    parameters JSONB,
    file_path VARCHAR(500),
    status VARCHAR(20) DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO climate_data (state, district, date, temperature, rainfall, humidity, aqi, wind_speed, source) VALUES
('Andhra Pradesh', 'Visakhapatnam', '2024-01-15', 28.5, 12.3, 72, 85, 15.2, 'IMD'),
('Arunachal Pradesh', 'Itanagar', '2024-01-15', 18.2, 45.1, 82, 45, 8.5, 'IMD'),
('Assam', 'Guwahati', '2024-01-15', 22.4, 38.7, 78, 62, 10.1, 'IMD'),
('Bihar', 'Patna', '2024-01-15', 24.1, 8.5, 65, 142, 12.3, 'IMD'),
('Chhattisgarh', 'Raipur', '2024-01-15', 26.8, 5.2, 58, 78, 14.5, 'IMD'),
('Goa', 'Panaji', '2024-01-15', 29.2, 22.4, 75, 55, 18.2, 'IMD'),
('Gujarat', 'Ahmedabad', '2024-01-15', 27.6, 2.1, 48, 95, 16.8, 'IMD'),
('Haryana', 'Chandigarh', '2024-01-15', 20.5, 15.3, 55, 112, 11.4, 'IMD'),
('Himachal Pradesh', 'Shimla', '2024-01-15', 12.8, 32.6, 68, 38, 22.5, 'IMD'),
('Jharkhand', 'Ranchi', '2024-01-15', 23.6, 6.8, 62, 88, 13.2, 'IMD'),
('Karnataka', 'Bengaluru', '2024-01-15', 25.4, 18.9, 70, 58, 14.8, 'IMD'),
('Kerala', 'Thiruvananthapuram', '2024-01-15', 30.1, 28.5, 80, 42, 16.5, 'IMD'),
('Madhya Pradesh', 'Bhopal', '2024-01-15', 25.2, 3.8, 52, 108, 12.8, 'IMD'),
('Maharashtra', 'Mumbai', '2024-01-15', 28.8, 35.2, 76, 72, 20.4, 'IMD'),
('Manipur', 'Imphal', '2024-01-15', 19.5, 42.8, 84, 35, 7.8, 'IMD'),
('Meghalaya', 'Shillong', '2024-01-15', 16.4, 48.2, 86, 32, 9.2, 'IMD'),
('Mizoram', 'Aizawl', '2024-01-15', 20.1, 40.5, 80, 38, 8.4, 'IMD'),
('Nagaland', 'Kohima', '2024-01-15', 18.6, 36.4, 78, 40, 7.5, 'IMD'),
('Odisha', 'Bhubaneswar', '2024-01-15', 27.4, 10.2, 68, 92, 15.6, 'IMD'),
('Punjab', 'Amritsar', '2024-01-15', 19.8, 12.8, 58, 118, 10.8, 'IMD'),
('Rajasthan', 'Jaipur', '2024-01-15', 24.6, 0.8, 35, 135, 18.5, 'IMD'),
('Sikkim', 'Gangtok', '2024-01-15', 14.2, 38.5, 82, 28, 11.2, 'IMD'),
('Tamil Nadu', 'Chennai', '2024-01-15', 29.5, 22.8, 74, 75, 16.2, 'IMD'),
('Telangana', 'Hyderabad', '2024-01-15', 26.8, 4.5, 56, 88, 14.2, 'IMD'),
('Tripura', 'Agartala', '2024-01-15', 21.5, 35.2, 80, 45, 8.8, 'IMD'),
('Uttar Pradesh', 'Lucknow', '2024-01-15', 22.8, 6.5, 60, 125, 12.5, 'IMD'),
('Uttarakhand', 'Dehradun', '2024-01-15', 18.5, 28.4, 72, 55, 15.2, 'IMD'),
('West Bengal', 'Kolkata', '2024-01-15', 26.2, 18.6, 72, 98, 14.8, 'IMD');
