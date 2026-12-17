'use strict';

// audit_logs: riwayat perubahan master data di luar departemen (Call Types, Users, Departments, Teams, Accounts): apa, kapan, oleh siapa.
// master_department_events.pin: PIN yang dibahas event (kosong = event departemen), supaya scope tidak ditebak dari teks pesan.
// Event lama: pin diisi dari teks "PIN <angka> ...", dan "Synced from CUCM" diberi tipe sendiri 'sync'.
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable('audit_logs', {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
        area: { type: Sequelize.STRING(30), allowNull: false },
        message: { type: Sequelize.STRING(500), allowNull: false },
        created_by: { type: Sequelize.STRING(100), allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('now') }
      }, { transaction });
      await queryInterface.addIndex('audit_logs', ['created_at'], { transaction });
      await queryInterface.addColumn('master_department_events', 'pin', { type: Sequelize.STRING(32), allowNull: true }, { transaction });
      await queryInterface.sequelize.query(
        "UPDATE master_department_events SET pin = substring(message from '^PIN ([0-9]+)') WHERE message ~ '^PIN [0-9]+'", { transaction });
      await queryInterface.sequelize.query(
        "UPDATE master_department_events SET type = 'sync' WHERE message LIKE 'Synced from CUCM%'", { transaction });
    });
  },

  down: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query("UPDATE master_department_events SET type = 'pin' WHERE type = 'sync'", { transaction });
      await queryInterface.removeColumn('master_department_events', 'pin', { transaction });
      await queryInterface.dropTable('audit_logs', { transaction });
    });
  }
};
