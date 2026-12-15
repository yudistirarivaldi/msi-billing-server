'use strict';
const { v4: uuidv4 } = require('uuid');

// Data dummy untuk demo/lokal: satu user per PIN dari seeder 20261215000002-seed-department-profiles.js
// (PIN 1101-1106 Marketing, 1201-1206 HR, ..., 1801-1806 Procurement). Departemen user mengikuti departemen PIN-nya di Dept Profiles.
const NAMES = [
  'Laras Ayuningtyas', 'Rina Kartika', 'Mulyadi Saleh', 'Nadia Zahra', 'Putri Maharani', 'Fajar Nugroho',
  'Wahyu Hidayat', 'Teguh Pratama', 'Dewi Lestari', 'Qodir Mahendra', 'Intan Permata', 'Galih Prasetyo',
  'Teguh Santosa', 'Kurnia Sandi', 'Lutfi Anwar', 'Bagas Setiawan', 'Citra Dewanti', 'Rizky Ramadhan',
  'Sinta Maharani', 'Yusuf Hakim', 'Maya Anggraini', 'Dimas Aryanto', 'Fitri Handayani', 'Hendra Wijaya',
  'Reza Firmansyah', 'Oscar Pradipta', 'Prita Wulandari', 'Eko Prabowo', 'Gita Savitri', 'Andi Kurniawan',
  'Anisa Rahma', 'Budi Santoso', 'Siti Rahayu', 'Agus Pratama', 'Joko Widodo', 'Ratna Sari',
  'Arif Budiman', 'Hari Pangestu', 'Nanda Putra', 'Vina Oktaviani', 'Tito Saputra', 'Lina Marlina',
  'Novi Rahmawati', 'Ilham Fauzi', 'Sekar Arum', 'Bayu Anggara', 'Dian Puspita', 'Yoga Pratama'
];
const FIRST_PINS = [1101, 1201, 1301, 1401, 1501, 1601, 1701, 1801];
const PINS_PER_DEPT = 6;
const MONTHLY_QUOTA = 500000;

const PINS = FIRST_PINS.flatMap(first => Array.from({ length: PINS_PER_DEPT }, (_, i) => String(first + i)));

module.exports = {
  up: async (queryInterface) => {
    const { sequelize } = queryInterface;
    const now = new Date();
    const rows = PINS.map((pin, i) => ({ id: uuidv4(), pin, name: NAMES[i], monthly_quota: MONTHLY_QUOTA, is_restricted: false, created_at: now, updated_at: now }));

    // Hanya PIN milik seeder ini yang dihapus, user lain tidak disentuh
    await queryInterface.bulkDelete('master_users_extensions', { pin: PINS }, {});
    await queryInterface.bulkInsert('master_users_extensions', rows, {});

    // Hubungkan panggilan yang sudah ada dengan PIN yang sama ke user-nya
    await sequelize.query('UPDATE calls_processed c SET user_id = u.id FROM master_users_extensions u WHERE c.pin = u.pin AND c.user_id IS NULL');
    // Deskripsi FAC (authCodeDescription) PIN dept profile = nama user
    await sequelize.query('UPDATE master_department_pins p SET description = u.name FROM master_users_extensions u WHERE u.pin = p.pin AND p.description IS NULL');
  },

  down: async (queryInterface) => {
    return queryInterface.bulkDelete('master_users_extensions', { pin: PINS }, {});
  }
};
