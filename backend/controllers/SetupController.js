const db = require('../models');
const { QueryTypes } = require('sequelize');
const cucm = require('../services/cucmService');
const { currentPeriod, budgetsFor } = require('../services/departmentUsage');

const one = (sql, replacements = {}) => db.sequelize.query(sql, { replacements, type: QueryTypes.SELECT }).then(r => r[0]);
const n = (v) => Number(v || 0);

// Setup checklist: status of each deployment/configuration step, read from the data so skipped steps show up.
// status: done | todo (needs action) | info (optional, for review only)
exports.getStatus = async (req, res) => {
  try {
    const [accounts, facs, lastImport, failedImports, types, depts, budgets, unassigned, pins] = await Promise.all([
      one(`SELECT COUNT(*) FILTER (WHERE username <> 'admin') AS other FROM users`),
      one(`SELECT COUNT(*) FILTER (WHERE fac_uuid IS NOT NULL) AS synced FROM master_users_extensions`),
      one(`SELECT status, created_at FROM cdr_import_logs ORDER BY created_at DESC LIMIT 1`),
      one(`SELECT COUNT(*) AS n FROM cdr_import_logs WHERE status = 'failed' AND created_at > NOW() - INTERVAL '7 days'`),
      one(`SELECT COUNT(*) FILTER (WHERE is_active) AS active,
                  COUNT(*) FILTER (WHERE is_active AND scope <> 'Internal' AND COALESCE(rate_per_second, 0) = 0) AS no_rate
           FROM master_call_types`),
      one(`SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE COALESCE(TRIM(pic_email), '') = '') AS no_pic,
                  COUNT(*) FILTER (WHERE enforce_level IS NOT NULL) AS own_level,
                  COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM master_department_call_types r WHERE r.department_id = d.id AND r.rate_per_second IS NOT NULL)) AS custom_rates
           FROM master_departments d`),
      budgetsFor(currentPeriod()),
      one(`SELECT COUNT(*) AS n FROM master_users_extensions u
           WHERE u.pin IS NOT NULL AND NOT EXISTS (SELECT 1 FROM master_department_pins p WHERE p.pin = u.pin)`),
      one(`SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE p.user_quota IS NULL) AS no_quota,
                  COUNT(*) FILTER (WHERE p.is_excluded) AS excl_dept, COUNT(*) FILTER (WHERE p.is_user_excluded) AS excl_user
           FROM master_department_pins p`)
    ]);
    const noBudget = n(depts.total) - [...budgets.values()].filter(v => v > 0).length;

    const steps = [
      { id: '2', stage: 'Platform setup', title: 'Admin account', link: '/accounts',
        status: n(accounts.other) ? 'done' : 'todo',
        detail: n(accounts.other) ? `${n(accounts.other)} account(s) besides the default admin` : 'Only the default admin account exists. Create a personal admin account.' },
      { id: '3', stage: 'Platform setup', title: 'SFTP and CDR import', link: '/import-monitor',
        status: !lastImport || lastImport.status === 'failed' ? 'todo' : 'done', at: lastImport?.created_at,
        detail: !lastImport ? 'No CDR file imported yet. Check that CUCM sends CDR files to the SFTP folder.'
          : `Last import: ${lastImport.status}` + (n(failedImports.n) ? ` · ${n(failedImports.n)} failed in the last 7 days` : '') },
      { id: '4', stage: 'Platform setup', title: 'CUCM API identity',
        status: cucm.isConfigured() ? 'done' : 'todo',
        detail: cucm.isConfigured() ? 'CUCM_URL, CUCM_USER and CUCM_PASSWORD are set' : 'Set CUCM_URL, CUCM_USER and CUCM_PASSWORD in the server .env, then restart the API.' },
      { id: '5', stage: 'Platform setup', title: 'FAC sync from CUCM', link: '/master-users',
        status: n(facs.synced) ? 'done' : 'todo',
        detail: n(facs.synced) ? `${n(facs.synced)} PIN(s) synced from CUCM` : 'No PIN synced yet. Run Sync on the Users Profile page.' },
      { id: '6a', stage: 'Reference data & PINs', title: 'Call categories and rates', link: '/master-call-types',
        status: !n(types.active) || n(types.no_rate) ? 'todo' : 'done',
        detail: !n(types.active) ? 'No active call type.' : n(types.no_rate) ? `${n(types.no_rate)} billable call type(s) have no rate` : `${n(types.active)} active call type(s), all billable ones have a rate` },
      { id: '6b', stage: 'Reference data & PINs', title: 'Departments, PIC and budget', link: '/department-profiles',
        status: !n(depts.total) || n(depts.no_pic) || noBudget ? 'todo' : 'done',
        detail: !n(depts.total) ? 'No department yet.'
          : ([n(depts.no_pic) && `${n(depts.no_pic)} without PIC email`, noBudget && `${noBudget} without a budget this month`].filter(Boolean).join(' · ') || `${n(depts.total)} department(s), all with PIC email and budget`)
            + ` · ${n(depts.custom_rates)} with custom call rates` },
      { id: '7a', stage: 'PIN assignment', title: 'PINs in a department', link: '/department-profiles',
        status: n(unassigned.n) ? 'todo' : 'done',
        detail: n(unassigned.n) ? `${n(unassigned.n)} PIN(s) not in any department. Their calls are billed without a department.` : 'Every PIN is in a department' },
      { id: '8', stage: 'Department Profile enforcement', title: 'User quota and Exclude', link: '/department-profiles',
        status: 'info',
        detail: `${n(pins.total)} PIN(s) in departments · ${n(pins.no_quota)} without user quota · ${n(pins.excl_dept)} Excl. dept · ${n(pins.excl_user)} Excl. user · ${n(depts.own_level)} department(s) with their own enforcing level` }
    ];
    res.json({ steps });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
