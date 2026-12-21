const db = require('../models');
const { syncUsers } = require('../services/facSync');
const { loadFacs, requireCucm } = require('../services/facLimit');
const cucm = require('../services/cucmService');
const { logEvent, logAudit } = require('../services/departmentEvents');

const by = (req) => req.user?.username || null;
const fmtRate = (n) => `Rp ${Number(n).toLocaleString('en-US', { maximumFractionDigits: 4 })}/s`;
// "a to b" untuk field yang berubah, dipakai di pesan Audit Log
const diff = (label, before, after) => (String(before ?? '-') === String(after ?? '-') ? null : `${label} ${before ?? '-'} to ${after ?? '-'}`);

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
    await logAudit('call_type', `Call type "${name}" created: ${fmtRate(type.rate_per_second)}, levels ${parsed.rules.map(r => r.value).join(', ') || '-'}, ${scope}`, by(req));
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
    const newRate = req.body.rate_per_second === undefined ? { rate: type.rate_per_second } : parseRate(req.body.rate_per_second);
    if (newRate.error) return res.status(400).json({ message: newRate.error });
    const scope = req.body.scope ?? type.scope;
    if (!SCOPES.includes(scope)) return res.status(400).json({ message: 'Scope must be Internal, National or International' });

    const before = (await withRules(type.id)).toJSON();
    await db.sequelize.transaction(async (transaction) => {
      await type.update({
        name,
        description: req.body.description === undefined ? type.description : (req.body.description || null),
        scope,
        rate_per_second: newRate.rate,
        is_active: req.body.is_active === undefined ? type.is_active : !!req.body.is_active
      }, { transaction });
      if (parsed) {
        await saveRules(type.id, parsed.rules, transaction);
      }
    });
    const after = (await withRules(type.id)).toJSON();
    const levels = (t) => t.rules.map(r => r.value).join(', ') || 'none';
    const changes = [
      diff('name', before.name, after.name),
      diff('rate', fmtRate(before.rate_per_second), fmtRate(after.rate_per_second)),
      diff('levels', levels(before), levels(after)),
      diff('scope', before.scope, after.scope),
      diff('active', before.is_active ? 'yes' : 'no', after.is_active ? 'yes' : 'no'),
      diff('description', before.description, after.description)
    ].filter(Boolean);
    if (changes.length) await logAudit('call_type', `Call type "${after.name}": ${changes.join('; ')}`, by(req));
    res.json(after);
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
    await logAudit('call_type', `Call type "${type.name}" deleted`, by(req));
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
          ],
          // Baris Dept Profiles PIN ini: tombol Exclude di menu Users mengubah baris yang sama
          [db.sequelize.literal(`(SELECT p."id" FROM "master_department_pins" AS p WHERE p."pin" = "masterusersextension"."pin")`), 'department_pin_id'],
          [db.sequelize.literal(`(SELECT p."is_excluded" FROM "master_department_pins" AS p WHERE p."pin" = "masterusersextension"."pin")`), 'is_excluded'],
          [db.sequelize.literal(`(SELECT p."is_user_excluded" FROM "master_department_pins" AS p WHERE p."pin" = "masterusersextension"."pin")`), 'is_user_excluded']
        ]
      },
      order: [['pin', 'ASC'], ['name', 'ASC']]
    });
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Input user: PIN (angka) wajib, nama boleh kosong, level FAC 0-255 (kosong = tidak diubah).
const parseUser = (body) => {
  const text = (v) => (v === undefined || v === null || String(v).trim() === '' ? null : String(v).trim());
  const data = { pin: text(body.pin), name: text(body.name) };
  if (!data.pin) return { error: 'PIN is required' };
  if (!/^\d{1,32}$/.test(data.pin)) return { error: 'PIN must be digits only (max 32)' };
  const level = text(body.authorization_level);
  if (level !== null) {
    if (!/^\d{1,3}$/.test(level) || Number(level) > 255) return { error: 'Level must be a whole number from 0 to 255' };
    data.authorization_level = Number(level);
  }
  return { data };
};

