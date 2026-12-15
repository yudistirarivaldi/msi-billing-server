'use strict';
const { v4: uuidv4 } = require('uuid');

// Data dummy untuk demo/lokal: [extension, nama, kode team, kuota bulanan]. Perlu seeder 20260706000001-seed-kode-pps.js dulu (team harus ada).
const USERS = [
  ['1020086', 'Rina Kartika', 'MKT-DIG', 500000],
  ['1020841', 'Bagas Setiawan', 'OPS-LOG', 500000],
  ['1061707', 'Hari Pangestu', 'PRC-PUR', 500000],
  ['1065158', 'Budi Santoso', 'CS-CC', 500000],
  ['1073695', 'Siti Rahayu', 'CS-CRE', 500000],
  ['1074937', 'Yusuf Hakim', 'FIN-ACC', 500000],
  ['1078792', 'Hendra Wijaya', 'IT-APP', 500000],
  ['1210820', 'Lisa Kusuma', 'CS-CRE', 500000],
  ['1220041', 'Anton Siregar', 'CS-CC', 500000],
  ['1220060', 'Arif Budiman', 'SAL-KEY', 500000],
  ['1220062', 'Andi Kurniawan', 'HR-PAY', 500000],
  ['1220065', 'Citra Dewanti', 'IT-INF', 500000],
  ['1220066', 'Anisa Rahma', 'MKT-DIG', 500000],
  ['1220068', 'Mega Puspita', 'OPS-PRD', 500000],
  ['1220072', 'Taufik Hidayat', 'SAL-KEY', 500000],
  ['1220073', 'Sri Mulyani', 'HR-REC', 500000],
  ['1220074', 'Lilis Handayani', 'CS-CRE', 500000],
  ['1220084', 'Wahyu Hidayat', 'IT-APP', 500000],
  ['1220085', 'Wati Nasution', 'OPS-LOG', 500000],
  ['1220087', 'Maya Sari', 'IT-INF', 500000],
  ['1220088', 'Laras Ayuningtyas', 'HR-REC', 500000],
  ['1220090', 'Doni Wibowo', 'PRC-PUR', 500000],
  ['1220091', 'Bambang Susilo', 'FIN-ACC', 500000],
  ['1220094', 'Yanti Lubis', 'OPS-PRD', 500000],
  ['1220242', 'Surya Hutapea', 'OPS-LOG', 500000],
  ['1220251', 'Mira Simanjuntak', 'OPS-PRD', 500000],
  ['1220261', 'Novi Rahmawati', 'SAL-RET', 500000],
  ['1220442', 'Bayu Utomo', 'PRC-VEN', 500000],
  ['1220592', 'Elisa Suharto', 'FIN-ACC', 500000],
  ['1247200', 'Candra Halim', 'FIN-TRS', 500000],
  ['1263511', 'Fani Tanjung', 'HR-PAY', 500000],
  ['1264968', 'Rudi Rahman', 'HR-REC', 500000],
  ['1269783', 'Galih Permana', 'CS-CC', 500000],
  ['1271706', 'Fitri Amalia', 'MKT-DIG', 500000],
  ['1273772', 'Tika Pohan', 'IT-APP', 500000],
  ['1280183', 'Rendra Gunawan', 'IT-APP', 500000],
  ['1300011', 'Imam Saragih', 'IT-INF', 500000],
  ['1300121', 'Ratna Batubara', 'MKT-BRC', 500000],
  ['1300134', 'Reza Firmansyah', 'MKT-BRC', 500000],
  ['1300171', 'Dedi Damanik', 'MKT-DIG', 500000],
  ['1300560', 'Tari Oktaviani', 'PRC-VEN', 500000],
  ['1520085', 'Dewi Lestari', 'FIN-TRS', 500000],
  ['1520086', 'Rizky Ramadhan', 'HR-PAY', 500000],
  ['1620065', 'Fajar Nugroho', 'OPS-LOG', 500000],
  ['1620212', 'Dimas Prasetyo', 'MKT-BRC', 500000],
  ['1620374', 'Putri Anggraini', 'HR-REC', 500000],
  ['1620393', 'Sari Sitompul', 'CS-CRE', 500000],
  ['1679028', 'Intan Permata', 'SAL-RET', 500000],
  ['1681298', 'Yoga Aditya', 'CS-CC', 500000],
  ['1683325', 'Sinta Maharani', 'IT-INF', 500000],
  ['2120095', 'Ayu Wulandari', 'OPS-PRD', 500000],
  ['2120351', 'Aldo Harahap', 'SAL-KEY', 500000],
  ['2120403', 'Joko Purnomo', 'MKT-BRC', 500000],
  ['213915014', 'Gilang Ramadhan', 'SAL-RET', 500000],
  ['215521125', 'Hesti Purwanti', 'SAL-KEY', 500000],
  ['2155389', 'Vina Effendi', 'SAL-RET', 500000],
  ['2155797264', 'Ivan Setiadi', 'PRC-VEN', 500000],
  ['216123827', 'Jihan Azzahra', 'PRC-PUR', 500000],
  ['2175356', 'Nina Marlina', 'PRC-VEN', 500000],
  ['2175796', 'Agus Pratama', 'FIN-ACC', 500000],
  ['5511290', 'Wulan Safitri', 'FIN-TRS', 500000],
  ['6402719', 'Eko Saputra', 'PRC-PUR', 500000],
  ['6705405', 'Kevin Susanto', 'PRC-VEN', 500000],
  ['6761050', 'Rani Susanti', 'FIN-TRS', 500000],
  ['6761149', 'Irfan Maulana', 'PRC-PUR', 500000],
  ['6800000', 'Lia Putra', 'SAL-KEY', 500000],
  ['80010', 'Dina Fitriani', 'CS-CRE', 500000],
  ['80040', 'Hasan Hartono', 'SAL-RET', 500000],
  ['80288', 'Gita Salim', 'CS-CC', 500000],
  ['88290', 'Teguh Santosa', 'HR-PAY', 500000],
  ['89666008880', 'Kurnia Sandi', 'OPS-PRD', 500000],
  ['90180361838', 'Lutfi Anwar', 'OPS-LOG', 500000],
  ['9081299393405', 'Mulyadi Saleh', 'MKT-DIG', 500000],
  ['9081311127428', 'Nadia Zahra', 'MKT-BRC', 500000],
  ['908170552991', 'Oscar Pradipta', 'IT-INF', 500000],
  ['9082353257881', 'Prita Wulandari', 'IT-APP', 500000],
  ['b00917168400001', 'Qodir Mahendra', 'HR-REC', 500000]
];

