'use strict';

// Event log per departemen: top up, Limit/Restore (manual dan otomatis), PIN, perubahan budget. Riwayat tidak ikut hilang saat reset bulanan.
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('master_department_events', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      department_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'master_departments', key: 'id' }, onDelete: 'CASCADE' },
      type: { type: Sequelize.STRING(30), allowNull: false },
      message: { type: Sequelize.STRING(500), allowNull: false },
      created_by: { type: Sequelize.STRING(100), allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
    });
    await queryInterface.addIndex('master_department_events', ['department_id', 'created_at']);
  },

  down: async (queryInterface) => {
    await queryInterface.dropTable('master_department_events');
  }
};
