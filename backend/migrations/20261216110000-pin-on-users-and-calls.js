'use strict';

// PIN (FAC, authorizationCodeValue) jadi pengenal utama: user boleh tanpa nama/extension, dan tiap panggilan menyimpan PIN-nya
// supaya breakdown per PIN di Dept Profiles bisa dihitung.
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const sql = (q) => queryInterface.sequelize.query(q, { transaction });

      await queryInterface.addColumn('master_users_extensions', 'pin', { type: Sequelize.STRING(32), allowNull: true, unique: true }, { transaction });
      await sql('ALTER TABLE master_users_extensions ALTER COLUMN extension DROP NOT NULL');
      await sql('ALTER TABLE master_users_extensions ALTER COLUMN name DROP NOT NULL');

      await queryInterface.addColumn('calls_processed', 'pin', { type: Sequelize.STRING(32), allowNull: true }, { transaction });
      await queryInterface.addIndex('calls_processed', ['pin'], { name: 'calls_processed_pin_idx', transaction });
      await sql(`UPDATE calls_processed c SET pin = NULLIF(TRIM(r."authorizationCodeValue"), '')
                 FROM cdr_raw r WHERE r.id = c.call_id AND NULLIF(TRIM(r."authorizationCodeValue"), '') IS NOT NULL`);
    });
  },

  down: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeIndex('calls_processed', 'calls_processed_pin_idx', { transaction });
      await queryInterface.removeColumn('calls_processed', 'pin', { transaction });
      await queryInterface.removeColumn('master_users_extensions', 'pin', { transaction });
    });
  }
};
