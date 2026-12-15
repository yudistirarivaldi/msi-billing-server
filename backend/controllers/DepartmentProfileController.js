const { fn, literal, QueryTypes } = require('sequelize');
const db = require('../models');
const { monthRange, usageByDepartment } = require('../services/departmentUsage');
const { checkDepartments } = require('../services/departmentAlerts');
const facLimit = require('../services/facLimit');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_RANGE = 1000;
const MAX_PINS = 5000;

const fail = (status, message) => Object.assign(new Error(message), { status });
const sendError = (res, error) => res.status(error.status || 500).json({ message: error.message });

const money = (value, label) => {
  if (value === undefined || value === null || value === '') return 0;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 9999999999999) throw fail(400, `${label} must be a number of 0 or more`);
  return n;
};

// Validasi body profil; access = rate khusus departemen per tipe panggilan (rate_per_second kosong = pakai rate tipe)
const parseProfile = async (body) => {
  const text = (v, label, max, required) => {
    const s = String(v ?? '').trim();
    if (required && !s) throw fail(400, `${label} is required`);
    if (s.length > max) throw fail(400, `${label} is too long (max ${max})`);
    return s || null;
  };
  const picEmail = text(body.pic_email, 'PIC email', 255);
  if (picEmail && !EMAIL_RE.test(picEmail)) throw fail(400, 'PIC email is not a valid email address');

  const profile = {
    name: text(body.name, 'Name', 255, true),
    pic_name: text(body.pic_name, 'PIC name', 255),
    pic_email: picEmail,
    monthly_budget: money(body.monthly_budget, 'Monthly budget'),
    alert_threshold: money(body.alert_threshold, 'Alert threshold')
  };

  if (!Array.isArray(body.access)) throw fail(400, 'access must be a list');
  const access = body.access.map((a) => {
    const callTypeId = Number(a.call_type_id);
    if (!Number.isInteger(callTypeId)) throw fail(400, 'Each access entry needs a call_type_id');
    const rate = a.rate_per_second === null || a.rate_per_second === undefined || a.rate_per_second === ''
      ? null : Number(a.rate_per_second);
    if (rate !== null && (!Number.isFinite(rate) || rate < 0 || rate > 999999.9999)) throw fail(400, 'Rate per second must be a number of 0 or more');
    return { call_type_id: callTypeId, rate_per_second: rate };
  });
  if (new Set(access.map(a => a.call_type_id)).size !== access.length) throw fail(400, 'Duplicate call type in access');
  const known = await db.mastercalltype.count({ where: { id: access.map(a => a.call_type_id) } });
  if (known !== access.length) throw fail(400, 'Unknown call type in access');
  return { profile, access };
};

const saveAccess = (departmentId, access, transaction) => db.masterdepartmentcalltype
  .destroy({ where: { department_id: departmentId }, transaction })
  .then(() => db.masterdepartmentcalltype.bulkCreate(access.map(a => ({ ...a, department_id: departmentId })), { transaction }));

// Nama departemen jadi pengenalnya, jadi tidak boleh kembar (tanpa beda huruf besar/kecil)
const assertNameFree = async (name, exceptId, transaction) => {
  const same = await db.masterdepartment.findOne({
    where: db.sequelize.where(fn('lower', db.sequelize.col('name')), name.toLowerCase()), transaction
  });
  if (same && same.id !== exceptId) throw fail(409, 'Department name already exists');
};

exports.getProfiles = async (req, res) => {
  try {
    const now = new Date();
    const month = parseInt(req.query.month, 10) || now.getMonth() + 1;
    const year = parseInt(req.query.year, 10) || now.getFullYear();
    if (month < 1 || month > 12) throw fail(400, 'month must be 1-12');
    const { start, end } = monthRange(month, year);

    const [departments, usageRows, pinCounts] = await Promise.all([
      db.masterdepartment.findAll({
        include: [{ model: db.masterdepartmentcalltype, as: 'access', include: [{ model: db.mastercalltype, as: 'callType', attributes: ['name'] }] }],
        order: [['name', 'ASC']]
      }),
      usageByDepartment(start, end),
      db.masterdepartmentpin.findAll({
        attributes: ['department_id', [fn('COUNT', '*'), 'n'],
          [literal('COUNT(*) FILTER (WHERE is_limited)'), 'limited'],
          [literal('COUNT(*) FILTER (WHERE NOT is_limited AND NOT is_excluded)'), 'limitable']],
        group: ['department_id'], raw: true
      })
    ]);
    const usage = new Map(usageRows.map(r => [r.department_id, r]));
    const pins = new Map(pinCounts.map(r => [r.department_id, r]));

    const data = departments.map((d) => {
      const u = usage.get(d.id);
      const budget = parseFloat(d.monthly_budget);
      const used = u ? parseFloat(u.total_cost) : 0;
      return {
        id: d.id,
        name: d.name,
        pic_name: d.pic_name,
        pic_email: d.pic_email,
        monthly_budget: budget,
        alert_threshold: parseFloat(d.alert_threshold),
        usage: used,
        total_calls: u ? parseInt(u.total_calls, 10) : 0,
        remaining: budget - used,
        pin_count: pins.has(d.id) ? parseInt(pins.get(d.id).n, 10) : 0,
        limited_pins: pins.has(d.id) ? parseInt(pins.get(d.id).limited, 10) : 0,
        limitable_pins: pins.has(d.id) ? parseInt(pins.get(d.id).limitable, 10) : 0,
        access: d.access.map(a => ({
          call_type_id: a.call_type_id,
          call_type: a.callType.name,
          rate_per_second: a.rate_per_second === null ? null : parseFloat(a.rate_per_second)
        }))
      };
    });

    const unmapped = usage.get(null);
    const mappedUsage = data.reduce((sum, d) => sum + d.usage, 0);
    const unmappedCost = unmapped ? parseFloat(unmapped.total_cost) : 0;
    const totalBudget = data.reduce((sum, d) => sum + d.monthly_budget, 0);
    res.json({
      period: { month, year },
      data,
      unmapped: { total_cost: unmappedCost, total_calls: unmapped ? parseInt(unmapped.total_calls, 10) : 0 },
      totals: { budget: totalBudget, usage: mappedUsage, remaining: totalBudget - mappedUsage, all_cost: mappedUsage + unmappedCost }
    });
  } catch (error) {
    sendError(res, error);
  }
};

