'use strict';

// Data dummy profil departemen: PIC, jatah bulanan, ambang peringatan (20% jatah) dan 6 PIN per departemen.
// PIN pertama adalah PIN kepala departemen (dikecualikan dari pembatasan). Email pakai example.com agar tidak ada email nyata terkirim.
// Perlu seeder 20260706000001-seed-kode-pps.js dulu. Aman dijalankan ulang.
const PROFILES = [
  // kode, PIC, email, jatah bulanan, PIN pertama
  ['MKT', 'Laras Ayuningtyas', 'laras.ayuningtyas@example.com', 750000, 1101],
  ['HR', 'Wahyu Hidayat', 'wahyu.hidayat@example.com', 400000, 1201],
  ['OPS', 'Teguh Santosa', 'teguh.santosa@example.com', 750000, 1301],
  ['FIN', 'Sinta Maharani', 'sinta.maharani@example.com', 1000000, 1401],
  ['IT', 'Reza Firmansyah', 'reza.firmansyah@example.com', 600000, 1501],
  ['CS', 'Anisa Rahma', 'anisa.rahma@example.com', 500000, 1601],
  ['SAL', 'Arif Budiman', 'arif.budiman@example.com', 250000, 1701],
  ['PRC', 'Novi Rahmawati', 'novi.rahmawati@example.com', 250000, 1801]
];
const PINS_PER_DEPT = 6;

module.exports = {
  up: async (queryInterface) => {
    const { sequelize } = queryInterface;
    const depts = await sequelize.query('SELECT id, department_code FROM master_departments', { type: sequelize.QueryTypes.SELECT });
    const idByCode = Object.fromEntries(depts.map(d => [d.department_code, d.id]));
    const pins = [];
    for (const [code, pic_name, pic_email, budget, firstPin] of PROFILES) {
      if (!idByCode[code]) throw new Error('Departemen ' + code + ' belum ada, jalankan seeder kode-pps dulu');
      await sequelize.query(
        'UPDATE master_departments SET pic_name = :pic_name, pic_email = :pic_email, monthly_budget = :budget, alert_threshold = :threshold, alert_sent_period = NULL, updated_at = now() WHERE id = :id',
        { replacements: { pic_name, pic_email, budget, threshold: budget * 0.2, id: idByCode[code] } });
      for (let i = 0; i < PINS_PER_DEPT; i++) {
        pins.push({ pin: String(firstPin + i), department_id: idByCode[code], is_excluded: i === 0, is_limited: false, created_at: new Date(), updated_at: new Date() });
      }
    }
    await queryInterface.bulkDelete('master_department_pins', { pin: pins.map(p => p.pin) }, {});
    await queryInterface.bulkInsert('master_department_pins', pins, {});
  },

  down: async (queryInterface) => {
    const { sequelize } = queryInterface;
    await sequelize.query("DELETE FROM master_department_pins WHERE pin ~ '^1[1-8]0[1-6]$'");
    await sequelize.query("UPDATE master_departments SET pic_name = NULL, pic_email = NULL, monthly_budget = 0, alert_threshold = 0");
  }
};
