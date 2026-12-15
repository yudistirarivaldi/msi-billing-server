'use strict';

// Per PIN (= satu FAC): description = authCodeDescription (nama FAC), authorization_level = authorizationLevel (0-255)
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('master_department_pins', 'description', { type: Sequelize.STRING(100), allowNull: true });
    await queryInterface.addColumn('master_department_pins', 'authorization_level', { type: Sequelize.INTEGER, allowNull: true });
    // PIN yang sudah punya user: deskripsi diisi nama user
    await queryInterface.sequelize.query(`UPDATE master_department_pins p SET description = u.name
      FROM master_users_extensions u WHERE u.pin = p.pin AND u.name IS NOT NULL`);
  },

  down: async (queryInterface) => {
    await queryInterface.removeColumn('master_department_pins', 'authorization_level');
    await queryInterface.removeColumn('master_department_pins', 'description');
  }
};