exports.createProfile = async (req, res) => {
  try {
    const { profile, access } = await parseProfile(req.body);
    const id = await db.sequelize.transaction(async (transaction) => {
      await assertNameFree(profile.name, null, transaction);
      const dept = await db.masterdepartment.create(profile, { transaction });
      await saveAccess(dept.id, access, transaction);
      return dept.id;
    });
    checkDepartments(id).catch(() => {});
    res.status(201).json({ id });
  } catch (error) {
    sendError(res, error);
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const { id } = req.params;
    const { profile, access } = await parseProfile(req.body);
    await db.sequelize.transaction(async (transaction) => {
      const dept = await db.masterdepartment.findByPk(id, { transaction });
      if (!dept) throw fail(404, 'Department not found');
      await assertNameFree(profile.name, id, transaction);
      await dept.update(profile, { transaction });
      await saveAccess(id, access, transaction);
    });
    // Jatah atau batas yang berubah bisa langsung memicu (atau mereset) email threshold
    checkDepartments(id).catch(() => {});
    res.json({ id });
  } catch (error) {
    sendError(res, error);
  }
};

// Teks PIN: dipisah koma, spasi, atau baris baru; "1001-1050" berarti rentang
const parsePins = (text) => {
  const pins = new Set();
  const bad = [];
  for (const token of String(text || '').split(/[\s,;]+/).filter(Boolean)) {
    const range = token.match(/^(\d{1,32})-(\d{1,32})$/);
    if (range) {
      const from = BigInt(range[1]);
      const to = BigInt(range[2]);
      if (to < from || to - from >= BigInt(MAX_RANGE)) { bad.push(token); continue; }
      for (let n = from; n <= to; n++) pins.add(String(n).padStart(range[1].length, '0'));
    } else if (/^\d{1,32}$/.test(token)) {
      pins.add(token);
    } else {
      bad.push(token);
    }
    if (pins.size > MAX_PINS) throw fail(400, `Too many PINs at once (max ${MAX_PINS})`);
  }
  return { pins: [...pins], bad };
};

// Daftar PIN departemen + pemilik (dari menu Users) + pemakaian periode: panggilan, durasi, biaya total dan per tipe panggilan.
exports.getPins = async (req, res) => {
  try {
    const now = new Date();
    const month = parseInt(req.query.month, 10) || now.getMonth() + 1;
    const year = parseInt(req.query.year, 10) || now.getFullYear();
    if (month < 1 || month > 12) throw fail(400, 'month must be 1-12');
    const { start, end } = monthRange(month, year);

    const pins = await db.masterdepartmentpin.findAll({
      where: { department_id: req.params.id },
      attributes: ['id', 'pin', 'description', 'authorization_level', 'is_excluded', 'is_limited'],
      order: [['pin', 'ASC']],
      raw: true
    });
    const [owners, usage] = await Promise.all([
      db.masterusersextension.findAll({ where: { pin: pins.map(p => p.pin) }, attributes: ['pin', 'name'], raw: true }),
      db.sequelize.query(
        `SELECT pin, call_type, COUNT(*) AS calls, SUM(duration) AS duration, SUM(cost) AS cost
         FROM calls_processed WHERE pin IN (:pins) AND normalized_time BETWEEN :start AND :end GROUP BY pin, call_type`,
        { replacements: { pins: pins.length ? pins.map(p => p.pin) : [''], start, end }, type: QueryTypes.SELECT })
    ]);
    const ownerOf = new Map(owners.map(o => [o.pin, o.name]));
    res.json(pins.map((p) => {
      const rows = usage.filter(u => u.pin === p.pin);
      return {
        ...p,
        owner_name: ownerOf.get(p.pin) || null,
        calls: rows.reduce((n, r) => n + parseInt(r.calls, 10), 0),
        duration: rows.reduce((n, r) => n + parseInt(r.duration, 10), 0),
        cost: rows.reduce((n, r) => n + parseFloat(r.cost), 0),
        by_type: rows.map(r => ({ call_type: r.call_type, calls: parseInt(r.calls, 10), duration: parseInt(r.duration, 10), cost: parseFloat(r.cost) }))
      };
    }));
  } catch (error) {
    sendError(res, error);
  }
};

