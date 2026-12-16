'use strict';

// Kuota user hanya per PIN: bawaan departemen (master_departments.user_quota) dihapus.
// PIN yang selama ini memakai bawaan departemen mendapat nilai itu sebagai kuotanya sendiri, jadi batasnya tidak berubah.
module.exports = {
  up: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `UPDATE master_department_pins p SET user_quota = d.user_quota
         FROM master_departments d WHERE d.id = p.department_id AND p.user_quota IS NULL AND d.user_quota IS NOT NULL`,
        { transaction });
      await queryInterface.removeColumn('master_departments', 'user_quota', { transaction });
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('master_departments', 'user_quota', { type: Sequelize.DECIMAL(15, 2), allowNull: true });
  }
};
