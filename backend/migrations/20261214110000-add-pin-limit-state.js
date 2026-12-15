'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // is_limited: level FAC PIN ini sedang diturunkan di CUCM; original_level: level sebelum diturunkan, untuk Restore
    await queryInterface.addColumn('master_department_pins', 'is_limited', { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false });
    await queryInterface.addColumn('master_department_pins', 'original_level', { type: Sequelize.INTEGER, allowNull: true });
  },

  down: async (queryInterface) => {
    await queryInterface.removeColumn('master_department_pins', 'original_level');
    await queryInterface.removeColumn('master_department_pins', 'is_limited');
  }
};
