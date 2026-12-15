'use strict';

// Tarif tetap (sama dengan data lokal), aman dijalankan ulang.
// Nomor keluar memakai akses keluar '9' di depan.
const TARIFFS = [
  ['1', 'Internal Extension Range 1xxxxxx (Wisma Asia / Menara BCA)', 0, 'Internal'],
  ['2', 'Internal Extension Range 2xxxxxx (Branch/Cabang)', 0, 'Internal'],
  ['6', 'Internal Extension Range 6xxxxxx (Cisco-Avaya Integration)', 0, 'Internal'],
  ['90', 'National General (PSTN/Toll Free) via Outbound Trunk', 5, 'National'],
  ['908', 'National Mobile via Outbound Trunk (Telkomsel, XL, Indosat)', 10, 'National'],
  ['9021', 'Landline Jakarta via Outbound Trunk', 5, 'National'],
  ['900', 'International SLI via Outbound Trunk', 100, 'International'],
  ['9+', 'International General via Outbound Trunk (+)', 150, 'International']
];

module.exports = {
  up: async (queryInterface) => {
    await queryInterface.bulkDelete('master_tariffs', { prefix: TARIFFS.map(t => t[0]) }, {});
    return queryInterface.bulkInsert('master_tariffs', TARIFFS.map(([prefix, description, rate_per_second, call_type]) => ({
      prefix, description, rate_per_second, call_type, created_at: new Date(), updated_at: new Date()
    })), {});
  },

  down: async (queryInterface) => {
    return queryInterface.bulkDelete('master_tariffs', { prefix: TARIFFS.map(t => t[0]) }, {});
  }
};
