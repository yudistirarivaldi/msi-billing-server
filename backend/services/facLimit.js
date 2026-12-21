'use strict';

const { Op } = require('sequelize');
const db = require('../models');
const { budgetStatus, monthCostByPin } = require('./departmentUsage');
const cucm = require('./cucmService');
const { logEvent } = require('./departmentEvents');
const log = require('../logger').child({ label: 'FAC' });

const fail = (status, message) => Object.assign(new Error(message), { status });

// Level FAC untuk PIN yang dibatasi: enforce_level departemen (Dept Profiles), selain itu CUCM_FAC_LIMIT_LEVEL (bawaan 0).
// Aturan level (angka berapa boleh apa) ditentukan route pattern di CUCM, bukan di sini.
const departmentLevels = async () => new Map((await db.masterdepartment.findAll({ attributes: ['id', 'enforce_level'], raw: true }))
  .map(d => [d.id, d.enforce_level]));
const limitLevel = (departmentLevel = null) => {
  if (departmentLevel !== null && departmentLevel !== undefined) return departmentLevel;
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

// Kolom Level di menu Users menampilkan level CUCM saat ini, jadi ikut diubah tanpa menunggu Sync.
const setUserLevel = (pin, level) => db.masterusersextension.update({ authorization_level: level }, { where: { pin } });

// Turunkan level FAC satu PIN. Hasil: 'limited' | 'not_found' | 'failed'. is_limited baru true bila CUCM berhasil.
// reason: 'department' (jatah departemen habis) atau 'user' (kuota user bulanan); menentukan siapa yang boleh memulihkan.
async function limitOne(pin, facs, level, reason) {
  const fac = facs.get(pin.pin);
  if (!fac) return 'not_found';
  if (fac.level === null) return 'failed';
  // Pembatasan tidak pernah menaikkan level: PIN yang levelnya sudah di bawah level enforcement tetap di levelnya
  level = Math.min(level, fac.level);
  if (!(await cucm.setFacLevel(fac, level))) return 'failed';
  await pin.update({ is_limited: true, original_level: fac.level, limited_level: level, limit_reason: reason });
  await setUserLevel(pin.pin, level);
  return 'limited';
}

// Kembalikan level terakhir satu PIN. Hasil: 'restored' | 'kept' | 'not_found' | 'failed'.
// PIN yang FAC-nya sudah tidak ada di CUCM tidak punya yang dipulihkan, jadi tandanya dilepas.
// Level CUCM yang sudah berbeda dari level pembatasan berarti diubah selagi dibatasi (misalnya naik jabatan): level itu dipertahankan, tidak ditimpa level lama.
async function restoreOne(pin, facs) {
  const release = () => pin.update({ is_limited: false, original_level: null, limited_level: null, limit_reason: null });
  const fac = facs.get(pin.pin);
  if (!fac) { await release(); return 'not_found'; }
  if (pin.limited_level !== null && fac.level !== pin.limited_level) { await release(); return 'kept'; }
  if (pin.original_level === null || !(await cucm.setFacLevel(fac, pin.original_level))) return 'failed';
  await setUserLevel(pin.pin, pin.original_level);
  await release();
  return 'restored';
}

// Setelah Exclude dept/user PIN yang sedang dibatasi diubah: dipulihkan bila tidak ada lagi batas yang habis untuknya.
// Kalau masih ada, alasannya disesuaikan dengan batas yang masih berlaku (menentukan siapa yang nanti memulihkan).
async function settlePin(pin, by) {
  if (!pin.is_limited || !cucm.isConfigured()) return null;
  const overUser = (await overUserQuota(pin.department_id)).has(pin.pin);
  const [status] = await budgetStatus(pin.department_id);
  const overDept = !pin.is_excluded && Boolean(status) && status.remaining <= 0;
  if (overUser || overDept) {
    const reason = overDept && (!overUser || pin.limit_reason === 'department') ? 'department' : 'user';
    if (reason !== pin.limit_reason) await pin.update({ limit_reason: reason });
    return 'held';
  }
  const outcome = await restoreOne(pin, await loadFacs());
  const text = { restored: 'restored', kept: 'released, level set in CUCM kept', not_found: 'released, not in CUCM', failed: 'restore failed in CUCM' }[outcome];
  await logEvent(pin.department_id, 'restore', `PIN ${pin.pin} excluded: ${text}`, by, pin.pin);
  return outcome;
}

const rupiah = (n) => `Rp ${Math.round(Number(n)).toLocaleString('en-US')}`;

// Ringkasan PIN yang tidak berhasil, untuk event log.
const problems = (r) => [
  r.kept && r.kept.length ? `${r.kept.length} kept (level changed in CUCM)` : '',
  r.not_found.length ? `${r.not_found.length} not in CUCM` : '',
  r.failed.length ? `${r.failed.length} failed` : ''
].filter(Boolean).map(t => `, ${t}`).join('');

// Semua PIN departemen yang belum dibatasi dan tidak di-Exclude dept: jatah departemen habis berarti tidak ada yang bisa menelepon keluar.
async function limitDepartment(departmentId, by) {
  requireCucm();
  const level = limitLevel((await departmentLevels()).get(departmentId));
  const pins = await db.masterdepartmentpin.findAll({
    where: { department_id: departmentId, is_excluded: false, is_limited: false }
  });
  if (pins.length === 0) throw fail(400, 'No PIN to limit (excluded and already limited PINs are skipped)');

  const facs = await loadFacs();
  const result = { limited: 0, not_found: [], failed: [] };
  for (const pin of pins) {
    const outcome = await limitOne(pin, facs, level, 'department');
    if (outcome === 'limited') result.limited++;
    else result[outcome].push(pin.pin);
  }
  await logEvent(departmentId, 'limit', `${result.limited} PIN limited${problems(result)}`, by);
  return result;
}

// Pembatasan otomatis saat jatah habis (dipanggil setelah import CDR). Tanpa konfigurasi CUCM tidak berbuat apa-apa.
// 400 = tidak ada PIN yang perlu dibatasi (sudah dibatasi atau di-exclude): bukan kesalahan.
async function limitDepartments(ids) {
  if (!cucm.isConfigured()) return;
  for (const id of ids) {
    try {
      const r = await limitDepartment(id);
      log.info(`Budget exhausted, department ${id}: ${r.limited} PIN limited, ${r.not_found.length} not in CUCM, ${r.failed.length} failed`);
    } catch (error) {
      if (error.status !== 400) log.error(`Auto limit failed for department ${id}: ${error.message}`);
    }
  }
}

// reason: hanya pulihkan PIN dengan alasan itu. Kosong = semua (tombol Restore PINs, reset bulanan).
// Saat jatah departemen terisi lagi ('department'), PIN yang kuota user-nya juga sudah habis tetap dibatasi dan alasannya jadi 'user'.
async function restoreDepartment(departmentId, by, reason) {
  requireCucm();
  const where = { department_id: departmentId, is_limited: true };
  if (reason) where.limit_reason = reason;
  let pins = await db.masterdepartmentpin.findAll({ where });
  let held = [];
  if (reason === 'department') {
    const over = await overUserQuota(departmentId);
    held = pins.filter(p => over.has(p.pin));
    for (const pin of held) await pin.update({ limit_reason: 'user' });
    pins = pins.filter(p => !over.has(p.pin));
    if (held.length) await logEvent(departmentId, 'limit', `${held.length} PIN still limited: monthly user quota used up`, by);
  }
  const result = { restored: 0, held: held.length, kept: [], not_found: [], failed: [] };
  if (pins.length === 0 && held.length) return result;
  if (pins.length === 0) throw fail(400, 'No limited PIN to restore');

  const facs = await loadFacs();
  for (const pin of pins) {
    const outcome = await restoreOne(pin, facs);
    if (outcome === 'restored') result.restored++;
    else result[outcome].push(pin.pin);
  }
  await logEvent(departmentId, 'restore', `${result.restored} PIN restored${problems(result)}`, by);
  return result;
}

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

// Kuota user bulanan satu PIN. null = tanpa kuota user.
const quotaOf = (pin) => (pin.user_quota === null ? null : parseFloat(pin.user_quota));

// PIN departemen (bukan Exclude user) yang biaya bulan ini sudah mencapai kuota user-nya.
async function overUserQuota(departmentId) {
  const [pins, cost] = await Promise.all([
    db.masterdepartmentpin.findAll({ where: { department_id: departmentId, is_user_excluded: false }, attributes: ['pin', 'user_quota'] }),
    monthCostByPin()
  ]);
  return new Set(pins.filter(p => quotaOf(p) !== null && (cost.get(p.pin) || 0) >= quotaOf(p)).map(p => p.pin));
}

// Setelah import CDR (dan saat kuota user diubah): PIN yang biaya bulan ini sudah mencapai kuota user-nya diturunkan levelnya.
// PIN Exclude user dilewati. Pulih saat reset bulanan, atau saat kuota user dinaikkan/dikosongkan.
async function limitOverUserQuota() {
  if (!cucm.isConfigured()) return;
  const [cost, pins] = await Promise.all([
    monthCostByPin(),
    db.masterdepartmentpin.findAll({ where: { is_user_excluded: false, is_limited: false, user_quota: { [Op.ne]: null } } })
  ]);
  const over = pins.filter(p => (cost.get(p.pin) || 0) >= quotaOf(p));
  if (over.length === 0) return;

  const levels = await departmentLevels();
  const facs = await loadFacs();
  for (const pin of over) {
    const outcome = await limitOne(pin, facs, limitLevel(levels.get(pin.department_id)), 'user');
    const note = outcome === 'limited' ? 'limited' : outcome === 'not_found' ? 'not in CUCM, not limited' : 'CUCM did not accept the change';
    await logEvent(pin.department_id, 'limit', `PIN ${pin.pin} ${note}: monthly user quota ${rupiah(quotaOf(pin))} reached (used ${rupiah(cost.get(pin.pin))})`, null, pin.pin);
  }
}

// Setelah kuota user dinaikkan/dikosongkan: PIN yang kena kuota user dan kini di bawah kuota dipulihkan.
// Kalau jatah departemennya habis, PIN (bukan Exclude dept) tetap dibatasi dan alasannya jadi 'department' (temporary balance atau reset bulanan yang memulihkan).
async function restoreUserLimited(departmentId, by) {
  if (!cucm.isConfigured()) return;
  const pins = await db.masterdepartmentpin.findAll({ where: { department_id: departmentId, is_limited: true, limit_reason: 'user' } });
  const over = await overUserQuota(departmentId);
  let free = pins.filter(p => !over.has(p.pin));
  if (free.length === 0) return;

  const status = (await budgetStatus(departmentId))[0];
  if (status && status.remaining <= 0) {
    const held = free.filter(p => !p.is_excluded);
    for (const pin of held) await pin.update({ limit_reason: 'department' });
    if (held.length) await logEvent(departmentId, 'limit', `${held.length} PIN still limited: department budget used up`, by);
    free = free.filter(p => p.is_excluded);
    if (free.length === 0) return;
  }
  const facs = await loadFacs();
  const result = { restored: 0, kept: [], not_found: [], failed: [] };
  for (const pin of free) {
    const outcome = await restoreOne(pin, facs);
    if (outcome === 'restored') result.restored++;
    else result[outcome].push(pin.pin);
  }
  await logEvent(departmentId, 'restore', `User quota has room: ${result.restored} PIN restored${problems(result)}`, by);
}

// Setelah import CDR: PIN yang masih dibatasi padahal sudah ada ruang lagi dipulihkan. Menutup reset tanggal 1 yang gagal
// (CUCM mati saat itu) dan restore lain yang gagal di CUCM; PIN yang masih kehabisan jatah atau kuota tetap dibatasi.
async function restoreFunded() {
  if (!cucm.isConfigured()) return;
  const rows = await db.masterdepartmentpin.findAll({ where: { is_limited: true }, attributes: ['department_id', 'limit_reason'], raw: true });
  if (rows.length === 0) return;
  const remaining = new Map((await budgetStatus()).map(s => [s.department.id, s.remaining]));
  for (const id of new Set(rows.map(r => r.department_id))) {
    try {
      // Departemen tanpa budget tidak pernah dibatasi karena jatah, jadi dianggap ada ruang
      if (!(remaining.get(id) <= 0) && rows.some(r => r.department_id === id && r.limit_reason === 'department')) {
        await restoreDepartment(id, null, 'department');
      }
      await restoreUserLimited(id, null);
    } catch (error) {
      log.error(`Auto restore failed for department ${id}: ${error.message}`);
    }
  }
}

module.exports = { limitDepartment, limitDepartments, limitOverUserQuota, restoreDepartment, restoreAll, restoreFunded, restoreUserLimited, settlePin, loadFacs, requireCucm };
