const { fn, literal, Op, QueryTypes } = require('sequelize');
const db = require('../models');
const { monthRange, periodKey, currentPeriod, usageByDepartment, topupsByDepartment, budgetsFor, budgetStatus } = require('../services/departmentUsage');
const { checkDepartments } = require('../services/departmentAlerts');
const facLimit = require('../services/facLimit');
const { syncPins } = require('../services/facSync');
const cucm = require('../services/cucmService');
const { logEvent, logAudit } = require('../services/departmentEvents');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_RANGE = 1000;
const MAX_PINS = 5000;

const fail = (status, message) => Object.assign(new Error(message), { status });
const sendError = (res, error) => res.status(error.status || 500).json({ message: error.message });

const by = (req) => req.user?.username || null;
// id dari body dicek dulu supaya teks sembarang jadi 400, bukan error query uuid Postgres (500)
const isUuid = (v) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v ?? ''));
const rupiah = (n) => `Rp ${Math.round(Number(n)).toLocaleString('en-US')}`;
const monthLabel = (period) => new Date(`${period}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

const money = (value, label) => {
  if (value === undefined || value === null || value === '') return 0;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 9999999999999) throw fail(400, `${label} must be a number of 0 or more`);
  return n;
};

// Validasi body profil. Rate custom per tipe panggilan disimpan terpisah lewat /rates.
// Enforcing level: level FAC saat PIN dibatasi (8a, kosong = bawaan server CUCM_FAC_LIMIT_LEVEL).
const levelField = (v, label) => {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 255) throw fail(400, `${label} must be a whole number from 0 to 255`);
  return n;
};
const levelText = (n) => (n === null ? 'server default' : `level ${n}`);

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
    alert_threshold: money(body.alert_threshold, 'Alert threshold'),
    enforce_level: levelField(body.enforce_level, 'Enforcing level')
  };

  // Budget bulanan berlaku mulai budget_from (YYYY-MM, bawaan bulan ini). Bulan yang sudah lewat tidak boleh diubah.
  const period = body.budget_from ? String(body.budget_from) : currentPeriod();
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) throw fail(400, 'budget_from must be YYYY-MM');
  if (period < currentPeriod()) throw fail(400, 'A budget change can start this month or later');
  const budget = { amount: money(body.monthly_budget, 'Monthly budget'), period };
  // Email dikirim saat sisa <= threshold: threshold di atas budget berarti email terkirim sejak awal bulan. Budget 0 = tanpa budget, tanpa email.
  if (budget.amount > 0 && profile.alert_threshold > budget.amount) throw fail(400, 'Alert threshold cannot be higher than the monthly budget');
  return { profile, budget };
};

const saveBudget = (departmentId, { amount, period }, who, transaction) => db.sequelize.query(
  `INSERT INTO master_department_budgets (department_id, period, amount, created_by, created_at) VALUES (:id, :period, :amount, :who, now())
   ON CONFLICT (department_id, period) DO UPDATE SET amount = EXCLUDED.amount, created_by = EXCLUDED.created_by, created_at = now()`,
  { replacements: { id: departmentId, period, amount, who }, transaction });

// Riwayat kuota user untuk tagihan bulan lalu (master_department_pin_quotas). amount null = tanpa kuota.
const saveQuotas = (pins, amount, who) => pins.length && db.sequelize.query(
  `INSERT INTO master_department_pin_quotas (pin, period, amount, created_by, created_at)
   SELECT unnest(ARRAY[:pins]::varchar[]), :period, :amount, :who, now()
   ON CONFLICT (pin, period) DO UPDATE SET amount = EXCLUDED.amount, created_by = EXCLUDED.created_by, created_at = now()`,
  { replacements: { pins, period: currentPeriod(), amount, who } });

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

    const [departments, usageRows, topups, pinCounts, budgets, nowBudgets, upcomingRows] = await Promise.all([
      db.masterdepartment.findAll({ order: [['name', 'ASC']] }),
      usageByDepartment(start, end, { budget: true }),
      topupsByDepartment(start, end),
      db.masterdepartmentpin.findAll({
        attributes: ['department_id', [fn('COUNT', '*'), 'n'],
          [literal('COUNT(*) FILTER (WHERE is_limited)'), 'limited']],
        group: ['department_id'], raw: true
      }),
      budgetsFor(periodKey(month, year)),
      budgetsFor(currentPeriod()),
      db.sequelize.query('SELECT department_id, period, amount FROM master_department_budgets WHERE period > :p ORDER BY period',
        { replacements: { p: currentPeriod() }, type: QueryTypes.SELECT })
    ]);
    const usage = new Map(usageRows.map(r => [r.department_id, r]));
    const pins = new Map(pinCounts.map(r => [r.department_id, r]));

    const data = departments.map((d) => {
      const u = usage.get(d.id);
      const topup = topups.get(d.id);
      const base = budgets.get(d.id) || 0;
      const budget = base + (topup ? topup.total : 0);
      const used = u ? parseFloat(u.total_cost) : 0;
      const topupTotal = topup ? topup.total : 0;
      return {
        id: d.id,
        name: d.name,
        pic_name: d.pic_name,
        pic_email: d.pic_email,
        // Budget dasar bulan yang dipilih; current_budget = bulan berjalan (isi form); upcoming = perubahan yang belum berlaku
        monthly_budget: base,
        current_budget: nowBudgets.get(d.id) || 0,
        upcoming_budgets: upcomingRows.filter(r => r.department_id === d.id).map(r => ({ period: r.period, amount: parseFloat(r.amount) })),
        budget,
        topup_total: topupTotal,
        topup_count: topup ? topup.count : 0,
        // Bagian talangan yang terpakai (pemakaian di atas budget dasar); sisanya hangus saat reset bulanan.
        topup_used: base > 0 ? Math.min(topupTotal, Math.max(0, used - base)) : 0,
        excluded_usage: u ? parseFloat(u.excluded_cost) : 0,
        alert_threshold: parseFloat(d.alert_threshold),
        enforce_level: d.enforce_level,
        usage: used,
        total_calls: u ? parseInt(u.total_calls, 10) : 0,
        remaining: budget - used,
        pin_count: pins.has(d.id) ? parseInt(pins.get(d.id).n, 10) : 0,
        limited_pins: pins.has(d.id) ? parseInt(pins.get(d.id).limited, 10) : 0
      };
    });

    const unmapped = usage.get(null);
    const mappedUsage = data.reduce((sum, d) => sum + d.usage, 0);
    const excludedUsage = data.reduce((sum, d) => sum + d.excluded_usage, 0);
    const unmappedCost = unmapped ? parseFloat(unmapped.total_cost) : 0;
    const totalBudget = data.reduce((sum, d) => sum + d.monthly_budget + d.topup_total, 0);
    res.json({
      period: { month, year },
      data,
      unmapped: { total_cost: unmappedCost, total_calls: unmapped ? parseInt(unmapped.total_calls, 10) : 0 },
      totals: { budget: totalBudget, usage: mappedUsage, remaining: totalBudget - mappedUsage, all_cost: mappedUsage + excludedUsage + unmappedCost }
    });
  } catch (error) {
    sendError(res, error);
  }
};

exports.createProfile = async (req, res) => {
  try {
    const { profile, budget } = await parseProfile(req.body);
    const id = await db.sequelize.transaction(async (transaction) => {
      await assertNameFree(profile.name, null, transaction);
      const dept = await db.masterdepartment.create(profile, { transaction });
      await saveBudget(dept.id, budget, by(req), transaction);
      return dept.id;
    });
    await logEvent(id, 'profile', `Department created, monthly budget ${rupiah(budget.amount)} from ${monthLabel(budget.period)}`, by(req));
    await logAudit('department', `Department "${profile.name}" created`, by(req));
    checkDepartments(id).catch(() => {});
    res.status(201).json({ id });
  } catch (error) {
    sendError(res, error);
  }
};

// Setelah top up: kalau sisa jatah bulan ini positif, PIN departemen yang sedang dibatasi dikembalikan.
// Gagal di CUCM (atau CUCM belum diatur) tidak menggagalkan top up; hasilnya dikembalikan ke layar.
const restoreIfFunded = async (id, who) => {
  const [status] = await budgetStatus(id);
  const limited = await db.masterdepartmentpin.count({ where: { department_id: id, is_limited: true, limit_reason: 'department' } });
  if (!limited || !status || status.remaining <= 0) return null;
  try {
    return await facLimit.restoreDepartment(id, who, 'department');
  } catch (error) {
    return { error: error.message };
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const { id } = req.params;
    const { profile, budget } = await parseProfile(req.body);
    const changes = [];
    let budgetNow = false;
    await db.sequelize.transaction(async (transaction) => {
      const dept = await db.masterdepartment.findByPk(id, { transaction });
      if (!dept) throw fail(404, 'Department not found');
      await assertNameFree(profile.name, id, transaction);
      // Bandingkan dengan budget yang berlaku di bulan mulai; perubahan disimpan sebagai riwayat, bulan sebelumnya tidak berubah
      const before = (await budgetsFor(budget.period)).get(id) || 0;
      if (before !== budget.amount) {
        await saveBudget(id, budget, by(req), transaction);
        budgetNow = budget.period === currentPeriod();
        changes.push(`Monthly budget ${rupiah(before)} to ${rupiah(budget.amount)} from ${monthLabel(budget.period)}`);
      }
      if (dept.name !== profile.name) changes.push(`Name "${dept.name}" to "${profile.name}"`);
      if (parseFloat(dept.alert_threshold) !== profile.alert_threshold) changes.push(`Alert threshold ${rupiah(dept.alert_threshold)} to ${rupiah(profile.alert_threshold)}`);
      if (dept.enforce_level !== profile.enforce_level) changes.push(`Enforcing level ${levelText(dept.enforce_level)} to ${levelText(profile.enforce_level)} (applies to the next limit)`);
      await dept.update(profile, { transaction });
    });
    if (changes.length) await logEvent(id, 'profile', changes.join('; '), by(req));
    const renamed = changes.find(c => c.startsWith('Name "'));
    if (renamed) await logAudit('department', `Department renamed: ${renamed.slice(5)}`, by(req));
    // Jatah atau batas yang berubah bisa langsung memicu (atau mereset) email threshold
    checkDepartments(id).catch(() => {});
    // Budget bulan ini naik: PIN yang dibatasi karena jatah departemen dipulihkan bila sisanya kini positif
    if (budgetNow) await restoreIfFunded(id, by(req)).catch(() => {});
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
      attributes: ['id', 'pin', 'description', 'authorization_level', 'is_excluded', 'is_user_excluded', 'is_limited', 'limit_reason', 'limited_level', 'user_quota'],
      order: [['pin', 'ASC']],
      raw: true
    });
    const [owners, usage] = await Promise.all([
      db.masterusersextension.findAll({ where: { pin: pins.map(p => p.pin) }, attributes: ['id', 'pin', 'name', 'team_id'], raw: true }),
      db.sequelize.query(
        `SELECT pin, call_type, COUNT(*) AS calls, SUM(duration) AS duration, SUM(cost) AS cost
         FROM calls_processed WHERE pin IN (:pins) AND normalized_time BETWEEN :start AND :end GROUP BY pin, call_type`,
        { replacements: { pins: pins.length ? pins.map(p => p.pin) : [''], start, end }, type: QueryTypes.SELECT })
    ]);
    const ownerOf = new Map(owners.map(o => [o.pin, o]));
    res.json(pins.map((p) => {
      const rows = usage.filter(u => u.pin === p.pin);
      return {
        ...p,
        user_quota: p.user_quota === null ? null : parseFloat(p.user_quota),
        owner_name: ownerOf.get(p.pin)?.name || null,
        // Level dan nama diubah lewat endpoint Users (menulis ke CUCM), jadi butuh id user
        user_id: ownerOf.get(p.pin)?.id || null,
        team_id: ownerOf.get(p.pin)?.team_id || null,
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

    // PIN yang pernah dihapus lalu didaftarkan lagi mulai tanpa kuota, bukan mewarisi kuota lamanya
    await saveQuotas(fresh, null, by(req));
    if (fresh.length) await logEvent(id, 'pin', `${fresh.length} PIN added: ${fresh.slice(0, 5).join(', ')}${fresh.length > 5 ? ', ...' : ''}`, by(req), fresh.length === 1 ? fresh[0] : null);
    // Deskripsi dan level PIN baru diambil dari CUCM bila terhubung; gagal tidak menggagalkan penambahan PIN.
    if (fresh.length && cucm.isConfigured()) {
      await syncPins(await db.masterdepartmentpin.findAll({ where: { pin: fresh } }), by(req)).catch(() => {});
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
    // Hanya field yang dikirim yang diubah. Level tidak bisa diubah di sini: sumbernya CUCM (Sync from CUCM).
    const { description, user_quota } = req.body;
    const changes = {};
    for (const flag of ['is_excluded', 'is_user_excluded']) {
      if (req.body[flag] === undefined) continue;
      if (typeof req.body[flag] !== 'boolean') throw fail(400, `${flag} must be true or false`);
      changes[flag] = req.body[flag];
    }
    if (description !== undefined) {
      const text = String(description ?? '').trim();
      if (text.length > 100) throw fail(400, 'Description is at most 100 characters');
      changes.description = text || null;
    }
    if (user_quota !== undefined) {
      // Kosong = tanpa kuota user
      const raw = user_quota === null || user_quota === '' ? null : Number(user_quota);
      if (raw !== null && !(Number.isFinite(raw) && raw > 0 && raw <= 1e12)) throw fail(400, 'User quota must be more than 0, or empty for no quota');
      changes.user_quota = raw;
    }
    const teamGiven = req.body.team_id !== undefined;
    if (Object.keys(changes).length === 0 && !teamGiven) throw fail(400, 'Nothing to update');
    const pin = await db.masterdepartmentpin.findByPk(req.params.id);
    if (!pin) throw fail(404, 'PIN not found');
    // Team melekat ke user pemilik PIN (menu Users), hanya team milik departemen PIN ini; null = tanpa team
    let owner, team, oldTeam;
    if (teamGiven) {
      owner = await db.masterusersextension.findOne({ where: { pin: pin.pin }, include: [{ model: db.masterteam, as: 'team', attributes: ['name'] }] });
      if (!owner) throw fail(400, 'This PIN has no user in Users Profile, so it cannot have a team');
      team = req.body.team_id && isUuid(req.body.team_id) ? await db.masterteam.findOne({ where: { id: req.body.team_id, department_id: pin.department_id } }) : null;
      if (req.body.team_id && !team) throw fail(400, 'Team not found in this department');
      oldTeam = owner.team?.name || null;
    }
    if (Object.keys(changes).length) await db.masterdepartmentpin.update(changes, { where: { id: req.params.id } });
    const notes = [];
    if (teamGiven && owner.team_id !== (team?.id || null)) {
      await owner.update({ team_id: team?.id || null });
      notes.push(`team ${oldTeam || 'none'} to ${team?.name || 'none'}`);
    }
    const deptChanged = changes.is_excluded !== undefined && changes.is_excluded !== pin.is_excluded;
    const userChanged = changes.is_user_excluded !== undefined && changes.is_user_excluded !== pin.is_user_excluded;
    if (deptChanged) notes.push(changes.is_excluded ? 'Exclude dept on' : 'Exclude dept off');
    if (userChanged) notes.push(changes.is_user_excluded ? 'Exclude user on' : 'Exclude user off');
    const oldQuota = pin.user_quota === null ? null : parseFloat(pin.user_quota);
    const quotaChanged = changes.user_quota !== undefined && changes.user_quota !== oldQuota;
    if (quotaChanged) await saveQuotas([pin.pin], changes.user_quota, by(req));
    const quotaText = (q) => (q === null ? 'none' : rupiah(q));
    if (quotaChanged) notes.push(`user quota ${quotaText(oldQuota)} to ${quotaText(changes.user_quota)}`);
    if (notes.length) await logEvent(pin.department_id, 'pin', `PIN ${pin.pin}: ${notes.join(', ')}`, by(req), pin.pin);
    // Kuota atau Exclude yang berubah langsung berlaku: pulihkan yang kini di bawah kuota, batasi yang di atasnya. Gagal di CUCM tidak menggagalkan simpan.
    if (quotaChanged || deptChanged || userChanged) {
      if (pin.is_limited) await facLimit.settlePin(await pin.reload(), by(req)).catch(() => {});
      // Exclude dept dilepas saat jatah sudah habis: PIN langsung dibatasi, tidak menunggu import berikutnya
      if (deptChanged && !changes.is_excluded) {
        const [status] = await budgetStatus(pin.department_id);
        if (status && status.remaining <= 0) await facLimit.limitDepartments([pin.department_id]).catch(() => {});
      }
      await facLimit.restoreUserLimited(pin.department_id, by(req)).catch(() => {});
      await facLimit.limitOverUserQuota().catch(() => {});
    }
    res.json({ id: req.params.id, ...changes, ...(teamGiven && { team_id: team?.id || null }) });
  } catch (error) {
    sendError(res, error);
  }
};

// Pindah PIN ke departemen lain dalam satu langkah (tanpa jeda PIN tanpa departemen): kuota, Exclude dan deskripsi ikut.
// Riwayat panggilan tetap di departemen asal (terkunci saat import). Budget departemen tujuan berlaku mulai import berikutnya.
exports.movePin = async (req, res) => {
  try {
    const pin = await db.masterdepartmentpin.findByPk(req.params.id, { include: [{ model: db.masterdepartment, as: 'department', attributes: ['name'] }] });
    if (!pin) throw fail(404, 'PIN not found');
    if (pin.is_limited) throw fail(400, 'This PIN is limited in CUCM. Raise its user quota, tick Exclude or add temporary balance before moving it.');
    const target = isUuid(req.body.department_id) && await db.masterdepartment.findByPk(req.body.department_id, { attributes: ['id', 'name'] });
    if (!target) throw fail(400, 'Choose the department to move to');
    const fromId = pin.department_id;
    if (target.id === fromId) throw fail(400, 'The PIN is already in this department');
    const team = req.body.team_id && isUuid(req.body.team_id) ? await db.masterteam.findOne({ where: { id: req.body.team_id, department_id: target.id } }) : null;
    if (req.body.team_id && !team) throw fail(400, 'Team not found in the target department');
    const owner = await db.masterusersextension.findOne({ where: { pin: pin.pin }, include: [{ model: db.masterteam, as: 'team', attributes: ['department_id'] }] });
    // Team lama milik departemen asal tidak cocok lagi: ganti ke team pilihan, atau kosongkan
    const newTeamId = team ? team.id : owner?.team?.department_id === fromId ? null : owner?.team_id;
    await db.sequelize.transaction(async (transaction) => {
      await pin.update({ department_id: target.id }, { transaction });
      if (owner && owner.team_id !== newTeamId) await owner.update({ team_id: newTeamId }, { transaction });
    });
    await logEvent(fromId, 'pin', `PIN ${pin.pin} moved to "${target.name}"`, by(req), pin.pin);
    await logEvent(target.id, 'pin', `PIN ${pin.pin} moved from "${pin.department.name}"${team ? `, team ${team.name}` : ''}`, by(req), pin.pin);
    res.json({ message: 'PIN moved', department: target.name });
  } catch (error) {
    sendError(res, error);
  }
};

exports.deletePin = async (req, res) => {
  try {
    const pin = await db.masterdepartmentpin.findByPk(req.params.id, { attributes: ['pin', 'department_id', 'is_limited'] });
    if (pin && pin.is_limited) throw fail(400, 'This PIN is limited in CUCM. Raise its user quota, tick Exclude or add temporary balance before removing it.');
    const count = await db.masterdepartmentpin.destroy({ where: { id: req.params.id } });
    if (!count) throw fail(404, 'PIN not found');
    await logEvent(pin.department_id, 'pin', `PIN ${pin.pin} removed`, by(req), pin.pin);
    res.json({ message: 'PIN deleted' });
  } catch (error) {
    sendError(res, error);
  }
};

// Rate per tipe panggilan untuk departemen: custom_rate null = ikut rate default di menu Call Types.
const ratesOf = (id) => db.sequelize.query(
  `SELECT t.id AS call_type_id, t.name, t.rate_per_second AS default_rate, d.rate_per_second AS custom_rate
   FROM master_call_types t LEFT JOIN master_department_call_types d ON d.call_type_id = t.id AND d.department_id = :id
   WHERE t.is_active AND t.scope <> 'Internal' ORDER BY t.id`,
  { replacements: { id }, type: QueryTypes.SELECT }
).then(rows => rows.map(r => ({ ...r, default_rate: parseFloat(r.default_rate), custom_rate: r.custom_rate === null ? null : parseFloat(r.custom_rate) })));

exports.getRates = async (req, res) => {
  try {
    res.json(await ratesOf(req.params.id));
  } catch (error) {
    sendError(res, error);
  }
};

// Body: { rates: [{ call_type_id, custom_rate }] }, custom_rate null = kembali ke default. Berlaku untuk panggilan yang diimpor setelahnya.
exports.updateRates = async (req, res) => {
  try {
    const { id } = req.params;
    if (!Array.isArray(req.body.rates)) throw fail(400, 'rates must be a list');
    if (!await db.masterdepartment.findByPk(id)) throw fail(404, 'Department not found');
    const current = new Map((await ratesOf(id)).map(r => [r.call_type_id, r]));
    const fmt = (n) => `Rp ${Number(n).toLocaleString('en-US', { maximumFractionDigits: 4 })}/s`;
    const changes = [];
    await db.sequelize.transaction(async (transaction) => {
      for (const { call_type_id: typeId, custom_rate: input } of req.body.rates) {
        const row = current.get(Number(typeId));
        if (!row) throw fail(400, `Unknown call type ${typeId}`);
        const rate = input === null || input === '' || input === undefined ? null : Number(input);
        // master_department_call_types.rate_per_second DECIMAL(10,4)
        if (rate !== null && !(Number.isFinite(rate) && rate >= 0 && rate < 1e6)) throw fail(400, `${row.name}: rate per second must be a number from 0 to 999,999`);
        if (rate === row.custom_rate) continue;
        if (rate === null) await db.masterdepartmentcalltype.destroy({ where: { department_id: id, call_type_id: row.call_type_id }, transaction });
        else await db.masterdepartmentcalltype.upsert({ department_id: id, call_type_id: row.call_type_id, rate_per_second: rate }, { transaction, conflictFields: ['department_id', 'call_type_id'] });
        const label = (r) => (r === null ? `default (${fmt(row.default_rate)})` : `custom ${fmt(r)}`);
        changes.push(`${row.name} rate ${label(row.custom_rate)} to ${label(rate)}`);
      }
    });
    if (changes.length) await logEvent(id, 'profile', `${changes.join('; ')}. Applies to calls imported from now on`, by(req));
    res.json(await ratesOf(id));
  } catch (error) {
    sendError(res, error);
  }
};

// Riwayat top up satu departemen untuk bulan yang dipilih (default bulan berjalan), terbaru di atas.
exports.getTopups = async (req, res) => {
  try {
    const now = new Date();
    const month = parseInt(req.query.month, 10) || now.getMonth() + 1;
    const year = parseInt(req.query.year, 10) || now.getFullYear();
    if (month < 1 || month > 12) throw fail(400, 'month must be 1-12');
    const { start, end } = monthRange(month, year);
    const rows = await db.masterdepartmenttopup.findAll({
      where: { department_id: req.params.id, created_at: { [Op.between]: [start, end] } },
      attributes: ['id', 'amount', 'note', 'created_by', 'created_at', 'expires_at', 'used_amount'],
      order: [['created_at', 'DESC']]
    });
    res.json(rows.map(r => ({ ...r.toJSON(), amount: parseFloat(r.amount), used_amount: r.used_amount === null ? null : parseFloat(r.used_amount) })));
  } catch (error) {
    sendError(res, error);
  }
};

// Top up menambah jatah bulan ini saja dan bukan biaya di Invoice. Mencatat siapa dan kapan.
exports.createTopup = async (req, res) => {
  try {
    const { id } = req.params;
    const amount = money(req.body.amount, 'Amount');
    if (amount <= 0) throw fail(400, 'Amount must be more than 0');
    const note = String(req.body.note || '').trim().slice(0, 255) || null;
    // expires_at kosong = sampai akhir bulan. Waktu yang melewati akhir bulan dipotong ke akhir bulan (expires_at kosong).
    const raw = req.body.expires_at;
    const until = raw === undefined || raw === null || raw === '' ? null : new Date(raw);
    const now = new Date();
    if (until && (Number.isNaN(until.getTime()) || until <= now)) throw fail(400, 'Valid until must be a time after now');
    const expiresAt = until && until < monthRange(now.getMonth() + 1, now.getFullYear()).end ? until : null;
    if (!(await db.masterdepartment.findByPk(id, { attributes: ['id'] }))) throw fail(404, 'Department not found');
    await db.masterdepartmenttopup.create({ department_id: id, amount, note, created_by: by(req), expires_at: expiresAt });
    const validity = expiresAt ? `valid until ${expiresAt.toLocaleString('en-GB', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' })}` : 'valid until end of month';
    await logEvent(id, 'topup', `Temporary balance ${rupiah(amount)}${note ? ` (${note})` : ''}, ${validity}`, by(req));
    checkDepartments(id).catch(() => {});
    res.status(201).json({ id, restore: await restoreIfFunded(id, by(req)) });
  } catch (error) {
    sendError(res, error);
  }
};

// Riwayat kejadian satu departemen, terbaru di atas (maks. 200).
exports.getEvents = async (req, res) => {
  try {
    const rows = await db.masterdepartmentevent.findAll({
      where: { department_id: req.params.id },
      attributes: ['id', 'type', 'message', 'created_by', 'created_at', 'pin'],
      order: [['created_at', 'DESC'], ['id', 'DESC']],
      limit: 200,
      raw: true
    });
    res.json(rows);
  } catch (error) {
    sendError(res, error);
  }
};

// Pemakaian satu departemen untuk bulan yang dipilih: per tipe panggilan dan per hari (WIB). Semua PIN ikut, termasuk yang di-Exclude.
exports.getUsage = async (req, res) => {
  try {
    const now = new Date();
    const month = parseInt(req.query.month, 10) || now.getMonth() + 1;
    const year = parseInt(req.query.year, 10) || now.getFullYear();
    if (month < 1 || month > 12) throw fail(400, 'month must be 1-12');
    const { start, end } = monthRange(month, year);
    // Departemen panggilan sama dengan usageByDepartment: dari PIN, kalau tidak dari team user.
    const base = `FROM calls_processed c
      LEFT JOIN master_users_extensions u ON u.id = c.user_id
      LEFT JOIN master_teams t ON t.id = u.team_id
      WHERE COALESCE(c.department_id, t.department_id) = :id AND c.normalized_time BETWEEN :start AND :end`;
    // Semua panggilan bulan itu; grafik dan filter Usage dihitung di browser.
    // shortcut: satu departemen ~ ratusan-ribuan panggilan/bulan masih ringan; kalau puluhan ribu, pindahkan agregasi ke SQL.
    const calls = await db.sequelize.query(
      `SELECT c.id, c.normalized_time, EXTRACT(DAY FROM c.normalized_time AT TIME ZONE 'Asia/Jakarta')::int AS day,
              c.pin, c.caller_extension, c.destination_number, c.call_type, c.duration, c.cost, c.is_excluded, c.is_user_excluded
       ${base} ORDER BY c.normalized_time DESC`,
      { replacements: { id: req.params.id, start, end }, type: QueryTypes.SELECT }
    );
    res.json({ calls: calls.map(c => ({ ...c, duration: parseInt(c.duration, 10), cost: parseFloat(c.cost) })) });
  } catch (error) {
    sendError(res, error);
  }
};

// Sinkron dari CUCM (hanya baca): isi deskripsi PIN yang kosong dari nama FAC dan samakan level.
exports.syncProfile = async (req, res) => {
  try {
    const pins = await db.masterdepartmentpin.findAll({ where: { department_id: req.params.id } });
    res.json(await syncPins(pins, by(req)));
  } catch (error) {
    sendError(res, error);
  }
};
