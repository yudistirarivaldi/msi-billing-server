'use strict';

// Riwayat budget bulanan departemen: satu baris = budget berlaku mulai period (YYYY-MM) sampai ada perubahan berikutnya.
// Budget bulan X = baris dengan period terbesar yang <= X. Bulan lalu tetap terbaca budget aslinya.
// Budget lama (master_departments.monthly_budget) dipindah sebagai baris period '2000-01', lalu kolomnya dihapus.
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable('master_department_budgets', {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        department_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'master_departments', key: 'id' }, onDelete: 'CASCADE' },
        period: { type: Sequelize.STRING(7), allowNull: false },
        amount: { type: Sequelize.DECIMAL(15, 2), allowNull: false },
        created_by: { type: Sequelize.STRING(100), allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('now') }
      }, { transaction });
      await queryInterface.addIndex('master_department_budgets', ['department_id', 'period'], { unique: true, transaction });
      await queryInterface.sequelize.query(
        "INSERT INTO master_department_budgets (department_id, period, amount, created_by) SELECT id, '2000-01', monthly_budget, 'migration' FROM master_departments",
        { transaction });
      await queryInterface.removeColumn('master_departments', 'monthly_budget', { transaction });
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn('master_departments', 'monthly_budget', { type: Sequelize.DECIMAL(15, 2), allowNull: false, defaultValue: 0 }, { transaction });
      // Budget yang berlaku bulan ini kembali ke kolom lama
      await queryInterface.sequelize.query(
        `UPDATE master_departments d SET monthly_budget = b.amount FROM (
           SELECT DISTINCT ON (department_id) department_id, amount FROM master_department_budgets
           WHERE period <= to_char(now(), 'YYYY-MM') ORDER BY department_id, period DESC) b
         WHERE b.department_id = d.id`, { transaction });
      await queryInterface.dropTable('master_department_budgets', { transaction });
    });
  }
};
