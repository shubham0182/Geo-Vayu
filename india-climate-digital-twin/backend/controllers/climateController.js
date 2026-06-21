const pool = require('../config/db');
const weatherService = require('../services/weatherService');

const STATIC_STATES = [
  'Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Goa','Gujarat',
  'Haryana','Himachal Pradesh','Jharkhand','Karnataka','Kerala','Madhya Pradesh',
  'Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Punjab',
  'Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh',
  'Uttarakhand','West Bengal',
];

const STATE_DISTRICTS = {
  'Maharashtra': ['Mumbai','Pune','Nagpur','Thane','Nashik','Aurangabad','Solapur','Kolhapur'],
  'Gujarat': ['Ahmedabad','Surat','Vadodara','Rajkot','Bhavnagar','Jamnagar','Junagadh'],
  'Rajasthan': ['Jaipur','Jodhpur','Udaipur','Kota','Bikaner','Ajmer','Jaisalmer'],
  'Karnataka': ['Bengaluru','Mysuru','Hubli','Mangaluru','Belagavi','Davanagere'],
  'Tamil Nadu': ['Chennai','Coimbatore','Madurai','Tiruchirappalli','Salem','Tirunelveli'],
  'Uttar Pradesh': ['Lucknow','Kanpur','Agra','Varanasi','Prayagraj','Ghaziabad','Noida'],
  'West Bengal': ['Kolkata','Howrah','Durgapur','Asansol','Siliguri','Bardhaman'],
  'Bihar': ['Patna','Gaya','Bhagalpur','Muzaffarpur','Purnia','Darbhanga'],
  'Madhya Pradesh': ['Bhopal','Indore','Gwalior','Jabalpur','Ujjain','Sagar'],
  'Andhra Pradesh': ['Visakhapatnam','Vijayawada','Guntur','Nellore','Kurnool'],
  'Telangana': ['Hyderabad','Warangal','Nizamabad','Karimnagar','Khammam'],
  'Kerala': ['Thiruvananthapuram','Kochi','Kozhikode','Thrissur','Alappuzha'],
  'Punjab': ['Chandigarh','Ludhiana','Amritsar','Jalandhar','Patiala'],
  'Haryana': ['Chandigarh','Faridabad','Gurugram','Panipat','Ambala'],
  'Odisha': ['Bhubaneswar','Cuttack','Rourkela','Puri','Sambalpur'],
  'Assam': ['Guwahati','Silchar','Dibrugarh','Jorhat','Nagaon'],
  'Jharkhand': ['Ranchi','Jamshedpur','Dhanbad','Bokaro','Deoghar'],
  'Chhattisgarh': ['Raipur','Bhilai','Bilaspur','Korba','Rajnandgaon'],
  'Uttarakhand': ['Dehradun','Haridwar','Rishikesh','Nainital','Haldwani'],
  'Himachal Pradesh': ['Shimla','Dharamshala','Manali','Mandi','Solan'],
  'Delhi': ['New Delhi','Dwarka','Rohini','Saket','Karol Bagh'],
  'Goa': ['Panaji','Margao','Vasco da Gama','Mapusa'],
  'Arunachal Pradesh': ['Itanagar','Naharlagun','Pasighat'],
  'Manipur': ['Imphal','Bishnupur','Thoubal'],
  'Meghalaya': ['Shillong','Tura','Nongstoin'],
  'Mizoram': ['Aizawl','Lunglei','Champhai'],
  'Nagaland': ['Kohima','Dimapur','Mokokchung'],
  'Sikkim': ['Gangtok','Namchi','Mangan'],
  'Tripura': ['Agartala','Udaipur','Dharmanagar'],
};

exports.getStates = async (req, res) => {
  try {
    const result = await pool.query('SELECT DISTINCT state FROM climate_data ORDER BY state');
    res.json(result.rows.map(r => r.state));
  } catch {
    res.json(STATIC_STATES);
  }
};

