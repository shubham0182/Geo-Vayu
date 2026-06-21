const express = require('express');
const router = express.Router();
const predictionController = require('../controllers/predictionController');

router.post('/temperature', predictionController.predictTemperature);
router.post('/rainfall', predictionController.predictRainfall);
router.post('/aqi', predictionController.predictAQI);

module.exports = router;
