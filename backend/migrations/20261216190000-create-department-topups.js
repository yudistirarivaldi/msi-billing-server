'use strict';

// Catatan top up jatah departemen: menambah jatah bulan terjadinya saja, tidak menjadi biaya di Invoice.
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('master_department_topups', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      department_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'master_departments', key: 'id' }, onDelete: 'CASCADE' },
      amount: { type: Sequelize.DECIMAL(15, 2), allowNull: false },
      note: { type: Sequelize.STRING(255), allowNull: true },
      created_by: { type: Sequelize.STRING(100), allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
    });
    await queryInterface.addIndex('master_department_topups', ['department_id', 'created_at']);
  },

  down: async (queryInterface) => {
    await queryInterface.dropTable('master_department_topups');
  }
};
