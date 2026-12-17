const fs = require('fs-extra');
const path = require('path');
const log = require('../logger').child({ label: 'REPORT' });
const { usageByDepartment, monthSummary, monthRange, periodKey } = require('../services/departmentUsage');
const db = require('../models');
const { callsprocessed: CallsProcessed, masterusersextension: MasterUsersExtension, cdrraw: CdrRaw, masterdepartment: MasterDepartment, masterteam: MasterTeam, sequelize } = require('../models');
const { Op, fn, col, json, QueryTypes } = require('sequelize');

// Helper function diletakkan di luar class agar aman dari masalah 'this'
const getCucmCauseDescription = (code) => {
    const causes = {
        '0': 'Normal / No Error',
        '1': 'Unallocated Number',
        '16': 'Normal Call Clearing',
        '17': 'User Busy',
        '18': 'No User Responding',
        '19': 'No Answer from User',
        '21': 'Call Rejected',
        '27': 'Destination Out of Order',
        '28': 'Invalid Number Format',
        '31': 'Normal Unspecified',
        '34': 'No Circuit / Channel Available',
        '38': 'Network Out of Order',
        '41': 'Temporary Failure',
        '47': 'Resource Unavailable',
        '111': 'Protocol Error'
    };
    return causes[code] || `Error Code ${code}`;
};

const convertCiscoTimestamp = (epoch) => {
    const parsedEpoch = parseInt(epoch);

    if (isNaN(parsedEpoch) || parsedEpoch === 0) {
        return null;
    }
    const adjustedEpoch = parsedEpoch - (7 * 3600);

    return new Date(adjustedEpoch * 1000);
};

// Pemakaian per pemanggil: per PIN, atau per ekstensi untuk panggilan tanpa PIN. key = 'pin:<pin>' | 'ext:<ekstensi>'.
// Departemen panggilan sama dengan usageByDepartment (PIN dulu, lalu team user). dept: uuid, null = tanpa departemen, undefined = semua.
const usageByCaller = (start, end, { dept, limit } = {}) => sequelize.query(
    `SELECT CASE WHEN c.pin IS NULL THEN 'ext:' || COALESCE(c.caller_extension, '') ELSE 'pin:' || c.pin END AS key,
            c.pin, CASE WHEN c.pin IS NULL THEN c.caller_extension END AS caller_extension,
            COALESCE(MAX(up.name), MAX(uc.name)) AS name,
            MAX(dc.name) AS department,
            COALESCE(bool_or(p.is_excluded), false) AS is_excluded,
            COALESCE(bool_or(p.is_limited), false) AS is_limited,
            MAX(p.limit_reason) AS limit_reason,
            MAX(p.user_quota) AS user_quota,
            COUNT(c.id) AS total_calls, COALESCE(SUM(c.duration), 0) AS total_duration, COALESCE(SUM(c.cost), 0) AS total_cost
     FROM calls_processed c
     LEFT JOIN master_department_pins p ON p.pin = c.pin
     LEFT JOIN master_users_extensions up ON up.pin = c.pin
     LEFT JOIN master_users_extensions uc ON uc.id = c.user_id
     LEFT JOIN master_teams t ON t.id = uc.team_id
     LEFT JOIN master_departments dc ON dc.id = COALESCE(c.department_id, t.department_id)
     WHERE c.normalized_time BETWEEN :start AND :end
     ${dept === undefined ? '' : dept === null ? 'AND COALESCE(c.department_id, t.department_id) IS NULL' : 'AND COALESCE(c.department_id, t.department_id) = :dept'}
     GROUP BY 1, 2, 3
     ORDER BY SUM(c.cost) DESC NULLS LAST
     ${limit ? 'LIMIT :limit' : ''}`,
    { replacements: { start, end, dept: dept ?? null, limit: limit || null }, type: QueryTypes.SELECT }
);

// Filter calls_processed untuk key dari usageByCaller
const callerWhere = (key) => {
    if (key.startsWith('pin:')) return { pin: key.slice(4) };
    if (key.startsWith('ext:')) return { pin: null, caller_extension: key.slice(4) ? key.slice(4) : { [Op.or]: [null, ''] } };
    return null;
};

// Ringkasan budget (monthSummary) per departemen, dijumlah untuk tiap bulan dalam rentang (maks 60 bulan)
const budgetSummaries = async (sMonth, sYear, eMonth, eYear) => {
    const total = new Map();
    let m = parseInt(sMonth, 10), y = parseInt(sYear, 10), guard = 0;
    while ((y < eYear || (y == eYear && m <= eMonth)) && guard++ < 60) {
        for (const [id, s] of await monthSummary(m, y)) {
            const t = total.get(id) || { base: 0, topup: 0, topup_used: 0, within_budget: 0, over_limit: 0, excluded: 0, no_budget: 0 };
            for (const k of Object.keys(t)) t[k] += s[k];
            total.set(id, t);
        }
        if (++m > 12) { m = 1; y++; }
    }
    return total;
};

