const express = require('express');
const dashboardController = require('./dashboard.controller');
const { protect } = require('../../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/stats', dashboardController.getStats);
router.get('/deployments', dashboardController.getDeploymentAnalytics);
router.get('/incidents', dashboardController.getIncidentAnalytics);

module.exports = router;
