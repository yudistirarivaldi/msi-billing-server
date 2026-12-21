'use strict';

// Temporary balance dengan masa berlaku. expires_at kosong = berlaku sampai akhir bulan (seperti sebelumnya).
// used_amount diisi saat expired: bagian yang terpakai; sisanya hangus dan tidak lagi menambah jatah.
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('master_department_topups', 'expires_at', { type: Sequelize.DATE, allowNull: true });
    await queryInterface.addColumn('master_department_topups', 'used_amount', { type: Sequelize.DECIMAL(15, 2), allowNull: true });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('master_department_topups', 'used_amount');
    await queryInterface.removeColumn('master_department_topups', 'expires_at');
  }
};
