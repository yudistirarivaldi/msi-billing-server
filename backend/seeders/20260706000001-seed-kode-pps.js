'use strict';

const { v4: uuidv4 } = require('uuid');

// Daftar awal departemen dan team. Ganti lewat menu Departments dan Teams sesuai organisasi.
const DATA = [
  ['MKT', 'Marketing', [['MKT-DIG', 'Digital Marketing'], ['MKT-BRC', 'Brand & Communication']]],
  ['HR', 'HR', [['HR-REC', 'Recruitment'], ['HR-PAY', 'Payroll & Benefits']]],
  ['OPS', 'Operation', [['OPS-PRD', 'Production'], ['OPS-LOG', 'Logistics']]],
  ['FIN', 'Finance', [['FIN-ACC', 'Accounting'], ['FIN-TRS', 'Treasury']]],
  ['IT', 'IT', [['IT-INF', 'Infrastructure'], ['IT-APP', 'Application Support']]],
  ['CS', 'Customer Service', [['CS-CC', 'Contact Center'], ['CS-CRE', 'Customer Care']]],
  ['SAL', 'Sales', [['SAL-RET', 'Retail Sales'], ['SAL-KEY', 'Key Account']]],
  ['PRC', 'Procurement', [['PRC-PUR', 'Purchasing'], ['PRC-VEN', 'Vendor Management']]]
];

module.exports = {
  up: async (queryInterface) => {
    const now = new Date();
    const departments = [];
    const teams = [];

    for (const [code, name, deptTeams] of DATA) {
      const id = uuidv4();
      departments.push({ id, department_code: code, name, created_at: now, updated_at: now });
      for (const [teamCode, teamName] of deptTeams) {
        teams.push({ id: uuidv4(), team_code: teamCode, name: teamName, department_id: id, created_at: now, updated_at: now });
      }
    }

    await queryInterface.bulkDelete('master_teams', null, {});
    await queryInterface.bulkDelete('master_departments', null, {});
    await queryInterface.bulkInsert('master_departments', departments, {});
    await queryInterface.bulkInsert('master_teams', teams, {});
  },

  down: async (queryInterface) => {
    await queryInterface.bulkDelete('master_teams', null, {});
    await queryInterface.bulkDelete('master_departments', null, {});
  }
};
