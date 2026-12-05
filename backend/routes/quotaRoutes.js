const express = require('express');
const router = express.Router();
const QuotaController = require('../controllers/QuotaController');

router.get('/overview', QuotaController.getOverview);
router.post('/users/:id/block', QuotaController.block);
router.post('/users/:id/unblock', QuotaController.unblock);

module.exports = router;
