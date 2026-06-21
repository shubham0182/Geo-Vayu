const express = require('express');
const router = express.Router();
const riskController = require('../controllers/riskController');

router.post('/assessment', riskController.assessRisk);
router.get('/history', riskController.getRiskHistory);

module.exports = router;
