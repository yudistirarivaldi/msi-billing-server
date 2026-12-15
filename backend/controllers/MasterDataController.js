const db = require('../models');

// === MASTER TARIFF ===
exports.getTariffs = async (req, res) => {
  try {
    const tariffs = await db.mastertariff.findAll({
      order: [['call_type', 'ASC'], ['prefix', 'ASC']]
    });
    res.json(tariffs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.createTariff = async (req, res) => {
  try {
    const tariff = await db.mastertariff.create(req.body);
    res.status(201).json(tariff);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.updateTariff = async (req, res) => {
  try {
    const { id } = req.params;
    await db.mastertariff.update(req.body, { where: { id } });
    const updated = await db.mastertariff.findByPk(id);
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.deleteTariff = async (req, res) => {
  try {
    const { id } = req.params;
    await db.mastertariff.destroy({ where: { id } });
    res.json({ message: 'Tariff deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// === MASTER CALL TYPES ===
const sameNameType = (name) => db.mastercalltype.findOne({
  where: db.sequelize.where(db.sequelize.fn('lower', db.sequelize.col('name')), name.toLowerCase())
});

// Validasi aturan klasifikasi dari body; mengembalikan { rules } atau { error }
const parseRules = (input) => {
  if (!Array.isArray(input)) return { error: 'Rules must be a list' };
  const rules = [];
  for (const r of input) {
    const match_type = r.match_type;
    if (!db.mastercalltyperule.MATCH_TYPES.includes(match_type)) return { error: `Unknown rule type: ${match_type}` };
    const needsValue = ['partition_contains', 'number_prefix', 'max_digits'].includes(match_type);
    const value = needsValue ? String(r.value ?? '').trim() : null;
    if (needsValue && (!value || value.length > 100)) return { error: 'Each rule needs a value (max 100 characters)' };
    if (match_type === 'max_digits' && !/^\d{1,2}$/.test(value)) return { error: 'Max digits must be a number between 0 and 99' };
    rules.push({ match_type, value });
  }
  return { rules };
};

const saveRules = (typeId, rules, transaction) => db.mastercalltyperule.destroy({ where: { call_type_id: typeId }, transaction })
  .then(() => db.mastercalltyperule.bulkCreate(rules.map(r => ({ ...r, call_type_id: typeId })), { transaction }));

// Tanpa aturan "Everything else" ada panggilan yang tidak punya tipe (call_type wajib terisi)
const assertFallbackExists = async (transaction) => {
  if (await db.mastercalltyperule.count({ where: { match_type: 'fallback' }, transaction }) === 0) {
    const e = new Error('At least one "Everything else" rule must remain across all call types, otherwise some calls cannot be classified');
    e.status = 400;
    throw e;
  }
};

const withRules = (id) => db.mastercalltype.findByPk(id, {
  include: [{ model: db.mastercalltyperule, as: 'rules' }],
  order: [[{ model: db.mastercalltyperule, as: 'rules' }, 'priority', 'ASC'], [{ model: db.mastercalltyperule, as: 'rules' }, 'id', 'ASC']]
});

exports.getCallTypes = async (req, res) => {
  try {
    const types = await db.mastercalltype.findAll({
      include: [{ model: db.mastercalltyperule, as: 'rules' }],
      order: [
        ['is_system', 'DESC'], ['id', 'ASC'],
        [{ model: db.mastercalltyperule, as: 'rules' }, 'priority', 'ASC'],
        [{ model: db.mastercalltyperule, as: 'rules' }, 'id', 'ASC']
      ]
    });
    res.json(types);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.createCallType = async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    if (!name || name.length > 50) {
      return res.status(400).json({ message: 'Name is required (max 50 characters)' });
    }
    if (await sameNameType(name)) {
      return res.status(409).json({ message: 'A call type with this name already exists' });
    }
    const parsed = parseRules(req.body.rules ?? []);
    if (parsed.error) return res.status(400).json({ message: parsed.error });

    const type = await db.sequelize.transaction(async (transaction) => {
      const created = await db.mastercalltype.create({
        name,
        description: req.body.description || null,
        is_billable: req.body.is_billable !== false,
        is_active: req.body.is_active !== false
      }, { transaction });
      await saveRules(created.id, parsed.rules, transaction);
      return created;
    });
    res.status(201).json(await withRules(type.id));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateCallType = async (req, res) => {
  try {
    const type = await db.mastercalltype.findByPk(req.params.id);
    if (!type) return res.status(404).json({ message: 'Call type not found' });

    const name = req.body.name === undefined ? type.name : String(req.body.name).trim();
    if (!name || name.length > 50) {
      return res.status(400).json({ message: 'Name is required (max 50 characters)' });
    }
    if (type.is_system && name !== type.name) {
      return res.status(400).json({ message: 'Built-in call type names cannot be changed' });
    }
    const duplicate = name.toLowerCase() !== type.name.toLowerCase() && await sameNameType(name);
    if (duplicate) {
      return res.status(409).json({ message: 'A call type with this name already exists' });
    }

    // rules tidak dikirim = aturan lama dibiarkan; dikirim = diganti seluruhnya
    const parsed = req.body.rules === undefined ? null : parseRules(req.body.rules);
    if (parsed && parsed.error) return res.status(400).json({ message: parsed.error });

    await db.sequelize.transaction(async (transaction) => {
      await type.update({
        name,
        description: req.body.description === undefined ? type.description : (req.body.description || null),
        is_billable: req.body.is_billable === undefined ? type.is_billable : !!req.body.is_billable,
        is_active: req.body.is_active === undefined ? type.is_active : !!req.body.is_active
      }, { transaction });
      if (parsed) {
        await saveRules(type.id, parsed.rules, transaction);
        await assertFallbackExists(transaction);
      }
    });
    res.json(await withRules(type.id));
  } catch (error) {
    res.status(error.status || 500).json({ message: error.message });
  }
};

exports.deleteCallType = async (req, res) => {
  try {
    const type = await db.mastercalltype.findByPk(req.params.id);
    if (!type) return res.status(404).json({ message: 'Call type not found' });
    if (type.is_system) {
      return res.status(400).json({ message: 'Built-in call types cannot be deleted' });
    }
    await db.sequelize.transaction(async (transaction) => {
      await type.destroy({ transaction });
      await assertFallbackExists(transaction);
    });
    res.json({ message: 'Call type deleted successfully' });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ message: error.message });
    if (error.name === 'SequelizeForeignKeyConstraintError') {
      return res.status(409).json({ message: 'This call type is used by tariffs or calls and cannot be deleted. Deactivate it instead.' });
    }
    res.status(500).json({ message: error.message });
  }
};

// === MASTER USERS ===
const { Op } = require('sequelize');

exports.getUsers = async (req, res) => {
  try {
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const users = await db.masterusersextension.findAll({
      attributes: {
        include: [
          [
            db.sequelize.literal(`(
              SELECT COALESCE(SUM("cost"), 0)
              FROM "calls_processed" AS "calls"
              WHERE "calls"."user_id" = "masterusersextension"."id"
                AND "calls"."normalized_time" BETWEEN '${firstDay.toISOString()}' AND '${lastDay.toISOString()}'
            )`),
            'current_usage'
          ]
        ]
      },
      include: [
        { model: db.masterteam, as: 'team', include: ['department'] }
      ],
      order: [['name', 'ASC']]
    });
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.updateUserQuota = async (req, res) => {
  try {
    const { id } = req.params;
    const { monthly_quota } = req.body;
    await db.masterusersextension.update({ monthly_quota }, { where: { id } });
    const updated = await db.masterusersextension.findByPk(id);
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.createUser = async (req, res) => {
  try {
    const user = await db.masterusersextension.create(req.body);
    res.status(201).json(user);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    await db.masterusersextension.update(req.body, { where: { id } });
    const updated = await db.masterusersextension.findByPk(id, {
      include: [
        { model: db.masterteam, as: 'team', include: ['department'] }
      ]
    });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    await db.masterusersextension.destroy({ where: { id } });
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// === MASTER DEPARTMENTS ===
exports.getDepartments = async (req, res) => {
  try {
    const departments = await db.masterdepartment.findAll({
      order: [['department_code', 'ASC']]
    });
    res.json(departments);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.createDepartment = async (req, res) => {
  try {
    const dept = await db.masterdepartment.create(req.body);
    res.status(201).json(dept);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.updateDepartment = async (req, res) => {
  try {
    const { id } = req.params;
    await db.masterdepartment.update(req.body, { where: { id } });
    const updated = await db.masterdepartment.findByPk(id);
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.deleteDepartment = async (req, res) => {
  try {
    const { id } = req.params;
    // Menghapus departemen menghapus PIN-nya di sini, tapi level FAC di CUCM tetap turun kalau belum dipulihkan
    if (await db.masterdepartmentpin.count({ where: { department_id: id, is_limited: true } })) {
      return res.status(400).json({ error: 'This department has PINs limited in CUCM. Restore them before deleting.' });
    }
    await db.masterdepartment.destroy({ where: { id } });
    res.json({ message: 'Department deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// === MASTER TEAMS ===
exports.getTeams = async (req, res) => {
  try {
    const teams = await db.masterteam.findAll({
      include: [{ model: db.masterdepartment, as: 'department' }],
      order: [['team_code', 'ASC']]
    });
    res.json(teams);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.createTeam = async (req, res) => {
  try {
    const team = await db.masterteam.create(req.body);
    res.status(201).json(team);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.updateTeam = async (req, res) => {
  try {
    const { id } = req.params;
    await db.masterteam.update(req.body, { where: { id } });
    const updated = await db.masterteam.findByPk(id, {
      include: [{ model: db.masterdepartment, as: 'department' }]
    });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.deleteTeam = async (req, res) => {
  try {
    const { id } = req.params;
    await db.masterteam.destroy({ where: { id } });
    res.json({ message: 'Team deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
