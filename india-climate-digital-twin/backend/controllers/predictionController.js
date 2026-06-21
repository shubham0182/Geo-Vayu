const axios = require('axios');

const PYTHON_AI_URL = process.env.PYTHON_AI_URL || 'http://localhost:8000';

exports.predictTemperature = async (req, res) => {
  try {
    const { state, days = 30 } = req.body;
    const response = await axios.post(`${PYTHON_AI_URL}/predict/temperature`, { state, days });
    res.json(response.data);
  } catch (err) {
    console.error('Temperature prediction error:', err);
    res.status(500).json({
      predictions: generateFallbackPredictions('temperature', days),
      confidence: 0.75,
      source: 'fallback'
    });
  }
};

exports.predictRainfall = async (req, res) => {
  try {
    const { state, days = 30 } = req.body;
    const response = await axios.post(`${PYTHON_AI_URL}/predict/rainfall`, { state, days });
    res.json(response.data);
  } catch (err) {
    console.error('Rainfall prediction error:', err);
    res.status(500).json({
      predictions: generateFallbackPredictions('rainfall', days),
      confidence: 0.7,
      source: 'fallback'
    });
  }
};

exports.predictAQI = async (req, res) => {
  try {
    const { state, days = 30 } = req.body;
    const response = await axios.post(`${PYTHON_AI_URL}/predict/aqi`, { state, days });
    res.json(response.data);
  } catch (err) {
    console.error('AQI prediction error:', err);
    res.status(500).json({
      predictions: generateFallbackPredictions('aqi', days),
      confidence: 0.65,
      source: 'fallback'
    });
  }
};

function generateFallbackPredictions(type, days) {
  const predictions = [];
  const now = new Date();
  let baseValue, variance;

  switch (type) {
    case 'temperature':
      baseValue = 26;
      variance = 4;
      break;
    case 'rainfall':
      baseValue = 15;
      variance = 10;
      break;
    case 'aqi':
      baseValue = 80;
      variance = 20;
      break;
    default:
      baseValue = 50;
      variance = 15;
  }

  for (let i = 0; i < days; i++) {
    const date = new Date(now);
    date.setDate(date.getDate() + i);
    const seasonalFactor = Math.sin((date.getMonth() / 12) * Math.PI * 2) * variance * 0.5;
    const noise = (Math.random() - 0.5) * variance;
    const value = Math.max(0, baseValue + seasonalFactor + noise);
    predictions.push({
      date: date.toISOString().split('T')[0],
      value: Math.round(value * 100) / 100
    });
  }

  return predictions;
}
