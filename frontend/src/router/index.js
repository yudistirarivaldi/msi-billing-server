import { createRouter, createWebHistory } from 'vue-router';
import { store } from '../store/billingStore';
import Login from '../features/auth/Login.vue';
import Dashboard from '../features/dashboard/Dashboard.vue';
import InvoiceEngine from '../features/invoice/InvoiceEngine.vue';
import CostAnalytics from '../features/analytics/CostAnalytics.vue';
import CallLogs from '../features/calls/CallLogs.vue';
import ImportMonitor from '../features/imports/ImportMonitor.vue';
import MasterUsers from '../features/master/MasterUsers.vue';
import MasterTeams from '../features/master/MasterTeams.vue';
import MasterCallTypes from '../features/master/MasterCallTypes.vue';
import DepartmentProfiles from '../features/master/DepartmentProfiles.vue';
import Accounts from '../features/master/Accounts.vue';
import AuditLog from '../features/master/AuditLog.vue';
import SetupChecklist from '../features/setup/SetupChecklist.vue';

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: Login,
    meta: { guest: true }
  },
  {
    path: '/',
    name: 'Dashboard',
    component: Dashboard,
    meta: { requiresAuth: true }
  },
  {
    path: '/invoice',
    name: 'Invoice',
    component: InvoiceEngine,
    meta: { requiresAuth: true }
  },
  {
    path: '/analytics',
    name: 'Analytics',
    component: CostAnalytics,
    meta: { requiresAuth: true }
  },
  {
    path: '/call-logs',
    name: 'CallLogs',
    component: CallLogs,
    meta: { requiresAuth: true }
  },
  {
    path: '/import-monitor',
    name: 'ImportMonitor',
    component: ImportMonitor,
    meta: { requiresAuth: true }
  },
  {
    path: '/master-users',
    name: 'MasterUsers',
    component: MasterUsers,
    meta: { requiresAuth: true }
  },
  {
    path: '/master-departments',
    redirect: '/department-profiles'
  },
  {
    path: '/department-profiles',
    name: 'DepartmentProfiles',
    component: DepartmentProfiles,
    meta: { requiresAuth: true }
  },
  {
    path: '/master-teams',
    name: 'MasterTeams',
    component: MasterTeams,
    meta: { requiresAuth: true }
  },
  {
    path: '/master-call-types',
    name: 'MasterCallTypes',
    component: MasterCallTypes,
    meta: { requiresAuth: true }
  },
  {
    path: '/accounts',
    name: 'Accounts',
    component: Accounts,
    meta: { requiresAuth: true }
  },
  {
    path: '/audit-log',
    name: 'AuditLog',
    component: AuditLog,
    meta: { requiresAuth: true }
  },
  {
    path: '/setup',
    name: 'SetupChecklist',
    component: SetupChecklist,
    meta: { requiresAuth: true }
  }
];

const router = createRouter({
  history: createWebHistory(),
  routes
});

let isAuthChecked = false;

router.beforeEach(async (to, from, next) => {
  // Jalankan pemeriksaan sesi sekali saja di awal akses aplikasi (pada rute apa pun)
  // untuk mensinkronisasi status autentikasi lokal dengan cookie JWT di backend.
  if (!isAuthChecked) {
    try {
      await store.checkAuth();
    } catch (error) {
      console.error('Initial authentication check failed:', error);
    } finally {
      isAuthChecked = true;
    }
  }

  const isAuthenticated = store.isAuthenticated;

  if (to.meta.requiresAuth && !isAuthenticated) {
    next('/login');
  } else if (to.meta.guest && isAuthenticated) {
    next('/');
  } else {
    next();
  }
});

export default router;
