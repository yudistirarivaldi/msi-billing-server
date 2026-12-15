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

// Turunkan level FAC satu PIN. Hasil: 'limited' | 'not_found' | 'failed'. is_limited baru true bila CUCM berhasil.
async function limitOne(pin, facs, level) {
  const fac = facs.get(pin.pin);
  if (!fac) return 'not_found';
  if (fac.level === null || !(await cucm.setFacLevel(fac.name, level))) return 'failed';
  await pin.update({ is_limited: true, original_level: fac.level, limited_level: level });
  return 'limited';
}

// Kembalikan level terakhir satu PIN. Hasil: 'restored' | 'kept' | 'not_found' | 'failed'.
// PIN yang FAC-nya sudah tidak ada di CUCM tidak punya yang dipulihkan, jadi tandanya dilepas.
// Level CUCM yang sudah berbeda dari level pembatasan berarti diubah selagi dibatasi (misalnya naik jabatan): level itu dipertahankan, tidak ditimpa level lama.
async function restoreOne(pin, facs) {
  const release = () => pin.update({ is_limited: false, original_level: null, limited_level: null });
  const fac = facs.get(pin.pin);
  if (!fac) { await release(); return 'not_found'; }
  if (pin.limited_level !== null && fac.level !== pin.limited_level) { await release(); return 'kept'; }
  if (pin.original_level === null || !(await cucm.setFacLevel(fac.name, pin.original_level))) return 'failed';
  await release();
  return 'restored';
}

// Semua PIN departemen yang belum dibatasi dan tidak di-exclude.
async function limitDepartment(departmentId) {
  requireCucm();
  const level = limitLevel();
  const pins = await db.masterdepartmentpin.findAll({ where: { department_id: departmentId, is_excluded: false, is_limited: false } });
  if (pins.length === 0) throw fail(400, 'No PIN to limit (excluded and already limited PINs are skipped)');

  const facs = await loadFacs();
  const result = { limited: 0, not_found: [], failed: [] };
  for (const pin of pins) {
    const outcome = await limitOne(pin, facs, level);
    if (outcome === 'limited') result.limited++;
    else result[outcome].push(pin.pin);
  }
  return result;
}

async function restoreDepartment(departmentId) {
  requireCucm();
  const pins = await db.masterdepartmentpin.findAll({ where: { department_id: departmentId, is_limited: true } });
  if (pins.length === 0) throw fail(400, 'No limited PIN to restore');

  const facs = await loadFacs();
  const result = { restored: 0, kept: [], not_found: [], failed: [] };
  for (const pin of pins) {
    const outcome = await restoreOne(pin, facs);
    if (outcome === 'restored') result.restored++;
    else result[outcome].push(pin.pin);
  }
  return result;
}

// Block satu orang (kuota habis). Status disimpan di baris PIN departemennya, jadi PIN harus terdaftar di Dept Profiles.
// Block manual sengaja mengabaikan "Exclude from limit": itu hanya melindungi dari tombol Limit departemen.
async function limitPin(pinCode) {
  requireCucm();
  const pin = await db.masterdepartmentpin.findOne({ where: { pin: pinCode } });
  if (!pin) throw fail(400, 'This PIN is not in any department. Add it in Dept Profiles first');
  if (pin.is_limited) throw fail(409, 'This PIN is already blocked');
  const outcome = await limitOne(pin, await loadFacs(), limitLevel());
  if (outcome === 'not_found') throw fail(404, 'This PIN is not a FAC code in CUCM');
  if (outcome === 'failed') throw fail(502, 'CUCM did not accept the change. Check the server log.');
}

async function restorePin(pinCode) {
  requireCucm();
  const pin = await db.masterdepartmentpin.findOne({ where: { pin: pinCode } });
  if (!pin || !pin.is_limited) throw fail(409, 'This PIN is not blocked');
  const outcome = await restoreOne(pin, await loadFacs());
  if (outcome === 'failed') throw fail(502, 'CUCM did not accept the change. Check the server log.');
}

// PIN yang sedang dibatasi (blok per orang maupun Limit departemen).
const limitedPins = async () => new Set((await db.masterdepartmentpin.findAll({ where: { is_limited: true }, attributes: ['pin'], raw: true })).map(r => r.pin));

// Dipakai cron tanggal 1: jatah bulanan reset, jadi pembatasan ikut dilepas.
async function restoreAll() {
  if (!cucm.isConfigured()) return;
  const rows = await db.masterdepartmentpin.findAll({ where: { is_limited: true }, attributes: ['department_id'], group: ['department_id'], raw: true });
  for (const { department_id: id } of rows) {
    try {
      const r = await restoreDepartment(id);
      log.info(`Monthly restore for department ${id}: ${r.restored} restored, ${r.kept.length} kept (level changed in CUCM), ${r.not_found.length} not in CUCM, ${r.failed.length} failed`);
    } catch (error) {
      log.error(`Monthly restore failed for department ${id}: ${error.message}`);
    }
  }
}

module.exports = { limitDepartment, restoreDepartment, limitPin, restorePin, limitedPins, restoreAll };
