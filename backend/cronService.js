const cron = require('node-cron');
const { restoreAll } = require('./services/facLimit');
const { monthSummary } = require('./services/departmentUsage');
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

    log.info('CronService initialized: monthly FAC restore (1st of every month at 00:02 WIB)');
  }
}

module.exports = new CronService();