// Kuota user per PIN tiap bulan dalam rentang: Map pin -> [{ period, quota, used, excluded, over }].
// quota = kuota yang berlaku bulan itu (riwayat, null = tanpa kuota); used = biaya yang dihitung ke kuota; excluded = biaya saat PIN di-Exclude.
const quotaByMonth = async (pins, sMonth, sYear, eMonth, eYear) => {
    const out = new Map(pins.map(p => [p, []]));
    if (pins.length === 0) return out;
    let m = parseInt(sMonth, 10), y = parseInt(sYear, 10), guard = 0;
    while ((y < eYear || (y == eYear && m <= eMonth)) && guard++ < 60) {
        const period = periodKey(m, y);
        const { start, end } = monthRange(m, y);
        const [quotas, usage] = await Promise.all([
            sequelize.query(
                `SELECT DISTINCT ON (pin) pin, amount FROM master_department_pin_quotas
                 WHERE pin IN (:pins) AND period <= :period ORDER BY pin, period DESC`,
                { replacements: { pins, period }, type: QueryTypes.SELECT }),
            sequelize.query(
                `SELECT pin, COALESCE(SUM(cost) FILTER (WHERE NOT is_excluded), 0) AS used, COALESCE(SUM(cost) FILTER (WHERE is_excluded), 0) AS excluded
                 FROM calls_processed WHERE pin IN (:pins) AND normalized_time BETWEEN :start AND :end GROUP BY pin`,
                { replacements: { pins, start, end }, type: QueryTypes.SELECT })
        ]);
        const quotaOf = new Map(quotas.map(q => [q.pin, q.amount === null ? null : parseFloat(q.amount)]));
        const usageOf = new Map(usage.map(u => [u.pin, u]));
        for (const pin of pins) {
            const quota = quotaOf.get(pin) ?? null;
            const used = parseFloat(usageOf.get(pin)?.used || 0);
            out.get(pin).push({ period, quota, used, excluded: parseFloat(usageOf.get(pin)?.excluded || 0), over: quota === null ? 0 : Math.max(0, used - quota) });
        }
        if (++m > 12) { m = 1; y++; }
    }
    return out;
};