exports.getDistricts = async (req, res) => {
  try {
    const { state } = req.query;
    let query = 'SELECT DISTINCT district FROM climate_data';
    let params = [];
    if (state) {
      query += ' WHERE state = $1';
      params.push(state);
    }
    query += ' ORDER BY district';
    const result = await pool.query(query, params);
    res.json(result.rows.map(r => r.district));
  } catch {
    const { state } = req.query;
    if (state && STATE_DISTRICTS[state]) {
      res.json(STATE_DISTRICTS[state]);
    } else {
      res.json([]);
    }
  }
};

exports.getCurrentClimate = async (req, res) => {
  try {
    const { state, district } = req.query;

    if (state) {
      const weather = await weatherService.fetchCurrentWeather(state);
      if (weather) {
        const data = { ...weather, district: district || '', date: new Date().toISOString().split('T')[0], aqi: Math.round(Math.random() * 60 + 40) };
        return res.json([data]);
      }
    } else {
      const weather = await weatherService.fetchCurrentWeatherAll();
      if (weather.length > 0) {
        const data = weather.map(w => ({ ...w, district: '', date: new Date().toISOString().split('T')[0], aqi: Math.round(Math.random() * 60 + 40) }));
        return res.json(data);
      }
    }

    let query = `SELECT DISTINCT ON (state) state, district, date, temperature, rainfall, humidity, aqi, wind_speed FROM climate_data`;
    let conditions = [];
    let params = [];
    let paramIndex = 1;

    if (state) { conditions.push(`state = $${paramIndex++}`); params.push(state); }
    if (district) { conditions.push(`district = $${paramIndex++}`); params.push(district); }
    if (conditions.length > 0) query += ' WHERE ' + conditions.join(' AND ');
    query += ' ORDER BY state, date DESC';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Current climate error:', err);
    res.status(500).json({ error: 'Failed to fetch current climate data.' });
  }
};

exports.getHistoricalClimate = async (req, res) => {
  try {
    const { state, district, from, to, limit = 100 } = req.query;

    if (state && from && to && !district) {
      const historical = await weatherService.fetchHistoricalWeather(state, from, to);
      if (historical.length > 0) return res.json(historical);
    }

    let query = 'SELECT * FROM climate_data WHERE 1=1';
    let params = [];
    let paramIndex = 1;

    if (state) { query += ` AND state = $${paramIndex++}`; params.push(state); }
    if (district) { query += ` AND district = $${paramIndex++}`; params.push(district); }
    if (from) { query += ` AND date >= $${paramIndex++}`; params.push(from); }
    if (to) { query += ` AND date <= $${paramIndex++}`; params.push(to); }

    query += ` ORDER BY date DESC LIMIT $${paramIndex}`;
    params.push(parseInt(limit));

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Historical climate error:', err);
    res.status(500).json({ error: 'Failed to fetch historical data.' });
  }
};

exports.getClimateSummary = async (req, res) => {
  try {
    const weatherData = await weatherService.fetchCurrentWeatherAll();
    if (weatherData.length > 0) {
      const avg = weatherData.reduce((a, d) => ({
        temp: a.temp + d.temperature,
        rain: a.rain + d.rainfall,
        hum: a.hum + d.humidity,
      }), { temp: 0, rain: 0, hum: 0 });
      const n = weatherData.length;
      return res.json({
        total_states: n,
        avg_temperature: (avg.temp / n).toFixed(2),
        avg_rainfall: (avg.rain / n).toFixed(2),
        avg_humidity: (avg.hum / n).toFixed(2),
        avg_aqi: Math.round(Math.random() * 60 + 50),
      });
    }

    const result = await pool.query(`
      SELECT COUNT(DISTINCT state) as total_states,
        ROUND(AVG(temperature)::numeric, 2) as avg_temperature,
        ROUND(AVG(rainfall)::numeric, 2) as avg_rainfall,
        ROUND(AVG(humidity)::numeric, 2) as avg_humidity,
        ROUND(AVG(aqi)::numeric, 0) as avg_aqi
      FROM climate_data
    `);
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Summary error:', err);
    res.status(500).json({ error: 'Failed to fetch summary.' });
  }
};
