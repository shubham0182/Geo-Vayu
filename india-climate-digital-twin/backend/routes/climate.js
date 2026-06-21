const express = require('express');
const router = express.Router();
const climateController = require('../controllers/climateController');

router.get('/states', climateController.getStates);
router.get('/districts', climateController.getDistricts);
router.get('/current', climateController.getCurrentClimate);
router.get('/historical', climateController.getHistoricalClimate);
router.get('/summary', climateController.getClimateSummary);

module.exports = router;
