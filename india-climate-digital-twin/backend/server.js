const express = require('express');
const cors = require('cors');
require('dotenv').config();
const db = require('./config/db');

const authRoutes = require('./routes/auth');
const climateRoutes = require('./routes/climate');
const predictionRoutes = require('./routes/predictions');
const simulationRoutes = require('./routes/simulations');
const riskRoutes = require('./routes/risk');
const insightRoutes = require('./routes/insights');
const reportRoutes = require('./routes/reports');
const alertRoutes = require('./routes/alerts');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/api/auth', authRoutes);
app.use('/api/climate', climateRoutes);
app.use('/api/predict', predictionRoutes);
app.use('/api/simulate', simulationRoutes);
app.use('/api/risk-assessment', riskRoutes);
app.use('/api/insights', insightRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/alerts', alertRoutes);

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'India Climate Digital Twin API',
    version: '1.0.0',
    database: db.isUsingSQLite() ? 'sqlite' : 'postgresql',
  });
});

app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error.' });
});

async function start() {
  await db.connect();
  app.listen(PORT, () => {
    console.log(`India Climate Digital Twin API running on port ${PORT}`);
  });
}

start();

module.exports = app;
