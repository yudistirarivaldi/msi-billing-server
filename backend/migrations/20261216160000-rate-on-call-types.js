'use strict';

// Rate per detik pindah ke master_call_types (kolom is_billable dibuang: rate 0 = gratis); menu/tabel Tariffs (prefix) dihapus. Rate lama tidak disalin
// (satu tipe bisa punya banyak prefix); isi ulang di menu Call Types. Menghapus tabel tidak bisa dibalik.
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('master_call_types', 'rate_per_second', {
      type: Sequelize.DECIMAL(14, 4), allowNull: false, defaultValue: 0
    });
    await queryInterface.removeColumn('master_call_types', 'is_billable'); // diganti rate 0 = gratis
    await queryInterface.dropTable('master_tariffs');
  },

  down: async (queryInterface, Sequelize) => {
    // master_tariffs tidak dibuat ulang
    await queryInterface.addColumn('master_call_types', 'is_billable', { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true });
    await queryInterface.removeColumn('master_call_types', 'rate_per_second');
  }
};
