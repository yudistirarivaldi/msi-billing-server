'use strict';

// Salinan data FAC dari CUCM (listFacInfo) per user, diisi tombol Sync from CUCM di menu Users.
// name tetap nama pemilik (diisi manual); fac_name = "Authorization Code Name" di CUCM.
// in_cucm: null = belum pernah disinkron, false = kode tidak ada lagi di CUCM saat sync terakhir.
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('master_users_extensions', 'fac_uuid', { type: Sequelize.STRING(64), allowNull: true });
    await queryInterface.addColumn('master_users_extensions', 'fac_name', { type: Sequelize.STRING(255), allowNull: true });
    await queryInterface.addColumn('master_users_extensions', 'authorization_level', { type: Sequelize.INTEGER, allowNull: true });
    await queryInterface.addColumn('master_users_extensions', 'in_cucm', { type: Sequelize.BOOLEAN, allowNull: true });
  },

  down: async (queryInterface) => {
    await queryInterface.removeColumn('master_users_extensions', 'in_cucm');
    await queryInterface.removeColumn('master_users_extensions', 'authorization_level');
    await queryInterface.removeColumn('master_users_extensions', 'fac_name');
    await queryInterface.removeColumn('master_users_extensions', 'fac_uuid');
  }
};
