const express = require('express');
const router = express.Router();
const MasterDataController = require('../controllers/MasterDataController');
const DepartmentProfileController = require('../controllers/DepartmentProfileController');
const AccountController = require('../controllers/AccountController');

// --- Master Tariff Routes ---
router.get('/tariffs', MasterDataController.getTariffs);
router.post('/tariffs', MasterDataController.createTariff);
router.put('/tariffs/:id', MasterDataController.updateTariff);
router.delete('/tariffs/:id', MasterDataController.deleteTariff);

// --- Master Call Types Routes ---
router.get('/call-types', MasterDataController.getCallTypes);
router.post('/call-types', MasterDataController.createCallType);
router.put('/call-types/:id', MasterDataController.updateCallType);
router.delete('/call-types/:id', MasterDataController.deleteCallType);

// --- Master Users Routes ---
router.get('/users', MasterDataController.getUsers);
router.post('/users', MasterDataController.createUser);
router.put('/users/:id', MasterDataController.updateUser);
router.put('/users/:id/quota', MasterDataController.updateUserQuota);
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
router.post('/department-profiles/:id/limit', DepartmentProfileController.limitProfile);
router.post('/department-profiles/:id/restore', DepartmentProfileController.restoreProfile);
router.put('/department-pins/:id', DepartmentProfileController.updatePin);
router.delete('/department-pins/:id', DepartmentProfileController.deletePin);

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

module.exports = router;
