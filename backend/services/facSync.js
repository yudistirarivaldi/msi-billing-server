'use strict';

const { Op } = require('sequelize');
const db = require('../models');
const { loadFacs, requireCucm } = require('./facLimit');
const { logEvent, logAudit } = require('./departmentEvents');

// Deskripsi dari "Authorization Code Name" CUCM: "123456_Test" menjadi "Test"; nama tanpa awalan PIN dipakai utuh.
const descriptionOf = (fac, pin) => {
  const prefix = `${pin}_`;
  const text = fac.name.startsWith(prefix) && fac.name.length > prefix.length ? fac.name.slice(prefix.length) : fac.name;
  return text.slice(0, 100);
};

// Baca-saja ke CUCM: isi deskripsi PIN yang masih kosong dari nama FAC, dan samakan level dengan CUCM (PIN yang sedang dibatasi
// dilewati karena levelnya sengaja diturunkan). Tidak ada yang ditulis ke CUCM.
async function syncPins(pins, by, facs = null) {
  if (!facs) { requireCucm(); facs = await loadFacs(); }
  const result = { updated: 0, not_found: [] };
  const perDepartment = new Map();
  for (const pin of pins) {
    const fac = facs.get(pin.pin);
    if (!fac) { result.not_found.push(pin.pin); continue; }
    const changes = {};
    if (!pin.description && fac.name) changes.description = descriptionOf(fac, pin.pin);
    if (!pin.is_limited && fac.level !== null && fac.level !== pin.authorization_level) changes.authorization_level = fac.level;
    if (Object.keys(changes).length === 0) continue;
    await pin.update(changes);
    result.updated++;
    perDepartment.set(pin.department_id, (perDepartment.get(pin.department_id) || 0) + 1);
  }
  for (const [id, n] of perDepartment) await logEvent(id, 'sync', `Synced from CUCM: ${n} PIN updated`, by);
  return result;
}

// Baca-saja ke CUCM: setiap FAC jadi satu user dengan PIN = code. PIN unik di DB dan disimpan lewat ON CONFLICT (pin),
// jadi sync berulang atau bersamaan tidak membuat user dobel. Nama pemilik tidak disentuh.
// User yang kodenya tidak ada lagi di CUCM hanya ditandai in_cucm=false, tidak dihapus, karena riwayat tagihannya menempel.
async function syncUsers(by) {
  requireCucm();
  const facs = await loadFacs();
  const rows = [...facs.values()].filter(f => /^\d{1,32}$/.test(f.code || ''))
    .map(f => ({ pin: f.code, fac_uuid: f.uuid, fac_name: f.name, authorization_level: f.level, in_cucm: true }));
  const codes = rows.map(r => r.pin);

  const result = await db.sequelize.transaction(async (transaction) => {
    const known = new Set((await db.masterusersextension.findAll({ attributes: ['pin'], where: { pin: codes }, transaction })).map(u => u.pin));
    await db.masterusersextension.bulkCreate(rows, {
      conflictAttributes: ['pin'],
      updateOnDuplicate: ['fac_uuid', 'fac_name', 'authorization_level', 'in_cucm', 'updatedAt'],
      transaction
    });
    const created = codes.filter(c => !known.has(c));
    // Panggilan yang sudah masuk sebelum user dibuat ikut ditautkan, sama seperti Add User
    if (created.length) {
      await db.sequelize.query(`UPDATE calls_processed c SET user_id = u.id FROM master_users_extensions u
        WHERE c.pin = u.pin AND c.user_id IS NULL AND u.pin IN (:created)`, { replacements: { created }, transaction });
    }
    const [notInCucm] = await db.masterusersextension.update({ in_cucm: false },
      { where: { pin: { [Op.notIn]: codes.length ? codes : [''] } }, transaction });
    return { total: rows.length, created: created.length, updated: rows.length - created.length, not_in_cucm: notInCucm, skipped: facs.size - rows.length };
  });

  // Level PIN di Dept Profiles ikut disamakan dari daftar FAC yang sama (PIN yang sedang dibatasi dilewati)
  result.pins_updated = (await syncPins(await db.masterdepartmentpin.findAll(), by, facs)).updated;
  // Sync manual selalu dicatat; auto sync (system) hanya bila ada yang berubah
  if ((by && by !== 'system') || result.created || result.pins_updated) {
    await logAudit('user', `Sync from CUCM: ${result.total} FAC, ${result.created} new user, ${result.pins_updated} PIN level updated`, by);
  }
  return result;
}

module.exports = { syncPins, syncUsers };
