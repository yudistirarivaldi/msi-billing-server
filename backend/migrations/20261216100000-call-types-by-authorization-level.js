'use strict';

// Tipe panggilan ditentukan dari authorizationLevel CDR: 0 Internal, 5 Local, 10 Mobile Phone, 12 SLJJ, 15 SLI.
// Tipe lama National/International/OnNet/OffNet dan semua rule bawaan dibuang. Level tanpa rule dihitung Internal oleh BillingService.
const OLD_TYPES = ['National', 'International', 'OnNet', 'OffNet'];
const NEW_TYPES = [
  { name: 'Local', description: 'Local calls (authorization level 5)', is_billable: true },
  { name: 'Mobile Phone', description: 'Calls to mobile phones, national (authorization level 10)', is_billable: true },
  { name: 'SLJJ', description: 'Long distance calls, national (authorization level 12)', is_billable: true },
  { name: 'SLI', description: 'International calls (authorization level 15)', is_billable: true }
];
const RULES = [['Internal', '0'], ['Local', '5'], ['Mobile Phone', '10'], ['SLJJ', '12'], ['SLI', '15']];

module.exports = {
  up: async (queryInterface) => {
    const { sequelize } = queryInterface;
    await sequelize.transaction(async (transaction) => {
      const run = (sql, replacements) => sequelize.query(sql, { replacements, transaction });
      const [oldRows] = await run('SELECT id FROM master_call_types WHERE name IN (:names)', { names: OLD_TYPES });
      const oldIds = oldRows.map(r => r.id);

      if (oldIds.length) {
        // FK RESTRICT: tarif/rate departemen tipe lama ikut dibuang, panggilan lama dipindah ke Internal (biaya tersimpan tidak diubah)
        await run('DELETE FROM master_tariffs WHERE call_type IN (:names)', { names: OLD_TYPES });
        await run('DELETE FROM master_department_call_types WHERE call_type_id IN (:ids)', { ids: oldIds });
        await run('UPDATE calls_processed SET call_type = \'Internal\' WHERE call_type IN (:names)', { names: OLD_TYPES });
      }
      await run('DELETE FROM master_call_type_rules WHERE call_type_id IN (SELECT id FROM master_call_types WHERE is_system)');
      await run('DELETE FROM master_call_types WHERE name IN (:names)', { names: OLD_TYPES });

      await queryInterface.bulkInsert('master_call_types', NEW_TYPES.map(t => ({
        ...t, is_active: true, is_system: true, created_at: new Date(), updated_at: new Date()
      })), { transaction });

      const [types] = await run('SELECT id, name FROM master_call_types');
      const idByName = Object.fromEntries(types.map(t => [t.name, t.id]));
      const rules = RULES.map(([name, value]) => ({ call_type_id: idByName[name], match_type: 'authorization_level', value, priority: 10 }));
      await queryInterface.bulkInsert('master_call_type_rules', rules.map(r => ({ ...r, created_at: new Date(), updated_at: new Date() })), { transaction });
    });
  },

  down: async () => {
    throw new Error('Irreversible: tipe dan rule lama sudah dibuang');
  }
};