exports.addPins = async (req, res) => {
  try {
    const { id } = req.params;
    const dept = await db.masterdepartment.findByPk(id, { attributes: ['id'] });
    if (!dept) throw fail(404, 'Department not found');

    const { pins, bad } = parsePins(req.body.text);
    if (bad.length) throw fail(400, `Invalid PIN entries: ${bad.slice(0, 5).join(', ')}${bad.length > 5 ? ', ...' : ''}. Use digits only, or a range like 1001-1050 (max ${MAX_RANGE}).`);
    if (pins.length === 0) throw fail(400, 'No PIN given');

    const existing = await db.masterdepartmentpin.findAll({
      where: { pin: pins },
      include: [{ model: db.masterdepartment, as: 'department', attributes: ['name'] }]
    });
    const taken = new Map(existing.map(p => [p.pin, p]));
    const fresh = pins.filter(p => !taken.has(p));
    // Deskripsi FAC (authCodeDescription) diisi nama user pemilik PIN kalau sudah ada
    const owners = await db.masterusersextension.findAll({ where: { pin: fresh }, attributes: ['pin', 'name'], raw: true });
    const nameOf = new Map(owners.map(o => [o.pin, o.name]));
    await db.masterdepartmentpin.bulkCreate(fresh.map(pin => ({ pin, department_id: id, description: nameOf.get(pin) || null })), { ignoreDuplicates: true });
    // Panggilan yang sudah masuk sebelum PIN didaftarkan ikut ditautkan ke departemen ini
    if (fresh.length) {
      await db.sequelize.query('UPDATE calls_processed SET department_id = :id WHERE pin IN (:pins) AND department_id IS NULL',
        { replacements: { id, pins: fresh } });
    }

    res.json({
      added: fresh.length,
      already_in_department: existing.filter(p => p.department_id === id).length,
      conflicts: existing.filter(p => p.department_id !== id).map(p => ({ pin: p.pin, department: p.department.name }))
    });
  } catch (error) {
    sendError(res, error);
  }
};

exports.updatePin = async (req, res) => {
  try {
    // Hanya field yang dikirim yang diubah
    const { is_excluded, description, authorization_level } = req.body;
    const changes = {};
    if (is_excluded !== undefined) {
      if (typeof is_excluded !== 'boolean') throw fail(400, 'is_excluded must be true or false');
      changes.is_excluded = is_excluded;
    }
    if (description !== undefined) {
      const text = String(description ?? '').trim();
      if (text.length > 100) throw fail(400, 'Description is at most 100 characters');
      changes.description = text || null;
    }
    if (authorization_level !== undefined) {
      const raw = authorization_level === null || authorization_level === '' ? null : Number(authorization_level);
      if (raw !== null && !(Number.isInteger(raw) && raw >= 0 && raw <= 255)) throw fail(400, 'Authorization level must be a whole number from 0 to 255');
      changes.authorization_level = raw;
    }
    if (Object.keys(changes).length === 0) throw fail(400, 'Nothing to update');
    const [count] = await db.masterdepartmentpin.update(changes, { where: { id: req.params.id } });
    if (!count) throw fail(404, 'PIN not found');
    res.json({ id: req.params.id, ...changes });
  } catch (error) {
    sendError(res, error);
  }
};

exports.deletePin = async (req, res) => {
  try {
    const pin = await db.masterdepartmentpin.findByPk(req.params.id, { attributes: ['is_limited'] });
    if (pin && pin.is_limited) throw fail(400, 'This PIN is limited in CUCM. Restore it before removing it.');
    const count = await db.masterdepartmentpin.destroy({ where: { id: req.params.id } });
    if (!count) throw fail(404, 'PIN not found');
    res.json({ message: 'PIN deleted' });
  } catch (error) {
    sendError(res, error);
  }
};

exports.limitProfile = async (req, res) => {
  try {
    res.json(await facLimit.limitDepartment(req.params.id));
  } catch (error) {
    sendError(res, error);
  }
};

exports.restoreProfile = async (req, res) => {
  try {
    res.json(await facLimit.restoreDepartment(req.params.id));
  } catch (error) {
    sendError(res, error);
  }
};
