'use strict';

// DECIMAL(10,4) maksimal 999,999.9999: satu panggilan Rp 20,000/detik x 50 detik sudah overflow.
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.changeColumn('calls_processed', 'cost', { type: Sequelize.DECIMAL(15, 4), allowNull: false, defaultValue: 0 });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.changeColumn('calls_processed', 'cost', { type: Sequelize.DECIMAL(10, 4), allowNull: false, defaultValue: 0 });
  }
};
