const fs = require('fs-extra');
const path = require('path');
const log = require('../logger').child({ label: 'REPORT' });
const { usageByDepartment } = require('../services/departmentUsage');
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

class ReportController {
    // Invoice per User
    getInvoicePerUser = async (req, res) => {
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
                    'user_id',
                    'caller_extension',
                    [fn('SUM', col('duration')), 'total_duration'],
                    [fn('SUM', col('cost')), 'total_cost'],
                    [fn('COUNT', col('callsprocessed.id')), 'total_calls']
                ],
                include: [{
                    model: MasterUsersExtension,
                    as: 'user',
                    attributes: ['name', 'extension'], include: [{ model: MasterTeam, as: 'team', attributes: ['name'], include: [{ model: MasterDepartment, as: 'department', attributes: ['name'] }] }]
                }],
                where: {
                    normalized_time: { [Op.between]: [startDate, endDate] }
                },
                group: ['user_id', 'caller_extension', 'user.id', 'user->team.id', 'user->team->department.id'],
                order: [[fn('SUM', col('cost')), 'DESC']]
            });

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
            const report = rows
                .map(r => ({ ...r, department: names.get(r.department_id) || null }))
                .sort((a, b) => parseFloat(b.total_cost) - parseFloat(a.total_cost));

            res.json({ success: true, period: { startDate, endDate }, data: report });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    // Invoice per Cost Center
    getInvoicePerCostCenter = async (req, res) => {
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
                    [col('user->team.id'), 'team_id'],
                    [col('user->team.team_code'), 'cost_center_code'],
                    [col('user->team.name'), 'cost_center'],
                    [fn('SUM', col('duration')), 'total_duration'],
                    [fn('SUM', col('cost')), 'total_cost'],
                    [fn('COUNT', col('callsprocessed.id')), 'total_calls']
                ],
                include: [{
                    model: MasterUsersExtension,
                    as: 'user',
                    attributes: [],
                    include: [{ model: MasterTeam, as: 'team', attributes: [] }]
                }],
                where: {
                    normalized_time: { [Op.between]: [startDate, endDate] }
                },
                group: [col('user->team.id'), col('user->team.team_code'), col('user->team.name')],
                order: [[fn('SUM', col('cost')), 'DESC']]
            });

            res.json({ success: true, period: { startDate, endDate }, data: report });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    // Detail satu invoice (untuk dicetak). type: user | dept | cost-center.
    // id: uuid user/departemen/team, 'ext:<nomor>' untuk ekstensi yang belum terdaftar, 'unassigned' untuk dept/cost-center tanpa team.
    getInvoiceDetail = async (req, res) => {
        try {
            const { type, id, startMonth, startYear, endMonth, endYear } = req.query;
            if (!['user', 'dept', 'cost-center'].includes(type) || !id) {
                return res.status(400).json({ success: false, message: 'type and id are required' });
            }
            const sMonth = startMonth || (new Date().getMonth() + 1);
            const sYear = startYear || new Date().getFullYear();
            const eMonth = endMonth || sMonth;
            const eYear = endYear || sYear;
            const startDate = new Date(sYear, sMonth - 1, 1, 0, 0, 0);
            const endDate = new Date(eYear, eMonth, 0, 23, 59, 59);

            // Satu join user -> team cukup untuk semua filter ($user.team_id$, $user.team.department_id$)
            const joinUser = {
                model: MasterUsersExtension,
                as: 'user',
                attributes: [],
                required: false,
                include: [{ model: MasterTeam, as: 'team', attributes: [], required: false }]
            };

            let filter, entity;
            if (type === 'user') {
                if (id.startsWith('ext:')) {
                    const ext = id.slice(4);
                    filter = { user_id: null, caller_extension: ext };
                    entity = { name: `Ext ${ext} (unregistered)`, extension: ext };
                } else {
                    const u = await MasterUsersExtension.findByPk(id, { include: [{ model: MasterTeam, as: 'team', include: [{ model: MasterDepartment, as: 'department' }] }] });
                    if (!u) return res.status(404).json({ success: false, message: 'User not found' });
                    filter = { user_id: id };
                    entity = { name: u.name, code: u.extension, extension: u.extension, team: u.team?.name || null, department: u.team?.department?.name || null };
                }
            } else if (id === 'unassigned') {
                filter = { [Op.or]: [{ user_id: null }, { '$user.team_id$': null }] };
                if (type === 'dept') filter = { department_id: null, ...filter };
                entity = { name: type === 'dept' ? 'No Department' : 'No Cost Center' };
            } else if (type === 'dept') {
                const d = await MasterDepartment.findByPk(id);
                if (!d) return res.status(404).json({ success: false, message: 'Department not found' });
                filter = { [Op.or]: [{ department_id: id }, { department_id: null, '$user.team.department_id$': id }] };
                entity = { name: d.name, code: d.department_code };
            } else {
                const t = await MasterTeam.findByPk(id, { include: [{ model: MasterDepartment, as: 'department' }] });
                if (!t) return res.status(404).json({ success: false, message: 'Cost center not found' });
                filter = { '$user.team_id$': id };
                entity = { name: t.name, code: t.team_code, department: t.department?.name || null };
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
                members = await CallsProcessed.findAll({
                    attributes: ['user_id', 'caller_extension', [col('user.name'), 'name'], ...sums],
                    include: [joinUser],
                    where, group: ['user_id', 'caller_extension', 'user.id'], order: [[fn('SUM', col('cost')), 'DESC']], raw: true
                });
            }

            const totals = byType.reduce((t, r) => ({
                calls: t.calls + parseInt(r.total_calls),
                duration: t.duration + parseInt(r.total_duration || 0),
                cost: t.cost + parseFloat(r.total_cost || 0)
            }), { calls: 0, duration: 0, cost: 0 });

            res.json({ success: true, data: { type, entity, period: { startDate, endDate }, byType, lines, members, totals } });
        } catch (error) {
            log.error(`Error in getInvoiceDetail: ${error.stack || error}`);
            res.status(500).json({ success: false, message: error.message });
        }
    }

    // Top 10 Callers (By Duration)
    getTopCallers = async (req, res) => {
        try {
            const { startMonth, startYear, endMonth, endYear, month, year, limit = 10 } = req.query;
            const sMonth = startMonth || month || (new Date().getMonth() + 1);
            const sYear = startYear || year || new Date().getFullYear();
            const eMonth = endMonth || month || sMonth;
            const eYear = endYear || year || sYear;

            const startDate = new Date(sYear, sMonth - 1, 1, 0, 0, 0);
            const endDate = new Date(eYear, eMonth, 0, 23, 59, 59);

            const report = await CallsProcessed.findAll({
                attributes: [
                    'user_id',
                    [fn('SUM', col('duration')), 'total_duration'],
                    [fn('SUM', col('cost')), 'total_cost'],
                    [fn('COUNT', col('callsprocessed.id')), 'total_calls']
                ],
                include: [{
                    model: MasterUsersExtension,
                    as: 'user',
                    attributes: ['name', 'extension'], include: [{ model: MasterTeam, as: 'team', attributes: ['name'], include: [{ model: MasterDepartment, as: 'department', attributes: ['name'] }] }]
                }],
                where: {
                    normalized_time: { [Op.between]: [startDate, endDate] },
                    user_id: { [Op.ne]: null }
                },
                group: ['user_id', 'user.id', 'user->team.id', 'user->team->department.id'],
                order: [[fn('SUM', col('cost')), 'DESC']],
                limit: parseInt(limit)
            });

            res.json({ success: true, period: { startDate, endDate }, data: report });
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

            // Menarik semua data master user extension untuk mencocokkan nama nomor tujuan (destination_number)
            const allUsers = await MasterUsersExtension.findAll({
                attributes: ['extension', 'name']
            });
            const extToNameMap = {};
            allUsers.forEach(u => {
                extToNameMap[u.extension] = u.name;
            });

            // Melakukan query untuk mengambil semua riwayat panggilan yang dilakukan oleh user tersebut dalam rentang tanggal
            const calls = await CallsProcessed.findAll({
                where: {
                    user_id: userId,
                    normalized_time: { [Op.between]: [startDate, endDate] }
                },
                // Diurutkan berdasarkan waktu panggil terbaru agar memudahkan visualisasi kronologis
                order: [['normalized_time', 'DESC']],
                include: [
                    // Menyatukan model MasterUsersExtension untuk info profil user
                    {
                        model: MasterUsersExtension,
                        as: 'user',
                        attributes: ['name', 'extension'], include: [{ model: MasterTeam, as: 'team', attributes: ['name'], include: [{ model: MasterDepartment, as: 'department', attributes: ['name'] }] }]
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

                // Mendapatkan nama dari extension tujuan panggilan jika ada di database
                const destName = extToNameMap[data.destination_number] || null;

                // Menyusun kembali payload response yang akan dikirim ke client
                return {
                    ...data,
                    destination_name: destName,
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
                        attributes: ['name', 'extension']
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
                        attributes: ['name', 'extension']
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

            // Menarik semua data master user extension untuk mencocokkan nama nomor tujuan (destination_number)
            const allUsers = await MasterUsersExtension.findAll({
                attributes: ['extension', 'name']
            });
            const extToNameMap = {};
            allUsers.forEach(u => {
                extToNameMap[u.extension] = u.name;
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

                // Mendapatkan nama dari extension tujuan panggilan jika ada di database
                const destName = extToNameMap[data.destination_number] || null;

                // Kembalikan objek data yang lengkap dengan detail timeline & deskripsi error
                return {
                    ...data,
                    destination_name: destName,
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
                        attributes: ['name', 'extension'], include: [{ model: MasterTeam, as: 'team', attributes: ['name'], include: [{ model: MasterDepartment, as: 'department', attributes: ['name'] }] }]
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

            // Menarik semua data master user extension untuk mencocokkan nama nomor tujuan (destination_number)
            const allUsers = await MasterUsersExtension.findAll({
                attributes: ['extension', 'name']
            });
            const extToNameMap = {};
            allUsers.forEach(u => {
                extToNameMap[u.extension] = u.name;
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

                // Mendapatkan nama dari extension tujuan panggilan jika ada di database
                const destName = extToNameMap[data.destination_number] || null;

                // Kembalikan objek data yang lengkap dengan detail timeline & deskripsi durasi
                return {
                    ...data,
                    destination_name: destName,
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
            const { startMonth, startYear, endMonth, endYear, search, callType, status } = req.query;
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
            if (status) where.status = status;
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
                include: [{ model: MasterUsersExtension, as: 'user', attributes: ['name', 'extension'], required: false }]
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
                    // Importer memberi awalan Date.now() saat memindahkan file; mtime file tetap waktu file aslinya
                    const stamp = /^(\d{13})_/.exec(e.name);
                    files.push({ name: e.name, size: st.size, modified: stamp ? new Date(parseInt(stamp[1])) : st.mtime });
                }
                files.sort((a, b) => b.modified - a.modified);
                folders[name] = { count: files.length, files: files.slice(0, 50) };
            }
            const [last] = await sequelize.query('SELECT MAX(normalized_time) AS last_call, COUNT(*) AS total_calls FROM calls_processed', { type: QueryTypes.SELECT });
            const logs = await db.cdrimportlog.findAll({ order: [['id', 'DESC']], limit: 50, raw: true });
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
