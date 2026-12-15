const db = require('../models');
const { limitedPins } = require('../services/facLimit');

// === MASTER CALL TYPES ===
const sameNameType = (name) => db.mastercalltype.findOne({
  where: db.sequelize.where(db.sequelize.fn('lower', db.sequelize.col('name')), name.toLowerCase())
});

// Tipe panggilan hanya ditentukan authorizationLevel CDR. Body: rules [{ value }], value = angka level.
const SCOPES = ['Internal', 'National', 'International'];

// Tarif per detik untuk panggilan tipe ini; 0 = gratis
const parseRate = (input) => {
  const rate = Number(input ?? 0);
  return Number.isFinite(rate) && rate >= 0 && rate < 1e10 ? { rate } : { error: 'Rate per second must be a number of 0 or more' };
};

const parseRules = (input) => {
  if (!Array.isArray(input)) return { error: 'Rules must be a list' };
  const rules = [];
  for (const r of input) {
    const value = String(r.value ?? '').trim();
    if (!/^\d{1,3}$/.test(value)) return { error: 'Authorization level must be a number (0-255)' };
    if (Number(value) > 255) return { error: 'Authorization level must be a number (0-255)' };
    rules.push({ match_type: 'authorization_level', value });
  }
  return { rules };
};

const saveRules = (typeId, rules, transaction) => db.mastercalltyperule.destroy({ where: { call_type_id: typeId }, transaction })
  .then(() => db.mastercalltyperule.bulkCreate(rules.map(r => ({ ...r, call_type_id: typeId })), { transaction }));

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
    const rate = parseRate(req.body.rate_per_second);
    if (rate.error) return res.status(400).json({ message: rate.error });
    const scope = req.body.scope ?? 'National';
    if (!SCOPES.includes(scope)) return res.status(400).json({ message: 'Scope must be Internal, National or International' });

    const type = await db.sequelize.transaction(async (transaction) => {
      const created = await db.mastercalltype.create({
        name,
        description: req.body.description || null,
        scope,
        rate_per_second: rate.rate,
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
    const rate = req.body.rate_per_second === undefined ? { rate: type.rate_per_second } : parseRate(req.body.rate_per_second);
    if (rate.error) return res.status(400).json({ message: rate.error });
    const scope = req.body.scope ?? type.scope;
    if (!SCOPES.includes(scope)) return res.status(400).json({ message: 'Scope must be Internal, National or International' });

    await db.sequelize.transaction(async (transaction) => {
      await type.update({
        name,
        description: req.body.description === undefined ? type.description : (req.body.description || null),
        scope,
        rate_per_second: rate.rate,
        is_active: req.body.is_active === undefined ? type.is_active : !!req.body.is_active
      }, { transaction });
      if (parsed) {
        await saveRules(type.id, parsed.rules, transaction);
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
    });
    res.json({ message: 'Call type deleted successfully' });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ message: error.message });
    if (error.name === 'SequelizeForeignKeyConstraintError') {
      return res.status(409).json({ message: 'This call type is used by calls or department rates and cannot be deleted. Deactivate it instead.' });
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
          ],
          [
            db.sequelize.literal(`(
              SELECT d."name" FROM "master_department_pins" AS p
              JOIN "master_departments" AS d ON d."id" = p."department_id"
              WHERE p."pin" = "masterusersextension"."pin"
            )`),
            'department_name'
          ]
        ]
      },
      order: [['pin', 'ASC'], ['name', 'ASC']]
    });
    const limited = await limitedPins();
    res.json(users.map(u => ({ ...u.toJSON(), is_blocked: limited.has(u.pin) })));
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

// Input user: PIN (angka) wajib, nama boleh kosong.
const parseUser = (body) => {
  const text = (v) => (v === undefined || v === null || String(v).trim() === '' ? null : String(v).trim());
  const data = { pin: text(body.pin), name: text(body.name) };
  if (!data.pin) return { error: 'PIN is required' };
  if (!/^\d{1,32}$/.test(data.pin)) return { error: 'PIN must be digits only (max 32)' };
  if (body.monthly_quota !== undefined) {
    const quota = Number(body.monthly_quota);
    if (!Number.isFinite(quota) || quota < 0) return { error: 'Monthly quota must be 0 or more' };
    data.monthly_quota = quota;
  }
  return { data };
};

// Panggilan yang sudah masuk sebelum user dibuat ikut ditautkan ke user ini lewat PIN
const linkCallsToUser = (user) => user.pin && db.sequelize.query(
  'UPDATE calls_processed SET user_id = :id WHERE pin = :pin AND user_id IS NULL',
  { replacements: { id: user.id, pin: user.pin } });

const userError = (res, error) => (error.name === 'SequelizeUniqueConstraintError'
  ? res.status(409).json({ message: 'PIN already used by another user' })
  : res.status(500).json({ error: error.message }));

exports.createUser = async (req, res) => {
  try {
    const { data, error } = parseUser(req.body);
    if (error) return res.status(400).json({ message: error });
    const user = await db.masterusersextension.create(data);
    await linkCallsToUser(user);
    res.status(201).json(user);
  } catch (error) {
    userError(res, error);
  }
};

exports.updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { data, error } = parseUser(req.body);
    if (error) return res.status(400).json({ message: error });
    const user = await db.masterusersextension.findByPk(id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    await user.update(data);
    await linkCallsToUser(user);
    res.json(user);
  } catch (error) {
    userError(res, error);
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
      order: [['name', 'ASC']]
    });
    res.json(departments);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Nama departemen jadi pengenalnya, jadi tidak boleh kembar (tanpa beda huruf besar/kecil)
const departmentNameTaken = async (name, exceptId) => {
  const same = await db.masterdepartment.findOne({
    where: db.sequelize.where(db.sequelize.fn('lower', db.sequelize.col('name')), String(name || '').trim().toLowerCase())
  });
  return !!same && same.id !== exceptId;
};

exports.createDepartment = async (req, res) => {
  try {
    if (!String(req.body.name || '').trim()) return res.status(400).json({ message: 'Name is required' });
    if (await departmentNameTaken(req.body.name)) return res.status(409).json({ message: 'Department name already exists' });
    const dept = await db.masterdepartment.create({ name: String(req.body.name).trim() });
    res.status(201).json(dept);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.updateDepartment = async (req, res) => {
  try {
    const { id } = req.params;
    if (!String(req.body.name || '').trim()) return res.status(400).json({ message: 'Name is required' });
    if (await departmentNameTaken(req.body.name, id)) return res.status(409).json({ message: 'Department name already exists' });
    await db.masterdepartment.update({ name: String(req.body.name).trim() }, { where: { id } });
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
      order: [['name', 'ASC']]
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
