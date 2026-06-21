const pool = require('../config/db');
const axios = require('axios');

exports.runSimulation = async (req, res) => {
  try {
    const { state, district, dateRange, scenarios, userId } = req.body;

    const results = generateSimulationResults(state, district, dateRange, scenarios);

    const saved = await pool.query(
      'INSERT INTO simulations (user_id, scenario_name, parameters, results) VALUES ($1, $2, $3, $4) RETURNING id',
      [userId || null, `Sim-${state}-${Date.now()}`, JSON.stringify(req.body), JSON.stringify(results)]
    );

    res.json({
      simulationId: saved.rows[0].id,
      results
    });
  } catch (err) {
    console.error('Simulation error:', err);
    res.status(500).json({ error: 'Simulation failed.' });
  }
};

function generateSimulationResults(state, district, dateRange, scenarios) {
  const results = {};
  const baseTemp = 26;
  const baseRainfall = 15;
  const baseHumidity = 60;

  const tempScenario = scenarios?.temperature || '+1°C';
  const rainfallScenario = scenarios?.rainfall || 'Medium';
  const emissionScenario = scenarios?.emissions || 'Moderate';

  const tempOffset = parseFloat(tempScenario) || 1;
  const rainfallFactor = rainfallScenario === 'Low' ? 0.7 : rainfallScenario === 'High' ? 1.3 : 1.0;
  const emissionFactor = emissionScenario === 'Low Carbon' ? 0.8 : emissionScenario === 'High Carbon' ? 1.4 : 1.0;

  const months = (dateRange && dateRange[0] && dateRange[1])
    ? Math.ceil((new Date(dateRange[1]) - new Date(dateRange[0])) / (30 * 24 * 60 * 60 * 1000))
    : 12;

  for (let m = 0; m < months; m++) {
    const date = new Date();
    date.setMonth(date.getMonth() + m);
    const seasonFactor = Math.sin((date.getMonth() / 12) * Math.PI * 2);

    results[`month_${m + 1}`] = {
      month: date.toLocaleString('default', { month: 'short' }),
      temperature: Math.round((baseTemp + tempOffset + seasonFactor * 3) * 10) / 10,
      rainfall: Math.round(Math.max(0, baseRainfall * rainfallFactor * (1 + seasonFactor * 0.3)) * 10) / 10,
      humidity: Math.round(Math.min(100, baseHumidity + tempOffset * 2 + seasonFactor * 10) * 10) / 10,
      windSpeed: Math.round((10 + tempOffset * 1.5 + Math.random() * 5) * 10) / 10,
      aqi: Math.round((60 + tempOffset * 8 + (1 - rainfallFactor) * 20) * emissionFactor)
    };
  }

  return results;
}

exports.getSimulations = async (req, res) => {
  try {
    const { userId } = req.query;
    let query = 'SELECT * FROM simulations';
    let params = [];
    if (userId) {
      query += ' WHERE user_id = $1';
      params.push(userId);
    }
    query += ' ORDER BY created_at DESC LIMIT 50';
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Get simulations error:', err);
    res.status(500).json({ error: 'Failed to fetch simulations.' });
  }
};

exports.getSimulationById = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('SELECT * FROM simulations WHERE id = $1', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Simulation not found.' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Get simulation error:', err);
    res.status(500).json({ error: 'Failed to fetch simulation.' });
  }
};
