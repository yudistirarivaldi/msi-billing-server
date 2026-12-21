const cron = require('node-cron');
const { Op } = require('sequelize');
const db = require('./models');
const { restoreAll, limitDepartments } = require('./services/facLimit');
const { monthSummary, monthRange, periodKey, budgetsFor, usageByDepartment } = require('./services/departmentUsage');
const { checkDepartments } = require('./services/departmentAlerts');
const { logEvent } = require('./services/departmentEvents');
const log = require('./logger').child({ label: 'CRON' });

const rupiah = (n) => `Rp ${Math.round(n).toLocaleString('en-US')}`;

// Catatan tutup bulan di Event Logs: talangan bulan yang baru selesai (WIB), terpakai (ditagih) dan hangus, per departemen.
async function logMonthClose() {
  const wib = new Date(Date.now() + 7 * 3600 * 1000);
  const prev = new Date(Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth() - 1, 1));
  const month = prev.getUTCMonth() + 1;
  const year = prev.getUTCFullYear();
  const label = prev.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  for (const [id, s] of await monthSummary(month, year)) {
    if (s.topup <= 0) continue;
    await logEvent(id, 'topup', `${label} closed: temporary balance ${rupiah(s.topup)}, used ${rupiah(s.topup_used)} (billed), unused ${rupiah(s.topup - s.topup_used)} (lost)`);
  }
}

// Temporary balance yang lewat masa berlakunya: simpan bagian yang terpakai sampai saat expired, sisanya hangus.
// Talangan yang paling cepat berakhir dianggap terpakai lebih dulu. Lalu budget dicek ulang: bila habis, PIN dibatasi (jalur Limit biasa).
async function settleExpiredTopups() {
  const due = await db.masterdepartmenttopup.findAll({
    where: { expires_at: { [Op.lte]: new Date() }, used_amount: null }, order: [['expires_at', 'ASC'], ['id', 'ASC']]
  });
  const touched = new Set();
  for (const t of due) {
    const created = new Date(t.created_at);
    const month = created.getMonth() + 1;
    const year = created.getFullYear();
    const { start, end } = monthRange(month, year);
    const base = (await budgetsFor(periodKey(month, year))).get(t.department_id) || 0;
    const row = (await usageByDepartment(start, t.expires_at, { budget: true })).find(r => r.department_id === t.department_id);
    const settled = await db.masterdepartmenttopup.sum('used_amount', {
      where: { department_id: t.department_id, created_at: { [Op.between]: [start, end] }, used_amount: { [Op.ne]: null } }
    });
    const amount = parseFloat(t.amount);
    const over = (row ? parseFloat(row.total_cost) : 0) - base - (parseFloat(settled) || 0);
    const used = base > 0 ? Math.min(amount, Math.max(0, over)) : 0;
    await t.update({ used_amount: used });
    await logEvent(t.department_id, 'topup', `Temporary balance ${rupiah(amount)} expired: used ${rupiah(used)} (billed), unused ${rupiah(amount - used)} (lost)`);
    touched.add(t.department_id);
  }
  for (const id of touched) {
    const exhausted = await checkDepartments(id);
    if (exhausted.length) await limitDepartments(exhausted);
  }
  return due.length;
}

class CronService {
  start() {
    // Jatah departemen dan kuota user bulanan reset tanggal 1 jam 00:02 WIB, jadi PIN yang dibatasi (level FAC diturunkan) dipulihkan juga
    cron.schedule('2 0 1 * *', async () => {
      try {
        await logMonthClose().catch(error => log.error(`Month close log failed: ${error.stack || error}`));
        await restoreAll();
      } catch (error) {
        log.error(`Error during monthly FAC restore: ${error.stack || error}`);
      }
    }, {
      scheduled: true,
      timezone: "Asia/Jakarta"
    });

    cron.schedule('*/5 * * * *', () => {
      settleExpiredTopups().catch(error => log.error(`Temporary balance expiry failed: ${error.stack || error}`));
    }, { scheduled: true, timezone: 'Asia/Jakarta' });

    log.info('CronService initialized: monthly FAC restore (1st of every month at 00:02 WIB), temporary balance expiry every 5 minutes');
  }
}

module.exports = new CronService();
module.exports.settleExpiredTopups = settleExpiredTopups;
