const log = require('../logger').child({ label: 'QUOTA' });
const db = require('../models');
const cucmService = require('../services/cucmService');
const { Op, fn, col } = require('sequelize');

const fail = (res, status, message) => res.status(status).json({ success: false, message });

// Dua daftar, dihitung langsung dari data bulan ini:
// overQuota = pemakaian >= kuota dan belum diblok, blocked = telepon sedang dibatasi.
exports.getOverview = async (req, res) => {
    try {
        const now = new Date();
        const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
        const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

        const users = await db.masterusersextension.findAll({
            where: { [Op.or]: [{ monthly_quota: { [Op.gt]: 0 } }, { is_restricted: true }] },
            attributes: ['id', 'name', 'extension', 'device_name', 'monthly_quota', 'is_restricted'],
            include: [{ model: db.masterteam, as: 'team', attributes: ['name'], include: [{ model: db.masterdepartment, as: 'department', attributes: ['name'] }] }],
            order: [['name', 'ASC']]
        });

        const usage = users.length ? await db.callsprocessed.findAll({
            attributes: ['user_id', [fn('SUM', col('cost')), 'total_cost']],
            where: { user_id: users.map(u => u.id), normalized_time: { [Op.between]: [firstDay, lastDay] } },
            group: ['user_id'], raw: true
        }) : [];
        const usageById = Object.fromEntries(usage.map(r => [r.user_id, parseFloat(r.total_cost) || 0]));

        const rows = users.map(u => ({ ...u.toJSON(), current_usage: usageById[u.id] || 0 }));
        res.json({
            success: true,
            data: {
                overQuota: rows.filter(u => !u.is_restricted && u.current_usage >= parseFloat(u.monthly_quota)).sort((a, b) => b.current_usage - a.current_usage),
                blocked: rows.filter(u => u.is_restricted)
            }
        });
    } catch (error) {
        log.error(`Error in getOverview: ${error.stack || error}`);
        fail(res, 500, error.message);
    }
};

// Satu-satunya tempat CUCM disentuh. is_restricted hanya berubah kalau CUCM berhasil.
const setRestriction = (restrict) => async (req, res) => {
    const action = restrict ? 'block' : 'unblock';
    try {
        const user = await db.masterusersextension.findByPk(req.params.id);
        if (!user) return fail(res, 404, 'User not found');
        if (user.is_restricted === restrict) return fail(res, 409, `${user.name} is already ${restrict ? 'blocked' : 'unblocked'}`);
        if (!user.device_name) return fail(res, 400, `${user.name} has no device name, set it in Master Users first`);
        if (!cucmService.isConfigured()) return fail(res, 503, 'CUCM is not configured on this server');

        log.info(`${action} ${user.name} (${user.device_name}) by ${req.user?.username}`);
        const ok = restrict ? await cucmService.restrictDevice(user.device_name) : await cucmService.unrestrictDevice(user.device_name);
        if (!ok) return fail(res, 502, `CUCM did not accept the change for ${user.device_name}. Check the server log.`);

        await user.update({ is_restricted: restrict });
        res.json({ success: true });
    } catch (error) {
        log.error(`Error in ${action}: ${error.stack || error}`);
        fail(res, 500, error.message);
    }
};

exports.block = setRestriction(true);
exports.unblock = setRestriction(false);
