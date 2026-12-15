'use strict';

const { v4: uuidv4 } = require('uuid');

// Daftar awal departemen dan team. Ganti lewat menu Departments dan Teams sesuai organisasi.
const DATA = [
  ['Marketing', ['Digital Marketing', 'Brand & Communication']],
  ['HR', ['Recruitment', 'Payroll & Benefits']],
  ['Operation', ['Production', 'Logistics']],
  ['Finance', ['Accounting', 'Treasury']],
  ['IT', ['Infrastructure', 'Application Support']],
  ['Customer Service', ['Contact Center', 'Customer Care']],
  ['Sales', ['Retail Sales', 'Key Account']],
  ['Procurement', ['Purchasing', 'Vendor Management']]
];

module.exports = {
  up: async (queryInterface) => {
    const now = new Date();
    const departments = [];
    const teams = [];

    for (const [name, deptTeams] of DATA) {
      const id = uuidv4();
      departments.push({ id, name, created_at: now, updated_at: now });
      for (const teamName of deptTeams) {
        teams.push({ id: uuidv4(), name: teamName, department_id: id, created_at: now, updated_at: now });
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
