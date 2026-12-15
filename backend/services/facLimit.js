'use strict';

const db = require('../models');
const cucm = require('./cucmService');
const log = require('../logger').child({ label: 'FAC' });

const fail = (status, message) => Object.assign(new Error(message), { status });

// Level FAC untuk PIN yang dibatasi. Aturan level (angka berapa boleh apa) ditentukan route pattern di CUCM, bukan di sini.
const limitLevel = () => {
  const raw = process.env.CUCM_FAC_LIMIT_LEVEL;
  if (raw === undefined || raw === '') return 0;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n > 255) throw fail(500, 'CUCM_FAC_LIMIT_LEVEL must be a whole number from 0 to 255');
  return n;
};

const requireCucm = () => {
  if (!cucm.isConfigured()) throw fail(400, 'CUCM is not configured (CUCM_URL, CUCM_USER, CUCM_PASSWORD)');
};

const loadFacs = async () => {
  try {
    return new Map((await cucm.listFacs()).map(f => [f.code, f]));
  } catch (error) {
    log.error(`Failed to list FAC codes: ${error.message}`);
    throw fail(502, 'Could not read FAC codes from CUCM');
  }
};

// Turunkan level FAC semua PIN departemen yang belum dibatasi dan tidak di-exclude. is_limited baru true bila CUCM berhasil.
async function limitDepartment(departmentId) {
  requireCucm();
  const level = limitLevel();
  const pins = await db.masterdepartmentpin.findAll({ where: { department_id: departmentId, is_excluded: false, is_limited: false } });
  if (pins.length === 0) throw fail(400, 'No PIN to limit (excluded and already limited PINs are skipped)');

  const facs = await loadFacs();
  const result = { limited: 0, not_found: [], failed: [] };
  for (const pin of pins) {
    const fac = facs.get(pin.pin);
    if (!fac) { result.not_found.push(pin.pin); continue; }
    if (fac.level === null || !(await cucm.setFacLevel(fac.name, level))) { result.failed.push(pin.pin); continue; }
    await pin.update({ is_limited: true, original_level: fac.level });
    result.limited++;
  }
  return result;
}

// Kembalikan level asli semua PIN departemen yang sedang dibatasi. PIN yang FAC-nya sudah tidak ada di CUCM tidak punya yang dipulihkan, jadi tandanya dilepas.
async function restoreDepartment(departmentId) {
  requireCucm();
  const pins = await db.masterdepartmentpin.findAll({ where: { department_id: departmentId, is_limited: true } });
  if (pins.length === 0) throw fail(400, 'No limited PIN to restore');

  const facs = await loadFacs();
  const result = { restored: 0, not_found: [], failed: [] };
  for (const pin of pins) {
    const fac = facs.get(pin.pin);
    if (!fac) { await pin.update({ is_limited: false, original_level: null }); result.not_found.push(pin.pin); continue; }
    if (pin.original_level === null || !(await cucm.setFacLevel(fac.name, pin.original_level))) { result.failed.push(pin.pin); continue; }
    await pin.update({ is_limited: false, original_level: null });
    result.restored++;
  }
  return result;
}

// Dipakai cron tanggal 1: jatah bulanan reset, jadi pembatasan ikut dilepas.
async function restoreAll() {
  if (!cucm.isConfigured()) return;
  const rows = await db.masterdepartmentpin.findAll({ where: { is_limited: true }, attributes: ['department_id'], group: ['department_id'], raw: true });
  for (const { department_id: id } of rows) {
    try {
      const r = await restoreDepartment(id);
      log.info(`Monthly restore for department ${id}: ${r.restored} restored, ${r.not_found.length} not in CUCM, ${r.failed.length} failed`);
    } catch (error) {
      log.error(`Monthly restore failed for department ${id}: ${error.message}`);
    }
  }
}

module.exports = { limitDepartment, restoreDepartment, restoreAll };
