'use strict';

// master_departments.user_quota: kuota user bawaan per bulan untuk setiap PIN departemen, kosong = tanpa kuota user.
// master_department_pins.user_quota: kuota PIN itu sendiri (menimpa bawaan departemen), kosong = pakai bawaan.
// limit_reason: kenapa PIN dibatasi ('department' = jatah departemen habis / Limit manual, 'user' = kuota user bulanan habis).
// Pembatasan yang sudah ada sebelum kolom ini berasal dari departemen.
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('master_departments', 'user_quota', { type: Sequelize.DECIMAL(15, 2), allowNull: true });
    await queryInterface.addColumn('master_department_pins', 'user_quota', { type: Sequelize.DECIMAL(15, 2), allowNull: true });
    await queryInterface.addColumn('master_department_pins', 'limit_reason', { type: Sequelize.STRING(12), allowNull: true });
    await queryInterface.sequelize.query("UPDATE master_department_pins SET limit_reason = 'department' WHERE is_limited");
  },

  down: async (queryInterface) => {
    await queryInterface.removeColumn('master_department_pins', 'limit_reason');
    await queryInterface.removeColumn('master_department_pins', 'user_quota');
    await queryInterface.removeColumn('master_departments', 'user_quota');
  }
};
