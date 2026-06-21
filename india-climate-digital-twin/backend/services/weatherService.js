const axios = require('axios');

const STATE_COORDS = {
  'Andhra Pradesh': [15.9129, 79.7400], 'Arunachal Pradesh': [28.2180, 94.7278],
  'Assam': [26.2006, 92.9376], 'Bihar': [25.0961, 85.3131],
  'Chhattisgarh': [21.2787, 81.8661], 'Delhi': [28.7041, 77.1025],
  'Goa': [15.4909, 73.8278], 'Gujarat': [22.2587, 71.1924],
  'Haryana': [29.0588, 76.0856], 'Himachal Pradesh': [31.1048, 77.1734],
  'Jharkhand': [23.6102, 85.2799], 'Karnataka': [15.3173, 75.7139],
  'Kerala': [10.8505, 76.2711], 'Madhya Pradesh': [22.9734, 78.6569],
  'Maharashtra': [19.7515, 75.7139], 'Manipur': [24.6637, 93.9063],
  'Meghalaya': [25.4670, 91.3662], 'Mizoram': [23.1645, 92.9376],
  'Nagaland': [25.6090, 94.7278], 'Odisha': [20.9517, 85.0985],
  'Punjab': [31.1471, 75.3412], 'Rajasthan': [27.0238, 74.2179],
  'Sikkim': [27.5330, 88.5122], 'Tamil Nadu': [11.1271, 78.6569],
  'Telangana': [18.1124, 79.0193], 'Tripura': [23.9408, 91.9882],
  'Uttar Pradesh': [26.8467, 80.9462], 'Uttarakhand': [30.0668, 79.0193],
  'West Bengal': [22.9868, 87.8550],
};

const BASE_URL = process.env.WEATHER_API_BASE || 'https://api.open-meteo.com/v1';

async function fetchCurrentWeather(state) {
  const coords = STATE_COORDS[state];
  if (!coords) return null;
  try {
    const { data } = await axios.get(`${BASE_URL}/forecast`, {
      params: {
        latitude: coords[0],
        longitude: coords[1],
        current: 'temperature_2m,relativehumidity_2m,precipitation,windspeed_10m',
        timezone: 'auto',
      },
      timeout: 5000,
    });
    if (!data.current) return null;
    return {
      state,
      temperature: data.current.temperature_2m,
      humidity: data.current.relativehumidity_2m,
      rainfall: data.current.precipitation || 0,
      wind_speed: data.current.windspeed_10m || 0,
    };
  } catch {
    return null;
  }
}

async function fetchCurrentWeatherAll() {
  const results = [];
  for (const state of Object.keys(STATE_COORDS)) {
    const weather = await fetchCurrentWeather(state);
    if (weather) results.push(weather);
    await new Promise(r => setTimeout(r, 200));
  }
  return results;
}

async function fetchHistoricalWeather(state, from, to) {
  const coords = STATE_COORDS[state];
  if (!coords) return [];
  try {
    const { data } = await axios.get(`https://archive-api.open-meteo.com/v1/archive`, {
      params: {
        latitude: coords[0],
        longitude: coords[1],
        start_date: from,
        end_date: to,
        daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum',
        timezone: 'auto',
      },
      timeout: 5000,
    });
    if (!data.daily) return [];
    return data.daily.time.map((date, i) => ({
      date,
      state,
      temperature: ((data.daily.temperature_2m_max[i] || 0) + (data.daily.temperature_2m_min[i] || 0)) / 2,
      rainfall: data.daily.precipitation_sum[i] || 0,
    }));
  } catch {
    return [];
  }
}

module.exports = { fetchCurrentWeather, fetchCurrentWeatherAll, fetchHistoricalWeather, STATE_COORDS };