// Panggilan yang sudah masuk sebelum user dibuat ikut ditautkan ke user ini lewat PIN
const linkCallsToUser = (user) => user.pin && db.sequelize.query(
  'UPDATE calls_processed SET user_id = :id WHERE pin = :pin AND user_id IS NULL',
  { replacements: { id: user.id, pin: user.pin } });

const userError = (res, error) => (error.name === 'SequelizeUniqueConstraintError'
  ? res.status(409).json({ message: 'PIN already used by another user' })
  : error.status ? res.status(error.status).json({ message: error.message })
  : res.status(500).json({ error: error.message }));

const cucmRejected = (error) => Object.assign(error, { status: 502, message: `CUCM: ${error.message}` });

// Add User membuat FAC baru di CUCM dulu; user baru disimpan bila CUCM menerima.
exports.createUser = async (req, res) => {
  try {
    const { data, error } = parseUser(req.body);
    if (error) return res.status(400).json({ message: error });
    if (data.authorization_level === undefined) return res.status(400).json({ message: 'Level is required' });
    requireCucm();
    if (await db.masterusersextension.findOne({ where: { pin: data.pin } })) return res.status(409).json({ message: 'PIN already used by another user' });
    // Format nama FAC mengikuti yang sudah ada di CUCM ("123456_Test"); nama FAC CUCM maksimal 50 karakter
    const facName = (data.name ? `${data.pin}_${data.name}` : data.pin).slice(0, 50);
    const facUuid = await cucm.addFac({ name: facName, code: data.pin, level: data.authorization_level }).catch((e) => { throw cucmRejected(e); });
    const user = await db.masterusersextension.create({ ...data, fac_uuid: facUuid, fac_name: facName, in_cucm: true });
    await linkCallsToUser(user);
    await logAudit('user', `User PIN ${user.pin} (${user.name || 'no name'}) added, level ${user.authorization_level}, FAC "${facName}" created in CUCM`, by(req));
    res.status(201).json(user);
  } catch (error) {
    userError(res, error);
  }
};

// Level yang diubah ditulis ke FAC di CUCM. PIN yang sedang dibatasi tetap dibatasi di CUCM: level baru dipakai saat dipulihkan.
exports.updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { data, error } = parseUser(req.body);
    if (error) return res.status(400).json({ message: error });
    const user = await db.masterusersextension.findByPk(id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.fac_uuid && data.pin !== user.pin) {
      return res.status(400).json({ message: 'PIN is a CUCM FAC code and cannot be changed. Delete the user and add a new one.' });
    }
    const level = data.authorization_level;
    const old = { pin: user.pin, name: user.name, level: user.authorization_level };
    if (level !== undefined && level !== user.authorization_level) {
      requireCucm();
      const pin = await db.masterdepartmentpin.findOne({ where: { pin: user.pin } });
      if (pin && pin.is_limited) {
        await pin.update({ original_level: level, authorization_level: level });
      } else {
        const fac = (await loadFacs()).get(user.pin);
        if (!fac) return res.status(400).json({ message: 'This PIN is not in CUCM' });
        if (!(await cucm.setFacLevel(fac, level))) return res.status(502).json({ message: 'CUCM did not accept the level change' });
        if (pin) await pin.update({ authorization_level: level });
      }
    }
    await user.update(data);
    await linkCallsToUser(user);
    const changes = [diff('PIN', old.pin, user.pin), diff('name', old.name, user.name), diff('level', old.level, user.authorization_level)].filter(Boolean);
    if (changes.length) {
      await logAudit('user', `User PIN ${user.pin}: ${changes.join('; ')}`, by(req));
      // Level diubah dari menu Users ikut tercatat di Event Logs departemen pemilik PIN
      const levelChange = diff('level', old.level, user.authorization_level);
      const deptPin = levelChange && await db.masterdepartmentpin.findOne({ where: { pin: user.pin }, attributes: ['department_id'] });
      if (deptPin) await logEvent(deptPin.department_id, 'pin', `PIN ${user.pin}: ${levelChange} (Users Profile)`, by(req), user.pin);
    }
    res.json(user);
  } catch (error) {
    userError(res, error);
  }
};

