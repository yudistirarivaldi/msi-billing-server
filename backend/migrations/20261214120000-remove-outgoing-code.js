'use strict';

// Kode akses keluar (mis. 9) tidak lagi dibuang otomatis dari nomor tujuan. Supaya hasil klasifikasi tetap sama,
// rule yang bergantung padanya diubah menjadi rule awalan biasa: "00" -> "900", "0" -> "90",
// dan rule "outgoing_code" -> "awalan 9". Setelah itu tabel pengaturannya dibuang.
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const [settings] = await queryInterface.sequelize.query(
        'SELECT outgoing_code FROM master_call_type_settings WHERE id = 1', { transaction });
      const code = settings[0] && settings[0].outgoing_code;

      if (code) {
        const [prefixRules] = await queryInterface.sequelize.query(
          `SELECT call_type_id, value, priority FROM master_call_type_rules
           WHERE match_type = 'number_prefix' AND value ~ '^[0-9]'`, { transaction });
        const [codeRules] = await queryInterface.sequelize.query(
          `SELECT call_type_id, priority FROM master_call_type_rules WHERE match_type = 'outgoing_code'`, { transaction });
        const rows = [
          ...prefixRules.map(r => ({ call_type_id: r.call_type_id, value: code + r.value, priority: r.priority })),
          ...codeRules.map(r => ({ call_type_id: r.call_type_id, value: code, priority: r.priority }))
        ].map(r => ({ ...r, match_type: 'number_prefix', created_at: new Date(), updated_at: new Date() }));
        if (rows.length) await queryInterface.bulkInsert('master_call_type_rules', rows, { transaction });
      }

      await queryInterface.sequelize.query(`DELETE FROM master_call_type_rules WHERE match_type = 'outgoing_code'`, { transaction });
      await queryInterface.dropTable('master_call_type_settings', { transaction });
    });
  },

  down: async (queryInterface, Sequelize) => {
    // Hanya mengembalikan tabelnya; rule yang sudah diubah tidak dikembalikan.
    await queryInterface.createTable('master_call_type_settings', {
      id: { type: Sequelize.INTEGER, primaryKey: true, allowNull: false },
      outgoing_code: { type: Sequelize.STRING(10), allowNull: true },
      outgoing_min_digits: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 6 },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
    });
  }
};