class ReportController {
    // Invoice per User: per PIN (atau ekstensi untuk panggilan tanpa PIN)
    getInvoicePerUser = async (req, res) => {
        try {
            const { startMonth, startYear, endMonth, endYear, month, year } = req.query;
            const sMonth = startMonth || month || (new Date().getMonth() + 1);
            const sYear = startYear || year || new Date().getFullYear();
            const eMonth = endMonth || month || sMonth;
            const eYear = endYear || year || sYear;

            const startDate = new Date(sYear, sMonth - 1, 1, 0, 0, 0);
            const endDate = new Date(eYear, eMonth, 0, 23, 59, 59);

            const report = await usageByCaller(startDate, endDate);
            res.json({ success: true, period: { startDate, endDate }, data: report });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    // Invoice per Department
    getInvoicePerDepartment = async (req, res) => {
        try {
            const { startMonth, startYear, endMonth, endYear, month, year } = req.query;
            const sMonth = startMonth || month || (new Date().getMonth() + 1);
            const sYear = startYear || year || new Date().getFullYear();
            const eMonth = endMonth || month || sMonth;
            const eYear = endYear || year || sYear;

            const startDate = new Date(sYear, sMonth - 1, 1, 0, 0, 0);
            const endDate = new Date(eYear, eMonth, 0, 23, 59, 59);

            // Departemen dari PIN bila ada, kalau tidak dari team pemakai; department_id kosong = tidak terpetakan
            const rows = await usageByDepartment(startDate, endDate);
            const names = new Map((await MasterDepartment.findAll({ attributes: ['id', 'name'] })).map(d => [d.id, d.name]));
            const budgets = await budgetSummaries(sMonth, sYear, eMonth, eYear);
            const report = rows
                .map(r => {
                    const b = budgets.get(r.department_id);
                    return { ...r, department: names.get(r.department_id) || null, budget: b && (b.base > 0 || b.topup > 0) ? b : null };
                })
                .sort((a, b) => parseFloat(b.total_cost) - parseFloat(a.total_cost));

            res.json({ success: true, period: { startDate, endDate }, data: report });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    // Detail satu invoice (untuk dicetak). type: user | dept.
    // id user: key usageByCaller ('pin:<pin>' | 'ext:<ekstensi>'). id dept: uuid departemen, 'unassigned' untuk panggilan tanpa departemen.
    getInvoiceDetail = async (req, res) => {
        try {
            const { type, id, startMonth, startYear, endMonth, endYear } = req.query;
            if (!['user', 'dept'].includes(type) || !id) {
                return res.status(400).json({ success: false, message: 'type (user or dept) and id are required' });
            }
            const sMonth = startMonth || (new Date().getMonth() + 1);
            const sYear = startYear || new Date().getFullYear();
            const eMonth = endMonth || sMonth;
            const eYear = endYear || sYear;
            const startDate = new Date(sYear, sMonth - 1, 1, 0, 0, 0);
            const endDate = new Date(eYear, eMonth, 0, 23, 59, 59);

            // Satu join user -> team cukup untuk filter departemen ($user.team_id$, $user.team.department_id$)
            const joinUser = {
                model: MasterUsersExtension,
                as: 'user',
                attributes: [],
                required: false,
                include: [{ model: MasterTeam, as: 'team', attributes: [], required: false }]
            };

            let filter, entity, quota = null;
            if (type === 'user') {
                filter = callerWhere(id);
                if (!filter) return res.status(400).json({ success: false, message: 'id must be pin:<pin> or ext:<extension>' });
                if (filter.pin) {
                    const pin = filter.pin;
                    const u = await MasterUsersExtension.findOne({ where: { pin }, include: [{ model: MasterTeam, as: 'team', attributes: ['name'] }] });
                    // Departemen mengikuti departemen PIN di Dept Profiles
                    const pinDept = await db.masterdepartmentpin.findOne({ where: { pin }, include: [{ model: MasterDepartment, as: 'department', attributes: ['name'] }] });
                    entity = { name: u?.name || `PIN ${pin}`, code: pin, pin, team: u?.team?.name || null, department: pinDept?.department?.name || null };
                    // Kuota user hanya untuk PIN yang terdaftar di Dept Profiles
                    if (pinDept) quota = (await quotaByMonth([pin], sMonth, sYear, eMonth, eYear)).get(pin);
                } else {
                    const ext = id.slice(4);
                    entity = { name: `Ext ${ext || '-'} (no PIN)`, extension: ext };
                }
            } else if (id === 'unassigned') {
                filter = { department_id: null, [Op.or]: [{ user_id: null }, { '$user.team_id$': null }] };
                entity = { name: 'No Department' };
            } else {
                const d = await MasterDepartment.findByPk(id);
                if (!d) return res.status(404).json({ success: false, message: 'Department not found' });
                filter = { [Op.or]: [{ department_id: id }, { department_id: null, '$user.team.department_id$': id }] };
                entity = { name: d.name };
            }

            const where = { ...filter, normalized_time: { [Op.between]: [startDate, endDate] } };
            const sums = [
                [fn('COUNT', col('callsprocessed.id')), 'total_calls'],
                [fn('SUM', col('duration')), 'total_duration'],
                [fn('SUM', col('cost')), 'total_cost']
            ];

            const byType = await CallsProcessed.findAll({
                attributes: ['call_type', ...sums],
                include: [joinUser],
                where, group: ['call_type'], order: [[fn('SUM', col('cost')), 'DESC']], raw: true
            });

            let lines = null, members = null;
            if (type === 'user') {
                lines = await CallsProcessed.findAll({
                    attributes: ['normalized_time', 'destination_number', 'call_type', 'duration', 'cost'],
                    where, order: [['normalized_time', 'ASC']], raw: true
                });
            } else {
                members = await usageByCaller(startDate, endDate, { dept: id === 'unassigned' ? null : id });
                // Kuota dan lewat kuota per PIN, dijumlah untuk tiap bulan dalam rentang (bulan tanpa kuota tidak ikut)
                const quotas = await quotaByMonth(members.filter(m => m.pin).map(m => m.pin), sMonth, sYear, eMonth, eYear);
                members = members.map((m) => {
                    const months = (m.pin && quotas.get(m.pin)) || [];
                    const withQuota = months.filter(q => q.quota !== null);
                    return { ...m, quota: withQuota.length ? withQuota.reduce((n, q) => n + q.quota, 0) : null, over_quota: withQuota.reduce((n, q) => n + q.over, 0) };
                });
            }

            const totals = byType.reduce((t, r) => ({
                calls: t.calls + parseInt(r.total_calls),
                duration: t.duration + parseInt(r.total_duration || 0),
                cost: t.cost + parseFloat(r.total_cost || 0)
            }), { calls: 0, duration: 0, cost: 0 });

            // Invoice departemen: pemakaian dipecah menurut budget tiap bulan (dalam budget, talangan terpakai, lewat batas, PIN Exclude, tanpa budget)
            let budget = null, topups = null, events = null;
            if (type === 'dept' && id !== 'unassigned') {
                const sum = (await budgetSummaries(sMonth, sYear, eMonth, eYear)).get(id);
                if (sum && (sum.base > 0 || sum.topup > 0)) budget = sum;
                // Siapa memberi temporary balance dan kapan: jejak persetujuan di dokumen tagihan
                topups = (await db.masterdepartmenttopup.findAll({
                    where: { department_id: id, created_at: { [Op.between]: [startDate, endDate] } },
                    attributes: ['amount', 'note', 'created_by', 'created_at'], order: [['created_at', 'ASC']], raw: true
                })).map(t => ({ ...t, amount: parseFloat(t.amount) }));
                // Perubahan PIN, kuota, Exclude, budget, dan pembatasan di CUCM selama periode (top up sudah di log sendiri)
                events = await db.masterdepartmentevent.findAll({
                    where: { department_id: id, type: { [Op.ne]: 'topup' }, created_at: { [Op.between]: [startDate, endDate] } },
                    attributes: ['type', 'message', 'created_by', 'created_at'], order: [['created_at', 'ASC'], ['id', 'ASC']], raw: true
                });
            }

            res.json({ success: true, data: { type, entity, period: { startDate, endDate }, byType, lines, members, totals, budget, topups, events, quota } });
        } catch (error) {
            log.error(`Error in getInvoiceDetail: ${error.stack || error}`);
            res.status(500).json({ success: false, message: error.message });
        }
    }

    // Top spenders (per PIN, urut biaya)
    getTopCallers = async (req, res) => {
        try {
            const { startMonth, startYear, endMonth, endYear, month, year, limit = 10 } = req.query;
            const sMonth = startMonth || month || (new Date().getMonth() + 1);
            const sYear = startYear || year || new Date().getFullYear();
            const eMonth = endMonth || month || sMonth;
            const eYear = endYear || year || sYear;

            const startDate = new Date(sYear, sMonth - 1, 1, 0, 0, 0);
            const endDate = new Date(eYear, eMonth, 0, 23, 59, 59);

            // Per PIN, jadi PIN yang belum punya user di Master Users tetap masuk
            const data = await usageByCaller(startDate, endDate, { limit: Math.min(Math.max(parseInt(limit, 10) || 10, 1), 100) });

            res.json({ success: true, period: { startDate, endDate }, data });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    getUserCalls = async (req, res) => {
        try {
            // Mengambil userId dari URL parameter
            const { userId } = req.params;
            // Mengambil opsi filter bulan dan tahun tunggal maupun range tanggal dari query string
            const { month, year, startMonth, startYear, endMonth, endYear } = req.query;

            let startDate, endDate;

            // Menguji jika klien mengirimkan filter rentang tanggal (range) lengkap
            if (startMonth && startYear && endMonth && endYear) {
                // Membuat tanggal mulai (start) dari awal bulan terpilih pukul 00:00:00
                startDate = new Date(parseInt(startYear), parseInt(startMonth) - 1, 1, 0, 0, 0);
                // Membuat tanggal akhir (end) sampai akhir bulan terpilih pukul 23:59:59 secara presisi
                endDate = new Date(parseInt(endYear), parseInt(endMonth), 0, 23, 59, 59);
            } else {
                // Fallback ke filter bulan tunggal atau menggunakan bulan/tahun saat ini
                const sMonth = month || (new Date().getMonth() + 1);
                const sYear = year || new Date().getFullYear();

                // Membuat range tanggal satu bulan penuh
                startDate = new Date(parseInt(sYear), parseInt(sMonth) - 1, 1, 0, 0, 0);
                endDate = new Date(parseInt(sYear), parseInt(sMonth), 0, 23, 59, 59);
            }

            // Melakukan query untuk mengambil semua riwayat panggilan yang dilakukan oleh user tersebut dalam rentang tanggal
            // userId: key usageByCaller ('pin:<pin>' | 'ext:<ekstensi>') atau uuid user
            const calls = await CallsProcessed.findAll({
                where: {
                    ...(callerWhere(userId) || { user_id: userId }),
                    normalized_time: { [Op.between]: [startDate, endDate] }
                },
                // Diurutkan berdasarkan waktu panggil terbaru agar memudahkan visualisasi kronologis
                order: [['normalized_time', 'DESC']],
                include: [
                    // Menyatukan model MasterUsersExtension untuk info profil user
                    {
                        model: MasterUsersExtension,
                        as: 'user',
                        attributes: ['name', 'pin'], include: [{ model: MasterTeam, as: 'team', attributes: ['name'], include: [{ model: MasterDepartment, as: 'department', attributes: ['name'] }] }]
                    },
                    // Menyatukan model CdrRaw untuk mendapatkan origination dan disconnect timestamp asli dari Cisco CUCM
                    {
                        model: CdrRaw,
                        as: 'cdr_raw',
                        attributes: ['dateTimeOrigination', 'dateTimeConnect', 'dateTimeDisconnect']
                    }
                ]
            });

            // Melakukan mapping data mentah ke format siap pakai untuk UI
            const formattedCalls = calls.map(call => {
                // Konversi objek sequelize menjadi JSON mentah
                const data = call.toJSON();
                // Mengambil referensi CDR raw jika tersedia
                const cdr = data.cdr_raw || {};

                // Konversi cisco epoch timestamp (detik) ke objek Date JS
                const dialTime = convertCiscoTimestamp(cdr.dateTimeOrigination);
                const connectTime = convertCiscoTimestamp(cdr.dateTimeConnect);
                const disconnectTime = convertCiscoTimestamp(cdr.dateTimeDisconnect);

                // Hitung durasi berdering sebelum tersambung atau terputus
                let ringingDuration = 0;
                // Jika panggilan berhasil terhubung, selisih waktu connect dan dial adalah durasi ringing
                if (dialTime && connectTime) {
                    ringingDuration = Math.max(0, Math.round((connectTime - dialTime) / 1000));
                } else if (dialTime && disconnectTime) {
                    // Jika panggilan tidak terjawab/gagal, ringing dihitung dari dial hingga terputus
                    ringingDuration = Math.max(0, Math.round((disconnectTime - dialTime) / 1000));
                }


                // Menyusun kembali payload response yang akan dikirim ke client
                return {
                    ...data,
                    timeline: {
                        dial_time: dialTime ? dialTime.toISOString() : null,
                        connect_time: connectTime ? connectTime.toISOString() : null,
                        disconnect_time: disconnectTime ? disconnectTime.toISOString() : null,
                        ringing_duration_seconds: ringingDuration
                    }
                };
            });

            // Mengirim data berformat JSON kembali ke client dengan status HTTP 200 OK
            res.json({ success: true, data: formattedCalls });
        } catch (error) {
            // Menangkap error jika query database gagal
            res.status(500).json({ success: false, message: error.message });
        }
    }


    // Utilization Trend (Daily)
    getUtilization = async (req, res) => {
        try {
            const { startMonth, startYear, endMonth, endYear, month, year } = req.query;
            const sMonth = startMonth || month || (new Date().getMonth() + 1);
            const sYear = startYear || year || new Date().getFullYear();
            const eMonth = endMonth || month || sMonth;
            const eYear = endYear || year || sYear;

            const startDate = new Date(sYear, sMonth - 1, 1, 0, 0, 0);
            const endDate = new Date(eYear, eMonth, 0, 23, 59, 59);

            const report = await CallsProcessed.findAll({
                attributes: [
                    [fn('DATE', col('normalized_time')), 'date'],
                    [fn('COUNT', col('callsprocessed.id')), 'total_calls'],
                    [fn('SUM', col('duration')), 'total_duration']
                ],
                where: {
                    normalized_time: { [Op.between]: [startDate, endDate] }
                },
                group: [fn('DATE', col('normalized_time'))],
                order: [[fn('DATE', col('normalized_time')), 'ASC']]
            });

            res.json({ success: true, period: { startDate, endDate }, data: report });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    // Summary / Cost Allocation (By Call Type)
    getSummary = async (req, res) => {
        try {
            const { startMonth, startYear, endMonth, endYear, month, year } = req.query;
            const sMonth = startMonth || month || (new Date().getMonth() + 1);
            const sYear = startYear || year || new Date().getFullYear();
            const eMonth = endMonth || month || sMonth;
            const eYear = endYear || year || sYear;

            const startDate = new Date(sYear, sMonth - 1, 1, 0, 0, 0);
            const endDate = new Date(eYear, eMonth, 0, 23, 59, 59);

            const report = await CallsProcessed.findAll({
                attributes: [
                    'call_type',
                    [fn('COUNT', col('callsprocessed.id')), 'total_calls'],
                    [fn('SUM', col('duration')), 'total_duration'],
                    [fn('SUM', col('cost')), 'total_cost']
                ],
                where: {
                    normalized_time: { [Op.between]: [startDate, endDate] }
                },
                group: ['call_type'],
                order: [[fn('SUM', col('cost')), 'DESC']]
            });

            res.json({ success: true, period: { startDate, endDate }, data: report });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    // Recent Calls
    getRecentCalls = async (req, res) => {
        try {
            // Ambil 20 panggilan teratas diurutkan berdasarkan waktu tersambung secara descending
            const calls = await CallsProcessed.findAll({
                limit: 20,
                order: [['normalized_time', 'DESC']],
                include: [
                    // Gabungkan dengan data Master User berdasarkan Extension
                    {
                        model: MasterUsersExtension,
                        as: 'user',
                        attributes: ['name', 'pin']
                    },
                    // Gabungkan dengan data CdrRaw mentah untuk mendapatkan timestamp presisi
                    {
                        model: CdrRaw,
                        as: 'cdr_raw',
                        attributes: ['dateTimeOrigination', 'dateTimeConnect', 'dateTimeDisconnect']
                    }
                ]
            });

            // Format data panggilan untuk menyertakan timeline yang siap dikonsumsi oleh frontend
            const formattedCalls = calls.map(call => {
                const data = call.toJSON();
                const cdr = data.cdr_raw || {};

                // Konversi timestamp epoch detik dari Cisco ke objek Date/ISO String
                const dialTime = convertCiscoTimestamp(cdr.dateTimeOrigination);
                const connectTime = convertCiscoTimestamp(cdr.dateTimeConnect);
                const disconnectTime = convertCiscoTimestamp(cdr.dateTimeDisconnect);

                // Hitung durasi dering (ringing duration) dalam detik sebelum telepon diangkat
                let ringingDuration = 0;
                if (dialTime && connectTime) {
                    ringingDuration = Math.max(0, Math.round((connectTime - dialTime) / 1000));
                } else if (dialTime && disconnectTime) {
                    // Jika panggilan tidak terjawab, dering dihitung sampai panggilan terputus
                    ringingDuration = Math.max(0, Math.round((disconnectTime - dialTime) / 1000));
                }

                // Tambahkan field timeline ke objek response
                return {
                    ...data,
                    timeline: {
                        dial_time: dialTime ? dialTime.toISOString() : null,
                        connect_time: connectTime ? connectTime.toISOString() : null,
                        disconnect_time: disconnectTime ? disconnectTime.toISOString() : null,
                        ringing_duration_seconds: ringingDuration
                    }
                };
            });

            // Kembalikan data sukses ke frontend
            res.json({ success: true, data: formattedCalls });
        } catch (error) {
            // Log error jika ada kegagalan query database
            log.error(`Error in getRecentCalls: ${error.stack || error}`);
            res.status(500).json({ success: false, message: error.message });
        }
    }

    // Dashboard Stats (KPI)
    getDashboardStats = async (req, res) => {
        try {
            const now = new Date();
            // Start of today in WIB (UTC+7)
            let targetDate = new Date(now.getTime());
            targetDate.setUTCHours(0 - 7, 0, 0, 0);

            let totalToday = await CallsProcessed.count({
                where: { normalized_time: { [Op.gte]: targetDate } }
            });

            let isFallback = false;
            // Jika hari ini kosong, ambil data terakhir agar dashboard ada isinya
            if (totalToday === 0) {
                const latestCall = await CallsProcessed.findOne({ order: [['normalized_time', 'DESC']] });
                if (latestCall) {
                    targetDate = new Date(latestCall.normalized_time);
                    targetDate.setHours(0, 0, 0, 0);
                    totalToday = await CallsProcessed.count({
                        where: { normalized_time: { [Op.gte]: targetDate } }
                    });
                    isFallback = true;
                }
            }

            const abnormalToday = await CallsProcessed.count({
                where: {
                    normalized_time: { [Op.gte]: targetDate },
                    [Op.or]: [{ duration: { [Op.lte]: 10 } }, { status: 'Abnormal' }]
                }
            });

            const statsSum = await CallsProcessed.findOne({
                attributes: [[fn('SUM', col('cost')), 'total_cost']],
                where: { normalized_time: { [Op.gte]: targetDate } },
                raw: true
            });

            res.json({
                success: true,
                data: {
                    total_today: totalToday,
                    total_cost: parseFloat(statsSum?.total_cost || 0),
                    success_rate: totalToday > 0 ? Math.round(((totalToday - abnormalToday) / totalToday) * 100) : 0,
                    abnormal_today: abnormalToday,
                    active_date: targetDate,
                    is_live_today: !isFallback // Biar tau ini data hari ini atau data terakhir
                }
            });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    // Alert Abnormal Calls (Detailed List)
    getAbnormalCalls = async (req, res) => {
        try {
            // Dapatkan limit jumlah baris dari parameter query, default 10 baris
            const { limit = 10 } = req.query;

            // Query data calls_processed yang durasinya <= 10 detik atau memiliki status abnormal
            const calls = await CallsProcessed.findAll({
                limit: parseInt(limit),
                order: [['normalized_time', 'DESC']],
                where: {
                    [Op.or]: [
                        { duration: { [Op.lte]: 10 } },
                        { status: 'Abnormal' }
                    ]
                },
                include: [
                    // Gabungkan dengan data Master User berdasarkan Extension
                    {
                        model: MasterUsersExtension,
                        as: 'user',
                        attributes: ['name', 'pin']
                    },
                    // Gabungkan dengan data CdrRaw mentah untuk mendapatkan kode pemutusan panggilan & timeline
                    {
                        model: CdrRaw,
                        as: 'cdr_raw',
                        attributes: [
                            'dateTimeOrigination',
                            'dateTimeConnect',
                            'dateTimeDisconnect',
                            'origCause_value',
                            'destCause_value'
                        ]
                    }
                ]
            });

            // Map data untuk menyematkan deskripsi error & timeline panggilan
            const result = calls.map(call => {
                const data = call.toJSON();
                const cdr = data.cdr_raw || {};

                // Ambil kode pemutusan panggilan (Cause Code) dari pemanggil atau penerima
                const cause = cdr.destCause_value || cdr.origCause_value || 0;

                // Konversi timestamp epoch detik dari Cisco ke objek Date/ISO String
                const dialTime = convertCiscoTimestamp(cdr.dateTimeOrigination);
                const connectTime = convertCiscoTimestamp(cdr.dateTimeConnect);
                const disconnectTime = convertCiscoTimestamp(cdr.dateTimeDisconnect);

                // Hitung durasi dering (ringing duration) dalam detik sebelum panggilan berakhir/terputus
                let ringingDuration = 0;
                if (dialTime && connectTime) {
                    ringingDuration = Math.max(0, Math.round((connectTime - dialTime) / 1000));
                } else if (dialTime && disconnectTime) {
                    ringingDuration = Math.max(0, Math.round((disconnectTime - dialTime) / 1000));
                }


                // Kembalikan objek data yang lengkap dengan detail timeline & deskripsi error
                return {
                    ...data,
                    error_description: getCucmCauseDescription(cause),
                    timeline: {
                        dial_time: dialTime ? dialTime.toISOString() : null,
                        connect_time: connectTime ? connectTime.toISOString() : null,
                        disconnect_time: disconnectTime ? disconnectTime.toISOString() : null,
                        ringing_duration_seconds: ringingDuration
                    }
                };
            });

            // Kirim respon sukses ke frontend
            res.json({ success: true, data: result });
        } catch (error) {
            // Log error secara detail di server backend
            log.error(`Error in getAbnormalCalls: ${error.stack || error}`);
            res.status(500).json({ success: false, message: error.message });
        }
    }

    getLongCalls = async (req, res) => {
        try {
            // Dapatkan limit jumlah baris dari parameter query, default 10 baris
            const { limit = 10 } = req.query;

            // Query data calls_processed yang durasinya lebih dari 5 menit (300 detik)
            const calls = await CallsProcessed.findAll({
                limit: parseInt(limit),
                order: [['normalized_time', 'DESC']],
                where: {
                    duration: {
                        [Op.gt]: 300 // durasi panggil lebih dari 300 detik (5 menit)
                    }
                },
                include: [
                    // Gabungkan dengan data Master User berdasarkan Extension
                    {
                        model: MasterUsersExtension,
                        as: 'user',
                        attributes: ['name', 'pin'], include: [{ model: MasterTeam, as: 'team', attributes: ['name'], include: [{ model: MasterDepartment, as: 'department', attributes: ['name'] }] }]
                    },
                    // Gabungkan dengan data CdrRaw mentah untuk mendapatkan data timeline
                    {
                        model: CdrRaw,
                        as: 'cdr_raw',
                        attributes: [
                            'dateTimeOrigination',
                            'dateTimeConnect',
                            'dateTimeDisconnect',
                            'origCause_value',
                            'destCause_value'
                        ]
                    }
                ]
            });

            // Map data untuk menyematkan deskripsi & timeline panggilan
            const result = calls.map(call => {
                const data = call.toJSON();
                const cdr = data.cdr_raw || {};

                // Konversi timestamp epoch detik dari Cisco ke objek Date/ISO String
                const dialTime = convertCiscoTimestamp(cdr.dateTimeOrigination);
                const connectTime = convertCiscoTimestamp(cdr.dateTimeConnect);
                const disconnectTime = convertCiscoTimestamp(cdr.dateTimeDisconnect);

                // Hitung durasi dering (ringing duration) dalam detik
                let ringingDuration = 0;
                if (dialTime && connectTime) {
                    ringingDuration = Math.max(0, Math.round((connectTime - dialTime) / 1000));
                } else if (dialTime && disconnectTime) {
                    ringingDuration = Math.max(0, Math.round((disconnectTime - dialTime) / 1000));
                }

                // Format durasi dalam menit dan detik agar mudah dibaca di UI
                const minutes = Math.floor(data.duration / 60);
                const seconds = data.duration % 60;
                const durationFormatted = `${minutes}m ${seconds}s`;


                // Kembalikan objek data yang lengkap dengan detail timeline & deskripsi durasi
                return {
                    ...data,
                    duration_formatted: durationFormatted,
                    timeline: {
                        dial_time: dialTime ? dialTime.toISOString() : null,
                        connect_time: connectTime ? connectTime.toISOString() : null,
                        disconnect_time: disconnectTime ? disconnectTime.toISOString() : null,
                        ringing_duration_seconds: ringingDuration
                    }
                };
            });

            // Kirim respon sukses ke frontend
            res.json({ success: true, data: result });
        } catch (error) {
            // Log error secara detail di server backend
            log.error(`Error in getLongCalls: ${error.stack || error}`);
            res.status(500).json({ success: false, message: error.message });
        }
    }

    // Daftar log panggilan (calls_processed) dengan paginasi di server
    getCallLogs = async (req, res) => {
        try {
            const { startMonth, startYear, endMonth, endYear, search, callType } = req.query;
            const page = Math.max(parseInt(req.query.page) || 1, 1);
            const limit = Math.min(Math.max(parseInt(req.query.limit) || 25, 1), 100);
            const sMonth = startMonth || (new Date().getMonth() + 1);
            const sYear = startYear || new Date().getFullYear();
            const eMonth = endMonth || sMonth;
            const eYear = endYear || sYear;
            const startDate = new Date(sYear, sMonth - 1, 1, 0, 0, 0);
            const endDate = new Date(eYear, eMonth, 0, 23, 59, 59);

            const where = { normalized_time: { [Op.between]: [startDate, endDate] } };
            if (callType) where.call_type = callType;
            if (search) {
                const like = { [Op.iLike]: `%${String(search).replace(/[\\%_]/g, '\\$&')}%` };
                where[Op.or] = [
                    { caller_extension: like },
                    { destination_number: like },
                    { '$user.name$': like }
                ];
            }

            const { rows, count } = await CallsProcessed.findAndCountAll({
                where,
                limit,
                offset: (page - 1) * limit,
                order: [['normalized_time', 'DESC'], ['id', 'DESC']],
                include: [{ model: MasterUsersExtension, as: 'user', attributes: ['name', 'pin'], required: false }]
            });

            res.json({ success: true, data: rows, total: count, page, limit });
        } catch (error) {
            log.error(`Error in getCallLogs: ${error.stack || error}`);
            res.status(500).json({ success: false, message: error.message });
        }
    }

    // Satu baris cdr_raw lengkap (semua kolom mentah dari CUCM) untuk satu panggilan
    // Status folder impor CDR: isi tiap folder (50 file terbaru) dan waktu panggilan terakhir yang masuk
    getImportStatus = async (req, res) => {
        try {
            const base = path.join(__dirname, '..', 'uploads', 'cdr');
            const folders = {};
            for (const name of ['incoming', 'success_import', 'failed_import']) {
                const dir = path.join(base, name);
                const entries = (await fs.pathExists(dir)) ? await fs.readdir(dir, { withFileTypes: true }) : [];
                const files = [];
                for (const e of entries.filter(e => e.isFile() && !e.name.startsWith('.'))) {
                    const st = await fs.stat(path.join(dir, e.name));
                    // Importer memberi awalan Date.now() saat menyalin file; mtime file tetap waktu file aslinya
                    const stamp = /^(\d{13})_/.exec(e.name);
                    files.push({ name: e.name, size: st.size, modified: stamp ? new Date(parseInt(stamp[1])) : st.mtime });
                }
                files.sort((a, b) => b.modified - a.modified);
                folders[name] = { count: files.length, files };
            }
            const [last] = await sequelize.query('SELECT MAX(normalized_time) AS last_call, COUNT(*) AS total_calls FROM calls_processed', { type: QueryTypes.SELECT });
            const logs = await db.cdrimportlog.findAll({ order: [['id', 'DESC']], limit: 500, raw: true });
            res.json({ success: true, data: { folders, logs, lastCall: last.last_call, totalCalls: parseInt(last.total_calls) } });
        } catch (error) {
            log.error(`Error in getImportStatus: ${error.stack || error}`);
            res.status(500).json({ success: false, message: error.message });
        }
    }

    getCallLogRaw = async (req, res) => {
        try {
            // SQL langsung: model cdrraw memakai underscored sehingga nama kolom camelCase di tabel tidak terpetakan untuk SELECT penuh
            const [raw] = await sequelize.query(
                'SELECT r.* FROM calls_processed c JOIN cdr_raw r ON r.id = c.call_id WHERE c.id = :id',
                { replacements: { id: parseInt(req.params.id) || 0 }, type: QueryTypes.SELECT }
            );
            if (!raw) return res.status(404).json({ success: false, message: 'Call not found' });
            res.json({ success: true, data: raw });
        } catch (error) {
            log.error(`Error in getCallLogRaw: ${error.stack || error}`);
            res.status(500).json({ success: false, message: error.message });
        }
    }
}

module.exports = new ReportController();
