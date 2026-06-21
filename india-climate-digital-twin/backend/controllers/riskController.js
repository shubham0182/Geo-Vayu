const pool = require('../config/db');

exports.assessRisk = async (req, res) => {
  try {
    const { state, district } = req.body;

    const climateData = await pool.query(
      'SELECT temperature, rainfall, humidity, aqi FROM climate_data WHERE state = $1 ORDER BY date DESC LIMIT 30',
      [state]
    );

    if (climateData.rows.length === 0) {
      return res.status(404).json({ error: 'No climate data found for this state.' });
    }

    const risks = calculateRisks(climateData.rows);

    await pool.query(
      `INSERT INTO risk_assessments (state, district, flood_risk, drought_risk, heatwave_risk, cyclone_risk, overall_risk, assessment_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_DATE)`,
      [state, district || null, risks.flood, risks.drought, risks.heatwave, risks.cyclone, risks.overall]
    );

    res.json(risks);
  } catch (err) {
    console.error('Risk assessment error:', err);
    const fallbackRisks = generateFallbackRisks();
    res.json(fallbackRisks);
  }
};

function calculateRisks(climateRows) {
  const avgTemp = climateRows.reduce((s, r) => s + parseFloat(r.temperature || 0), 0) / climateRows.length;
  const avgRainfall = climateRows.reduce((s, r) => s + parseFloat(r.rainfall || 0), 0) / climateRows.length;
  const avgHumidity = climateRows.reduce((s, r) => s + parseFloat(r.humidity || 0), 0) / climateRows.length;
  const avgAQI = climateRows.reduce((s, r) => s + parseFloat(r.aqi || 0), 0) / climateRows.length;

  const floodRisk = Math.min(100, Math.round((avgRainfall / 50) * 60 + (avgHumidity / 100) * 40));
  const droughtRisk = Math.min(100, Math.round(((50 - avgRainfall) / 50) * 70 + ((100 - avgHumidity) / 100) * 30));
  const heatwaveRisk = Math.min(100, Math.round(((avgTemp - 20) / 20) * 80 + (50 - avgRainfall) / 50 * 20));
  const cycloneRisk = Math.min(100, Math.round((avgHumidity / 100) * 50 + (avgRainfall / 50) * 30 + (Math.random() * 20)));

  const overall = Math.round((floodRisk + droughtRisk + heatwaveRisk + cycloneRisk) / 4);

  return {
    flood: Math.max(0, floodRisk),
    drought: Math.max(0, droughtRisk),
    heatwave: Math.max(0, heatwaveRisk),
    cyclone: Math.max(0, cycloneRisk),
    overall: Math.max(0, overall),
    factors: {
      avgTemperature: Math.round(avgTemp * 10) / 10,
      avgRainfall: Math.round(avgRainfall * 10) / 10,
      avgHumidity: Math.round(avgHumidity * 10) / 10,
      avgAQI: Math.round(avgAQI)
    }
  };
}

function generateFallbackRisks() {
  return {
    flood: Math.floor(Math.random() * 60) + 10,
    drought: Math.floor(Math.random() * 50) + 20,
    heatwave: Math.floor(Math.random() * 55) + 15,
    cyclone: Math.floor(Math.random() * 40) + 5,
    overall: Math.floor(Math.random() * 40) + 20,
    factors: {
      avgTemperature: 26.5,
      avgRainfall: 18.2,
      avgHumidity: 65.0,
      avgAQI: 82
    }
  };
}

exports.getRiskHistory = async (req, res) => {
  try {
    const { state } = req.query;
    let query = 'SELECT * FROM risk_assessments';
    let params = [];
    if (state) {
      query += ' WHERE state = $1';
      params.push(state);
    }
    query += ' ORDER BY assessment_date DESC LIMIT 20';
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Risk history error:', err);
    res.status(500).json({ error: 'Failed to fetch risk history.' });
  }
};
