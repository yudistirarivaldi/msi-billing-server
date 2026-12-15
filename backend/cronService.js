const cron = require('node-cron');
const { restoreAll } = require('./services/facLimit');
const log = require('./logger').child({ label: 'CRON' });

class CronService {
  start() {
    // Jatah bulanan reset tanggal 1 jam 00:02 WIB, jadi PIN yang dibatasi (level FAC diturunkan) dipulihkan juga
    cron.schedule('2 0 1 * *', async () => {
      try {
        await restoreAll();
      } catch (error) {
        log.error(`Error during monthly FAC restore: ${error.stack || error}`);
      }
    }, {
      scheduled: true,
      timezone: "Asia/Jakarta"
    });

    log.info('CronService initialized: Scheduled monthly FAC restore (1st of every month at 00:02 WIB)');
  }
}

module.exports = new CronService();
