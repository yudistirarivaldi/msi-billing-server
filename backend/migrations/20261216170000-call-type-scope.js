'use strict';

// Cakupan tipe panggilan: Internal / National / International (authorizationLevel 0 / 5, 10, 12 / 15)
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('master_call_types', 'scope', {
      type: Sequelize.STRING(20), allowNull: false, defaultValue: 'National'
    });
    await queryInterface.bulkUpdate('master_call_types', { scope: 'Internal' }, { name: 'Internal' });
    await queryInterface.bulkUpdate('master_call_types', { scope: 'International' }, { name: 'SLI' });
  },

  down: async (queryInterface) => {
    await queryInterface.removeColumn('master_call_types', 'scope');
  }
};
