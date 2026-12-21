const express = require('express');
const router = express.Router();
const ReportController = require('../controllers/ReportController');

// Route untuk Invoicing
router.get('/invoice-user', ReportController.getInvoicePerUser);
router.get('/invoice-dept', ReportController.getInvoicePerDepartment);
router.get('/invoice-detail', ReportController.getInvoiceDetail);

// Route untuk Dashboard & Utilization
router.get('/top-callers', ReportController.getTopCallers);
router.get('/cost-drivers', ReportController.getCostDrivers);
router.get('/cost-timeline', ReportController.getCostTimeline);
router.get('/utilization', ReportController.getUtilization);
router.get('/summary', ReportController.getSummary);
router.get('/dashboard-alerts', ReportController.getDashboardAlerts);
router.get('/user-calls/:userId', ReportController.getUserCalls);

// Route untuk log panggilan
router.get('/import-status', ReportController.getImportStatus);
router.get('/call-logs', ReportController.getCallLogs);
router.get('/call-logs/:id/raw', ReportController.getCallLogRaw);

module.exports = router;
