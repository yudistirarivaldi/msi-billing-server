'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const cols = {
        pic_name: { type: Sequelize.STRING(255), allowNull: true },
        pic_email: { type: Sequelize.STRING(255), allowNull: true },
        monthly_budget: { type: Sequelize.DECIMAL(15, 2), allowNull: false, defaultValue: 0 },
        alert_threshold: { type: Sequelize.DECIMAL(15, 2), allowNull: false, defaultValue: 0 },
        // Bulan ("YYYY-MM") terakhir yang sudah dikirimi email threshold, supaya satu bulan hanya satu email dan reset sendiri bulan berikutnya
        alert_sent_period: { type: Sequelize.STRING(7), allowNull: true }
      };
      for (const [name, def] of Object.entries(cols)) {
        await queryInterface.addColumn('master_departments', name, def, { transaction });
      }

      // Baris ada = akses panggilan tipe itu dibuka; rate_per_second kosong = pakai tarif prefix
      await queryInterface.createTable('master_department_call_types', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
        department_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'master_departments', key: 'id' }, onDelete: 'CASCADE' },
        call_type_id: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'master_call_types', key: 'id' }, onDelete: 'CASCADE' },
        rate_per_second: { type: Sequelize.DECIMAL(10, 4), allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      }, { transaction });
      await queryInterface.addConstraint('master_department_call_types', {
        fields: ['department_id', 'call_type_id'], type: 'unique', name: 'master_department_call_types_unique', transaction
      });

      await queryInterface.createTable('master_department_pins', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
        pin: { type: Sequelize.STRING(32), allowNull: false, unique: true },
        department_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'master_departments', key: 'id' }, onDelete: 'CASCADE' },
        is_excluded: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      }, { transaction });
      await queryInterface.addIndex('master_department_pins', ['department_id'], { transaction });

      // Departemen dari PIN; kosong berarti departemen ditentukan dari team pemakai extension
      await queryInterface.addColumn('calls_processed', 'department_id', {
        type: Sequelize.UUID, allowNull: true, references: { model: 'master_departments', key: 'id' }, onDelete: 'SET NULL'
      }, { transaction });
      await queryInterface.addIndex('calls_processed', ['department_id'], { transaction });
    });
  },

  down: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeColumn('calls_processed', 'department_id', { transaction });
      await queryInterface.dropTable('master_department_pins', { transaction });
      await queryInterface.dropTable('master_department_call_types', { transaction });
      for (const name of ['pic_name', 'pic_email', 'monthly_budget', 'alert_threshold', 'alert_sent_period']) {
        await queryInterface.removeColumn('master_departments', name, { transaction });
      }
    });
  }
};