// Sinkron FAC dari CUCM ke Users (hanya baca CUCM), lewat tombol Sync from CUCM.
exports.syncUsers = async (req, res) => {
  try {
    res.json(await syncUsers(req.user?.username || null));
  } catch (error) {
    res.status(error.status || 500).json({ message: error.message });
  }
};

// User yang ada di CUCM: FAC-nya ikut dihapus dari CUCM dulu; bila CUCM menolak, user tidak dihapus.
exports.deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await db.masterusersextension.findByPk(id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.in_cucm) {
      requireCucm();
      const fac = (await loadFacs()).get(user.pin);
      if (fac) await cucm.removeFac(fac).catch((e) => { throw cucmRejected(e); });
    }
    await user.destroy();
    await logAudit('user', `User PIN ${user.pin} (${user.name || 'no name'}) deleted${user.in_cucm ? ', FAC removed from CUCM' : ''}`, by(req));
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    userError(res, error);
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
    await logAudit('department', `Department "${dept.name}" created`, by(req));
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
    const before = await db.masterdepartment.findByPk(id, { attributes: ['name'] });
    await db.masterdepartment.update({ name: String(req.body.name).trim() }, { where: { id } });
    const updated = await db.masterdepartment.findByPk(id);
    if (before && updated && before.name !== updated.name) {
      await logAudit('department', `Department renamed: "${before.name}" to "${updated.name}"`, by(req));
      await logEvent(id, 'profile', `Name "${before.name}" to "${updated.name}"`, by(req));
    }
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
      return res.status(400).json({ error: 'This department has PINs limited in CUCM. Add temporary balance, raise the user quota or tick Exclude before deleting.' });
    }
    const dept = await db.masterdepartment.findByPk(id, { attributes: ['name'] });
    await db.masterdepartment.destroy({ where: { id } });
    // Event Logs departemen ikut terhapus; Audit Log tetap menyimpan jejaknya
    if (dept) await logAudit('department', `Department "${dept.name}" deleted`, by(req));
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
    const dept = team.department_id && await db.masterdepartment.findByPk(team.department_id, { attributes: ['name'] });
    await logAudit('team', `Team "${team.name}" created${dept ? `, department "${dept.name}"` : ''}`, by(req));
    res.status(201).json(team);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.updateTeam = async (req, res) => {
  try {
    const { id } = req.params;
    const include = [{ model: db.masterdepartment, as: 'department' }];
    const before = await db.masterteam.findByPk(id, { include });
    await db.masterteam.update(req.body, { where: { id } });
    const updated = await db.masterteam.findByPk(id, { include });
    const changes = before && updated
      ? [diff('name', before.name, updated.name), diff('department', before.department?.name, updated.department?.name)].filter(Boolean)
      : [];
    if (changes.length) await logAudit('team', `Team "${updated.name}": ${changes.join('; ')}`, by(req));
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.deleteTeam = async (req, res) => {
  try {
    const { id } = req.params;
    const team = await db.masterteam.findByPk(id, { attributes: ['name'] });
    await db.masterteam.destroy({ where: { id } });
    if (team) await logAudit('team', `Team "${team.name}" deleted`, by(req));
    res.json({ message: 'Team deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// === AUDIT LOG ===
// shortcut: hanya 1000 terbaru (filter area opsional); tambah paging bila riwayat perlu dibuka lebih jauh.
exports.getAuditLogs = async (req, res) => {
  try {
    const where = req.query.area ? { area: String(req.query.area) } : {};
    res.json(await db.auditlog.findAll({ where, order: [['created_at', 'DESC'], ['id', 'DESC']], limit: 1000 }));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
