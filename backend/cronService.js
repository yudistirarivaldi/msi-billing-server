const cron = require('node-cron');
const db = require('./models');
const cucmService = require('./services/cucmService');
const { restoreAll } = require('./services/facLimit');
const log = require('./logger').child({ label: 'CRON' });

class CronService {
  start() {
    // Jalankan setiap tanggal 1, jam 00:01 WIB
    // Format: menit jam tanggal bulan hari
    cron.schedule('1 0 1 * *', async () => {
      log.info('Starting monthly quota reset job...');
      try {
        const restrictedUsers = await db.masterusersextension.findAll({
          where: { is_restricted: true }
        });

        if (restrictedUsers.length === 0) {
          log.info('No restricted users found for reset.');
          return;
        }

        let resetCount = 0;
        for (const user of restrictedUsers) {
          log.info(`Resetting quota restriction for user: ${user.name} (${user.extension})`);
          
          let success = true;
          if (user.device_name) {
            success = await cucmService.unrestrictDevice(user.device_name);
            if (!success) {
              log.warn(`Failed to unrestrict device ${user.device_name} in CUCM. Still resetting DB for month rollover.`);
            }
          }

          // Tetap update database menjadi false agar perhitungan bulan ini kembali normal
          await user.update({ is_restricted: false });
          resetCount++;
        }

        log.info(`Monthly reset completed. Reset ${resetCount} users.`);
      } catch (error) {
        log.error(`Error during monthly quota reset: ${error.stack || error}`);
      }
    }, {
      scheduled: true,
      timezone: "Asia/Jakarta"
    });

    // Jatah bulanan departemen reset tanggal 1, jadi PIN yang dibatasi (level FAC diturunkan) dipulihkan juga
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

    log.info('CronService initialized: Scheduled monthly reset job (1st of every month at 00:01 WIB)');
  }
}

module.exports = new CronService();
