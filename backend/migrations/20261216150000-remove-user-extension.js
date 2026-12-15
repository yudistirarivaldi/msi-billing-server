'use strict';

// Extension tidak dipakai lagi: user dikenali dari PIN. Nilai extension yang sudah tersimpan hilang saat migrasi dijalankan.
module.exports = {
  up: async (queryInterface) => {
    await queryInterface.removeColumn('master_users_extensions', 'extension');
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('master_users_extensions', 'extension', { type: Sequelize.STRING(50), allowNull: true, unique: true });
  }
};
