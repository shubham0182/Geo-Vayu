const API_BASE = 'http://localhost:5000/api';

let climateDataCache = null;
let climateCacheTime = 0;
const CLIMATE_CACHE_DURATION = 120000;

async function apiRequest(endpoint, options = {}) {
  const config = {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  };

  if (config.body && typeof config.body === 'object') {
    config.body = JSON.stringify(config.body);
  }

  try {
    const response = await fetch(`${API_BASE}${endpoint}`, config);
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      return await response.json();
    }
    if (response.status >= 400) throw new Error(`API Error: ${response.status}`);
    return response;
  } catch (err) {
    if (err.name === 'TypeError' && err.message === 'Failed to fetch') {
      console.warn('API server not reachable, using offline mode');
      return null;
    }
    throw err;
  }
}

function getApiBase() { return API_BASE; }

async function getClimateData() {
  const now = Date.now();
  if (climateDataCache && now - climateCacheTime < CLIMATE_CACHE_DURATION) {
    return climateDataCache;
  }
  try {
    const data = await apiRequest('/climate/current');
    if (data && data.length > 0) {
      const mapped = data.map(d => ({
        state: d.state, temperature: parseFloat(d.temperature) || 0,
        rainfall: parseFloat(d.rainfall) || 0, humidity: parseFloat(d.humidity) || 0,
        aqi: parseInt(d.aqi) || 0, wind_speed: parseFloat(d.wind_speed) || 0,
      }));
      climateDataCache = mapped;
      climateCacheTime = now;
      return mapped;
    }
  } catch {}
  const offline = getOfflineClimateData();
  climateDataCache = offline;
  climateCacheTime = now;
  return offline;
}

async function getStates() {
  try {
    const data = await apiRequest('/climate/states');
    if (data && data.length > 0) return data;
  } catch {}
  return getOfflineClimateData().map(d => d.state);
}

async function getClimateSummary() {
  try {
    const data = await apiRequest('/climate/summary');
    if (data && data.avg_temperature != null) {
      return {
        total_states: parseInt(data.total_states) || 28,
        avg_temperature: parseFloat(data.avg_temperature) || 0,
        avg_rainfall: parseFloat(data.avg_rainfall) || 0,
        avg_humidity: parseFloat(data.avg_humidity) || 0,
        avg_aqi: parseInt(data.avg_aqi) || 0,
      };
    }
  } catch {}
  const dd = getOfflineClimateData();
  const n = dd.length;
  return {
    total_states: n,
    avg_temperature: dd.reduce((s, d) => s + d.temperature, 0) / n,
    avg_rainfall: dd.reduce((s, d) => s + d.rainfall, 0) / n,
    avg_humidity: dd.reduce((s, d) => s + d.humidity, 0) / n,
    avg_aqi: Math.round(dd.reduce((s, d) => s + d.aqi, 0) / n),
  };
}

async function getStateClimate(state) {
  try {
    const data = await apiRequest(`/climate/current?state=${encodeURIComponent(state)}`);
    if (data && data.length > 0) {
      const d = data[0];
      return { state: d.state, temperature: parseFloat(d.temperature) || 0,
        rainfall: parseFloat(d.rainfall) || 0, humidity: parseFloat(d.humidity) || 0,
        aqi: parseInt(d.aqi) || 0, wind_speed: parseFloat(d.wind_speed) || 0 };
    }
  } catch {}
  return getOfflineClimateData().find(d => d.state === state) || getOfflineClimateData()[0];
}

function getOfflineClimateData() {
  return [
    { state: 'Andhra Pradesh', temperature: 28.5, rainfall: 12.3, humidity: 72, aqi: 85, wind_speed: 15.2 },
    { state: 'Arunachal Pradesh', temperature: 18.2, rainfall: 45.1, humidity: 82, aqi: 45, wind_speed: 8.5 },
    { state: 'Assam', temperature: 22.4, rainfall: 38.7, humidity: 78, aqi: 62, wind_speed: 10.1 },
    { state: 'Bihar', temperature: 24.1, rainfall: 8.5, humidity: 65, aqi: 142, wind_speed: 12.3 },
    { state: 'Chhattisgarh', temperature: 26.8, rainfall: 5.2, humidity: 58, aqi: 78, wind_speed: 14.5 },
    { state: 'Goa', temperature: 29.2, rainfall: 22.4, humidity: 75, aqi: 55, wind_speed: 18.2 },
    { state: 'Gujarat', temperature: 27.6, rainfall: 2.1, humidity: 48, aqi: 95, wind_speed: 16.8 },
    { state: 'Haryana', temperature: 20.5, rainfall: 15.3, humidity: 55, aqi: 112, wind_speed: 11.4 },
    { state: 'Himachal Pradesh', temperature: 12.8, rainfall: 32.6, humidity: 68, aqi: 38, wind_speed: 22.5 },
    { state: 'Jharkhand', temperature: 23.6, rainfall: 6.8, humidity: 62, aqi: 88, wind_speed: 13.2 },
    { state: 'Karnataka', temperature: 25.4, rainfall: 18.9, humidity: 70, aqi: 58, wind_speed: 14.8 },
    { state: 'Kerala', temperature: 30.1, rainfall: 28.5, humidity: 80, aqi: 42, wind_speed: 16.5 },
    { state: 'Madhya Pradesh', temperature: 25.2, rainfall: 3.8, humidity: 52, aqi: 108, wind_speed: 12.8 },
    { state: 'Maharashtra', temperature: 28.8, rainfall: 35.2, humidity: 76, aqi: 72, wind_speed: 20.4 },
    { state: 'Manipur', temperature: 19.5, rainfall: 42.8, humidity: 84, aqi: 35, wind_speed: 7.8 },
    { state: 'Meghalaya', temperature: 16.4, rainfall: 48.2, humidity: 86, aqi: 32, wind_speed: 9.2 },
    { state: 'Mizoram', temperature: 20.1, rainfall: 40.5, humidity: 80, aqi: 38, wind_speed: 8.4 },
    { state: 'Nagaland', temperature: 18.6, rainfall: 36.4, humidity: 78, aqi: 40, wind_speed: 7.5 },
    { state: 'Odisha', temperature: 27.4, rainfall: 10.2, humidity: 68, aqi: 92, wind_speed: 15.6 },
    { state: 'Punjab', temperature: 19.8, rainfall: 12.8, humidity: 58, aqi: 118, wind_speed: 10.8 },
    { state: 'Rajasthan', temperature: 24.6, rainfall: 0.8, humidity: 35, aqi: 135, wind_speed: 18.5 },
    { state: 'Sikkim', temperature: 14.2, rainfall: 38.5, humidity: 82, aqi: 28, wind_speed: 11.2 },
    { state: 'Tamil Nadu', temperature: 29.5, rainfall: 22.8, humidity: 74, aqi: 75, wind_speed: 16.2 },
    { state: 'Telangana', temperature: 26.8, rainfall: 4.5, humidity: 56, aqi: 88, wind_speed: 14.2 },
    { state: 'Tripura', temperature: 21.5, rainfall: 35.2, humidity: 80, aqi: 45, wind_speed: 8.8 },
    { state: 'Uttar Pradesh', temperature: 22.8, rainfall: 6.5, humidity: 60, aqi: 125, wind_speed: 12.5 },
    { state: 'Uttarakhand', temperature: 18.5, rainfall: 28.4, humidity: 72, aqi: 55, wind_speed: 15.2 },
    { state: 'West Bengal', temperature: 26.2, rainfall: 18.6, humidity: 72, aqi: 98, wind_speed: 14.8 },
  ];
}
