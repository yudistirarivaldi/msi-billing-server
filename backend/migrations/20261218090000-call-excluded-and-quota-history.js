'use strict';

// calls_processed.is_excluded: status Exclude PIN saat panggilan di-import, supaya mencentang/melepas Exclude tidak mengubah tagihan bulan lalu.
// Panggilan lama diisi dari status Exclude PIN sekarang (angka yang sudah tampil tidak berubah).
// master_department_pin_quotas: riwayat kuota user per PIN, seperti master_department_budgets. Kuota bulan X = baris period terbesar <= X; amount null = tanpa kuota.
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn('calls_processed', 'is_excluded', { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false }, { transaction });
      await queryInterface.sequelize.query(
        'UPDATE calls_processed c SET is_excluded = true FROM master_department_pins p WHERE p.pin = c.pin AND p.is_excluded',
        { transaction });
      await queryInterface.createTable('master_department_pin_quotas', {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        pin: { type: Sequelize.STRING(32), allowNull: false },
        period: { type: Sequelize.STRING(7), allowNull: false },
        amount: { type: Sequelize.DECIMAL(15, 2), allowNull: true },
        created_by: { type: Sequelize.STRING(100), allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('now') }
      }, { transaction });
      await queryInterface.addIndex('master_department_pin_quotas', ['pin', 'period'], { unique: true, transaction });
      await queryInterface.sequelize.query(
        "INSERT INTO master_department_pin_quotas (pin, period, amount, created_by) SELECT pin, '2000-01', user_quota, 'migration' FROM master_department_pins WHERE user_quota IS NOT NULL",
        { transaction });
    });
  },

  down: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable('master_department_pin_quotas', { transaction });
      await queryInterface.removeColumn('calls_processed', 'is_excluded', { transaction });
    });
  }
};
