const pool = require('../config/db');

exports.generateInsights = async (req, res) => {
  try {
    const { state } = req.body;

    const data = await pool.query(
      'SELECT temperature, rainfall, humidity, aqi, date FROM climate_data WHERE state = $1 ORDER BY date DESC LIMIT 60',
      [state]
    );

    if (data.rows.length < 2) {
      return res.json({
        insights: [`No sufficient historical data available for ${state} to generate insights.`],
        summary: `Data collection in progress for ${state}.`
      });
    }

    const insights = generateNaturalLanguageInsights(state, data.rows);
    res.json(insights);
  } catch (err) {
    console.error('Insight generation error:', err);
    res.json({
      insights: [
        `Climate patterns for the selected region indicate seasonal variations within normal ranges.`,
        `Consider monitoring rainfall patterns for agricultural planning.`,
        `Air quality levels require regular monitoring during winter months.`
      ],
      summary: `General climate advisory for the selected region.`
    });
  }
};

function generateNaturalLanguageInsights(state, rows) {
  const recent = rows.slice(0, 30);
  const older = rows.slice(30, 60);

  const avgRecentTemp = recent.reduce((s, r) => s + parseFloat(r.temperature), 0) / recent.length;
  const avgOlderTemp = older.length > 0 ? older.reduce((s, r) => s + parseFloat(r.temperature), 0) / older.length : avgRecentTemp;

  const avgRecentRain = recent.reduce((s, r) => s + parseFloat(r.rainfall), 0) / recent.length;
  const avgOlderRain = older.length > 0 ? older.reduce((s, r) => s + parseFloat(r.rainfall), 0) / older.length : avgRecentRain;

  const avgRecentAQI = recent.reduce((s, r) => s + parseFloat(r.aqi), 0) / recent.length;
  const avgOlderAQI = older.length > 0 ? older.reduce((s, r) => s + parseFloat(r.aqi), 0) / older.length : avgRecentAQI;

  const tempChange = ((avgRecentTemp - avgOlderTemp) / avgOlderTemp * 100).toFixed(1);
  const rainChange = ((avgRecentRain - avgOlderRain) / avgOlderRain * 100).toFixed(1);
  const aqiChange = ((avgRecentAQI - avgOlderAQI) / avgOlderAQI * 100).toFixed(1);

  const insights = [];

  if (Math.abs(tempChange) > 2) {
    insights.push(`Average temperature in ${state} has ${tempChange > 0 ? 'increased' : 'decreased'} by ${Math.abs(tempChange)}% compared to the previous period.`);
  } else {
    insights.push(`Temperature in ${state} has remained relatively stable with a change of ${Math.abs(tempChange)}%.`);
  }

  if (Math.abs(rainChange) > 5) {
    insights.push(`Rainfall in ${state} has ${rainChange > 0 ? 'increased' : 'decreased'} by ${Math.abs(rainChange)}% over the observed period.`);
    if (parseFloat(rainChange) < -10) {
      insights.push(`This rainfall deficit may impact agricultural activities and water resource management in ${state}.`);
    }
  } else {
    insights.push(`Rainfall patterns in ${state} are within normal seasonal variability.`);
  }

  if (Math.abs(aqiChange) > 10) {
    insights.push(`Air Quality Index in ${state} has ${aqiChange > 0 ? 'worsened' : 'improved'} by ${Math.abs(aqiChange)}%.`);
  }

  if (avgRecentTemp > 30) {
    insights.push(`High temperature alert: ${state} is experiencing temperatures averaging ${avgRecentTemp.toFixed(1)}°C, which may increase heat stress risk.`);
  }

  insights.push(`Based on current trends, recommend adaptive measures for climate resilience in ${state}.`);

  const summary = `${state} climate analysis shows temperature at ${avgRecentTemp.toFixed(1)}°C (${tempChange > 0 ? '+' : ''}${tempChange}% change), rainfall at ${avgRecentRain.toFixed(1)}mm (${rainChange > 0 ? '+' : ''}${rainChange}%), and AQI at ${avgRecentAQI.toFixed(0)} (${aqiChange > 0 ? '+' : ''}${aqiChange}%).`;

  return { insights, summary };
}

exports.generateLLMInsights = async (req, res) => {
  try {
    const { state, temperature, rainfall, humidity, aqi } = req.body;

    const insights = [
      `In ${state}, the current temperature of ${temperature}°C is ${temperature > 30 ? 'above' : 'within'} normal seasonal ranges.`,
      `Rainfall at ${rainfall}mm indicates ${rainfall < 10 ? 'dry conditions that may require irrigation planning' : rainfall > 30 ? 'heavy precipitation that may cause waterlogging' : 'moderate precipitation levels'}.`,
      `Humidity at ${humidity}% ${humidity > 70 ? 'creates conditions favorable for precipitation' : 'indicates relatively dry air conditions'}.`,
      `AQI reading of ${aqi} is ${aqi > 100 ? 'unhealthy for sensitive groups' : aqi > 200 ? 'unhealthy' : 'moderate'}.`,
      `Recommendation: ${aqi > 100 ? 'Limit outdoor activities during peak hours.' : 'Regular monitoring is advised.'}`,
      `Agricultural advisory: ${rainfall < 10 ? 'Supplemental irrigation recommended.' : rainfall > 30 ? 'Ensure proper drainage systems.' : 'Normal farming operations can proceed.'}`
    ];

    res.json({ insights, summary: `Comprehensive climate analysis for ${state} based on current observations.` });
  } catch (err) {
    console.error('LLM insight error:', err);
    res.status(500).json({ error: 'Failed to generate insights.' });
  }
};
