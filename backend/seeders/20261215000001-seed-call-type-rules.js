'use strict';

// 5 tipe panggilan bawaan dan rule dasarnya sudah dibuat migrasi. Seeder ini menambah rule akses keluar '9'
// (sama dengan data lokal) dan aman dijalankan ulang: rule yang sudah ada dilewati.
const RULES = [
  ['International', 'number_prefix', '900', 20],
  ['National', 'number_prefix', '90', 30],
  ['National', 'number_prefix', '9', 60]
];

module.exports = {
  up: async (queryInterface) => {
    const { sequelize } = queryInterface;
    const types = await sequelize.query('SELECT id, name FROM master_call_types', { type: sequelize.QueryTypes.SELECT });
    const idByName = Object.fromEntries(types.map(t => [t.name, t.id]));
    for (const [name, match_type, value, priority] of RULES) {
      if (!idByName[name]) throw new Error('Call type ' + name + ' tidak ada, jalankan migrasi dulu');
      const [exists] = await sequelize.query(
        'SELECT 1 FROM master_call_type_rules WHERE call_type_id = :id AND match_type = :match_type AND value = :value',
        { replacements: { id: idByName[name], match_type, value }, type: sequelize.QueryTypes.SELECT });
      if (!exists) {
        await queryInterface.bulkInsert('master_call_type_rules', [{
          call_type_id: idByName[name], match_type, value, priority, created_at: new Date(), updated_at: new Date()
        }]);
      }
    }
  },

  down: async (queryInterface) => {
    const { sequelize } = queryInterface;
    for (const [, match_type, value] of RULES) {
      await sequelize.query('DELETE FROM master_call_type_rules WHERE match_type = :match_type AND value = :value', { replacements: { match_type, value } });
    }
  }
};
