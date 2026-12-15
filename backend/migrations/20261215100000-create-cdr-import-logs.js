'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('cdr_import_logs', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      file_name: { type: Sequelize.STRING(255), allowNull: false },
      // success: semua baris masuk; partial: ada baris gagal tapi file selesai; failed: file tidak bisa diproses
      status: { type: Sequelize.STRING(10), allowNull: false },
      total_rows: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      imported_rows: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      skipped_rows: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      error_rows: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      error_message: { type: Sequelize.TEXT, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
    });
    await queryInterface.addIndex('cdr_import_logs', ['created_at']);
  },

  down: async (queryInterface) => {
    await queryInterface.dropTable('cdr_import_logs');
  }
};
