'use strict';

// Rate demo per detik (angka contoh, bukan tarif operator). Tipe bawaan dari migrasi; aman dijalankan ulang.
const RATES = { Local: 2, 'Mobile Phone': 10, SLJJ: 5, SLI: 100 };

module.exports = {
  up: async (queryInterface) => {
    for (const [name, rate] of Object.entries(RATES)) {
      await queryInterface.bulkUpdate('master_call_types', { rate_per_second: rate }, { name });
    }
  },

  down: async (queryInterface) => {
    for (const name of Object.keys(RATES)) {
      await queryInterface.bulkUpdate('master_call_types', { rate_per_second: 0 }, { name });
    }
  }
};
