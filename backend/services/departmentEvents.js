'use strict';

const db = require('../models');
const log = require('../logger').child({ label: 'EVENT' });

// Mencatat satu kejadian departemen. Gagal mencatat tidak boleh menggagalkan aksi aslinya.
// `by` kosong dianggap sistem (cron / import CDR).
async function logEvent(departmentId, type, message, by) {
  try {
    await db.masterdepartmentevent.create({ department_id: departmentId, type, message: String(message).slice(0, 500), created_by: by || 'system' });
  } catch (error) {
    log.warn(`Could not record ${type} event for department ${departmentId}: ${error.message}`);
  }
}

module.exports = { logEvent };
