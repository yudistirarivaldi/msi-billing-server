'use strict';

// Exclude PIN dipecah dua: is_excluded = Exclude dept (tidak dibatasi dan tidak memotong budget departemen),
// is_user_excluded = Exclude user (kuota user tidak berlaku). calls_processed.is_user_excluded = status Exclude user saat import,
// supaya mengubah centang tidak mengubah kuota bulan lalu. Exclude lama berarti keduanya, jadi diisi dari is_excluded (perilaku tidak berubah).
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const flag = { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false };
      await queryInterface.addColumn('master_department_pins', 'is_user_excluded', flag, { transaction });
      await queryInterface.addColumn('calls_processed', 'is_user_excluded', flag, { transaction });
      await queryInterface.sequelize.query('UPDATE master_department_pins SET is_user_excluded = true WHERE is_excluded', { transaction });
      await queryInterface.sequelize.query('UPDATE calls_processed SET is_user_excluded = true WHERE is_excluded', { transaction });
    });
  },

  down: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeColumn('calls_processed', 'is_user_excluded', { transaction });
      await queryInterface.removeColumn('master_department_pins', 'is_user_excluded', { transaction });
    });
  }
};
