'use strict';

// Level FAC tujuan saat PIN departemen dibatasi (budget departemen atau kuota user habis). null = CUCM_FAC_LIMIT_LEVEL (bawaan 0).
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('master_departments', 'enforce_level', { type: Sequelize.INTEGER, allowNull: true });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('master_departments', 'enforce_level');
  }
};