module.exports = {
  up: async (queryInterface) => {
    const { sequelize } = queryInterface;
    const teams = await sequelize.query('SELECT id, team_code, department_id FROM master_teams', { type: sequelize.QueryTypes.SELECT });
    const teamByCode = Object.fromEntries(teams.map(t => [t.team_code, t]));
    const rows = USERS.map(([extension, name, teamCode, monthly_quota]) => {
      if (!teamByCode[teamCode]) throw new Error('Team ' + teamCode + ' belum ada, jalankan seeder kode-pps dulu');
      return { id: uuidv4(), extension, name, team_id: teamByCode[teamCode].id, monthly_quota, is_restricted: false, created_at: new Date(), updated_at: new Date() };
    });

    // Hanya ekstensi milik seeder ini yang dihapus, user lain tidak disentuh
    await queryInterface.bulkDelete('master_users_extensions', { extension: USERS.map(u => u[0]) }, {});
    await queryInterface.bulkInsert('master_users_extensions', rows, {});

    // Hubungkan panggilan yang sudah ada ke user dan departemennya
    await sequelize.query(`UPDATE calls_processed c SET user_id = u.id, department_id = t.department_id
      FROM master_users_extensions u JOIN master_teams t ON t.id = u.team_id
      WHERE c.caller_extension = u.extension`);
  },

  down: async (queryInterface) => {
    return queryInterface.bulkDelete('master_users_extensions', { extension: USERS.map(u => u[0]) }, {});
  }
};
