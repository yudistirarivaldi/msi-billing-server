'use strict';

module.exports = {
  // limited_level: level yang dipasang saat PIN dibatasi. Saat Restore, level CUCM yang sudah beda dari ini berarti diubah orang
  // selagi dibatasi (misalnya naik jabatan), jadi tidak ditimpa dengan original_level lama.
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('master_department_pins', 'limited_level', { type: Sequelize.INTEGER, allowNull: true });
  },

  down: async (queryInterface) => {
    await queryInterface.removeColumn('master_department_pins', 'limited_level');
  }
};
