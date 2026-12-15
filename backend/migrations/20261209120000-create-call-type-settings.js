'use strict';

// Satu baris (id 1): kode akses keluar PBX yang dibuang dari nomor tujuan sebelum aturan call type dicek.
// Nilai awal = yang sebelumnya hardcode di BillingService ('9', nomor > 5 digit).
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable('master_call_type_settings', {
        id: { type: Sequelize.INTEGER, primaryKey: true, allowNull: false },
        outgoing_code: { type: Sequelize.STRING(10), allowNull: true },
        outgoing_min_digits: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 6 },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      }, { transaction });

      await queryInterface.bulkInsert('master_call_type_settings', [
        { id: 1, outgoing_code: '9', outgoing_min_digits: 6, created_at: new Date(), updated_at: new Date() }
      ], { transaction });
    });
  },

  down: async (queryInterface) => {
    await queryInterface.dropTable('master_call_type_settings');
  }
};
