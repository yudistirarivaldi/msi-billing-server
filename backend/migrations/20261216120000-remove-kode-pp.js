'use strict';

// Kode PP (department_code dan team_code) tidak dipakai lagi: pengenal utama sekarang PIN. Data kodenya hilang saat migrasi dijalankan.
module.exports = {
  up: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeColumn('master_departments', 'department_code', { transaction });
      await queryInterface.removeColumn('master_teams', 'team_code', { transaction });
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn('master_departments', 'department_code', { type: Sequelize.STRING(100), allowNull: true }, { transaction });
      await queryInterface.addColumn('master_teams', 'team_code', { type: Sequelize.STRING(100), allowNull: true }, { transaction });
    });
  }
};
