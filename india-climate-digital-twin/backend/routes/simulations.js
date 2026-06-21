const express = require('express');
const router = express.Router();
const simulationController = require('../controllers/simulationController');

router.post('/', simulationController.runSimulation);
router.get('/', simulationController.getSimulations);
router.get('/:id', simulationController.getSimulationById);

module.exports = router;
