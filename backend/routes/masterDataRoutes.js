const express = require('express');
const router = express.Router();
const MasterDataController = require('../controllers/MasterDataController');
const DepartmentProfileController = require('../controllers/DepartmentProfileController');
const AccountController = require('../controllers/AccountController');
const SetupController = require('../controllers/SetupController');

// --- Master Call Types Routes ---
router.get('/call-types', MasterDataController.getCallTypes);
router.post('/call-types', MasterDataController.createCallType);
router.put('/call-types/:id', MasterDataController.updateCallType);
router.delete('/call-types/:id', MasterDataController.deleteCallType);

// --- Master Users Routes ---
router.get('/users', MasterDataController.getUsers);
router.post('/users', MasterDataController.createUser);
router.post('/users/sync', MasterDataController.syncUsers);
router.put('/users/:id', MasterDataController.updateUser);
router.delete('/users/:id', MasterDataController.deleteUser);

// --- Master Departments Routes ---
router.get('/departments', MasterDataController.getDepartments);
router.post('/departments', MasterDataController.createDepartment);
router.put('/departments/:id', MasterDataController.updateDepartment);
router.delete('/departments/:id', MasterDataController.deleteDepartment);

// --- Department Profiles (jatah bulanan, rate, PIN) ---
router.get('/department-profiles', DepartmentProfileController.getProfiles);
router.post('/department-profiles', DepartmentProfileController.createProfile);
router.put('/department-profiles/:id', DepartmentProfileController.updateProfile);
router.get('/department-profiles/:id/pins', DepartmentProfileController.getPins);
router.post('/department-profiles/:id/pins', DepartmentProfileController.addPins);
router.get('/department-profiles/:id/usage', DepartmentProfileController.getUsage);
router.get('/department-profiles/:id/events', DepartmentProfileController.getEvents);
router.get('/department-profiles/:id/rates', DepartmentProfileController.getRates);
router.put('/department-profiles/:id/rates', DepartmentProfileController.updateRates);
router.get('/department-profiles/:id/topups', DepartmentProfileController.getTopups);
router.post('/department-profiles/:id/topups', DepartmentProfileController.createTopup);
router.post('/department-profiles/:id/sync', DepartmentProfileController.syncProfile);
router.put('/department-pins/:id', DepartmentProfileController.updatePin);
router.delete('/department-pins/:id', DepartmentProfileController.deletePin);
router.post('/department-pins/:id/move', DepartmentProfileController.movePin);

// --- Master Teams Routes ---
router.get('/teams', MasterDataController.getTeams);
router.post('/teams', MasterDataController.createTeam);
router.put('/teams/:id', MasterDataController.updateTeam);
router.delete('/teams/:id', MasterDataController.deleteTeam);

// --- Login Accounts ---
router.get('/accounts', AccountController.getAccounts);
router.post('/accounts', AccountController.createAccount);
router.put('/accounts/:id', AccountController.updateAccount);
router.delete('/accounts/:id', AccountController.deleteAccount);

// --- Setup checklist (status tiap langkah setup)
router.get('/setup-status', SetupController.getStatus);

// --- Audit Log (riwayat perubahan master data) ---
router.get('/audit-logs', MasterDataController.getAuditLogs);

module.exports = router;
