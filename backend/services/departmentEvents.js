'use strict';

const db = require('../models');
const log = require('../logger').child({ label: 'EVENT' });

// Mencatat satu kejadian departemen. Gagal mencatat tidak boleh menggagalkan aksi aslinya.
// `by` kosong dianggap sistem (cron / import CDR). pin diisi bila event tentang satu PIN (scope User di Event Logs).
async function logEvent(departmentId, type, message, by, pin = null) {
  try {
    await db.masterdepartmentevent.create({ department_id: departmentId, type, message: String(message).slice(0, 500), created_by: by || 'system', pin });
  } catch (error) {
    log.warn(`Could not record ${type} event for department ${departmentId}: ${error.message}`);
  }
}

// Riwayat perubahan master data (Audit Log). area: call_type | user | department | team | account. Gagal mencatat tidak menggagalkan aksi.
async function logAudit(area, message, by) {
  try {
    await db.auditlog.create({ area, message: String(message).slice(0, 500), created_by: by || 'system' });
  } catch (error) {
    log.warn(`Could not record ${area} audit log: ${error.message}`);
  }
}

module.exports = { logEvent, logAudit };
