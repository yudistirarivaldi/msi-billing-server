'use strict';

// Aturan klasifikasi yang sebelumnya hardcode di BillingService.determineCallType. Urutan evaluasi = priority lalu id,
// jadi baris seed di bawah harus tetap berurutan seperti rule lama.
const SEED = [
  ['Internal', 'partition_contains', '_ext_pt', 10],
  ['Internal', 'partition_contains', 'cisco_avaya', 10],
  ['International', 'number_prefix', '00', 20],
  ['International', 'number_prefix', '+', 20],
  ['National', 'number_prefix', '0', 30],
  ['Internal', 'max_digits', '5', 40],
  ['OnNet', 'partition_contains', 'onnet', 50],
  ['OnNet', 'partition_contains', 'trunk', 50],
  ['OffNet', 'partition_contains', 'offnet', 50],
  ['OffNet', 'partition_contains', 'gateway', 50],
  ['National', 'outgoing_code', null, 60],
  ['Internal', 'fallback', null, 100]
];

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable('master_call_type_rules', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
        call_type_id: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: 'master_call_types', key: 'id' },
          onUpdate: 'CASCADE',
          onDelete: 'CASCADE'
        },
        match_type: { type: Sequelize.STRING(30), allowNull: false },
        value: { type: Sequelize.STRING(100), allowNull: true },
        priority: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 100 },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      }, { transaction });

      const [types] = await queryInterface.sequelize.query('SELECT id, name FROM master_call_types', { transaction });
      const idByName = Object.fromEntries(types.map(t => [t.name, t.id]));

      await queryInterface.bulkInsert('master_call_type_rules', SEED.map(([name, match_type, value, priority]) => ({
        call_type_id: idByName[name], match_type, value, priority, created_at: new Date(), updated_at: new Date()
      })), { transaction });
    });
  },

  down: async (queryInterface) => {
    await queryInterface.dropTable('master_call_type_rules');
  }
};
