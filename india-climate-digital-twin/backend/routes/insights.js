const express = require('express');
const router = express.Router();
const insightController = require('../controllers/insightController');

router.post('/generate', insightController.generateInsights);
router.post('/llm', insightController.generateLLMInsights);

module.exports = router;
