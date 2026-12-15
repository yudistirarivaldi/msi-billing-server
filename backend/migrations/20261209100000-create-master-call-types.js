'use strict';

// Lima tipe bawaan adalah nama yang dikembalikan BillingService.determineCallType; is_system mengunci namanya di menu master.
const SYSTEM_TYPES = [
  { name: 'Internal', description: 'Calls between internal extensions', is_billable: false },
  { name: 'National', description: 'Domestic calls', is_billable: true },
  { name: 'International', description: 'International calls', is_billable: true },
  { name: 'OnNet', description: 'Calls routed through an on-net trunk', is_billable: true },
  { name: 'OffNet', description: 'Calls routed through an off-net gateway', is_billable: true }
];

const ENUM_VALUES = SYSTEM_TYPES.map(t => `'${t.name}'`).join(', ');

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable('master_call_types', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
        name: { type: Sequelize.STRING(50), allowNull: false, unique: true },
        description: { type: Sequelize.STRING(255), allowNull: true },
        is_billable: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        is_system: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      }, { transaction });

      await queryInterface.bulkInsert('master_call_types', SYSTEM_TYPES.map(t => ({
        ...t, is_active: true, is_system: true, created_at: new Date(), updated_at: new Date()
      })), { transaction });

      // ENUM Postgres tidak bisa ditambah lewat menu, jadi kolom diubah ke teks dan dijaga FK ke master_call_types.name
      for (const table of ['calls_processed', 'master_tariffs']) {
        await queryInterface.sequelize.query(
          `ALTER TABLE "${table}" ALTER COLUMN "call_type" TYPE VARCHAR(50) USING "call_type"::text`, { transaction }
        );
        await queryInterface.sequelize.query(`DROP TYPE IF EXISTS "enum_${table}_call_type"`, { transaction });
        await queryInterface.addConstraint(table, {
          fields: ['call_type'],
          type: 'foreign key',
          name: `${table}_call_type_fkey`,
          references: { table: 'master_call_types', field: 'name' },
          onUpdate: 'CASCADE',
          onDelete: 'RESTRICT',
          transaction
        });
      }
    });
  },

  // Gagal bila masih ada tipe buatan sendiri yang dipakai tarif atau panggilan (nilainya tidak ada di ENUM lama).
  down: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const table of ['calls_processed', 'master_tariffs']) {
        await queryInterface.removeConstraint(table, `${table}_call_type_fkey`, { transaction });
        await queryInterface.sequelize.query(`CREATE TYPE "enum_${table}_call_type" AS ENUM (${ENUM_VALUES})`, { transaction });
        await queryInterface.sequelize.query(
          `ALTER TABLE "${table}" ALTER COLUMN "call_type" TYPE "enum_${table}_call_type" USING "call_type"::"enum_${table}_call_type"`, { transaction }
        );
      }
      await queryInterface.dropTable('master_call_types', { transaction });
    });
  }
};
