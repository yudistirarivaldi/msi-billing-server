'use strict';

// Panggilan tanpa departemen PIN dulu mengikuti departemen team user SAAT INI, jadi pindah team ikut memindahkan riwayat.
// Import sekarang menyimpan departemen team di panggilan; baris lama diisi sekali dari susunan team saat migrasi.
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      `UPDATE calls_processed c SET department_id = t.department_id
       FROM master_users_extensions u JOIN master_teams t ON t.id = u.team_id
       WHERE c.user_id = u.id AND c.department_id IS NULL`
    );
  },

  // Tidak dibalik: setelah diisi, baris dari team tidak bisa dibedakan dari baris departemen PIN
  async down() {}
};
