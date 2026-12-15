const log = require('../logger').child({ label: 'QUOTA' });
const db = require('../models');
const { limitPin, restorePin, limitedPins } = require('../services/facLimit');
const { Op, fn, col } = require('sequelize');

const fail = (res, status, message) => res.status(status).json({ success: false, message });

// Dua daftar, dihitung langsung dari data bulan ini:
// overQuota = pemakaian >= kuota dan belum diblok, blocked = PIN sedang dibatasi (level FAC diturunkan).
exports.getOverview = async (req, res) => {
    try {
        const now = new Date();
        const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
        const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

        const limited = await limitedPins();
        const users = await db.masterusersextension.findAll({
            where: { [Op.or]: [{ monthly_quota: { [Op.gt]: 0 } }, { pin: [...limited] }] },
            attributes: ['id', 'name', 'pin', 'monthly_quota', [db.sequelize.literal(`(
                SELECT d."name" FROM "master_department_pins" AS p
                JOIN "master_departments" AS d ON d."id" = p."department_id"
                WHERE p."pin" = "masterusersextension"."pin"
            )`), 'department_name']],
            order: [['name', 'ASC']]
        });

        const usage = users.length ? await db.callsprocessed.findAll({
            attributes: ['user_id', [fn('SUM', col('cost')), 'total_cost']],
            where: { user_id: users.map(u => u.id), normalized_time: { [Op.between]: [firstDay, lastDay] } },
            group: ['user_id'], raw: true
        }) : [];
        const usageById = Object.fromEntries(usage.map(r => [r.user_id, parseFloat(r.total_cost) || 0]));

        const rows = users.map(u => ({ ...u.toJSON(), is_blocked: limited.has(u.pin), current_usage: usageById[u.id] || 0 }));
        res.json({
            success: true,
            data: {
                overQuota: rows.filter(u => !u.is_blocked && u.current_usage >= parseFloat(u.monthly_quota)).sort((a, b) => b.current_usage - a.current_usage),
                blocked: rows.filter(u => u.is_blocked)
            }
        });
    } catch (error) {
        log.error(`Error in getOverview: ${error.stack || error}`);
        fail(res, 500, error.message);
    }
};

// Block = turunkan level FAC PIN user, unblock = kembalikan level terakhir. Status ada di baris PIN, hanya berubah kalau CUCM berhasil.
const setRestriction = (restrict) => async (req, res) => {
    const action = restrict ? 'block' : 'unblock';
    try {
        const user = await db.masterusersextension.findByPk(req.params.id);
        if (!user) return fail(res, 404, 'User not found');
        if (!user.pin) return fail(res, 400, `${user.name} has no PIN, set it in Master Users first`);

        log.info(`${action} ${user.name} (PIN ${user.pin}) by ${req.user?.username}`);
        await (restrict ? limitPin : restorePin)(user.pin);
        res.json({ success: true });
    } catch (error) {
        log.error(`Error in ${action}: ${error.stack || error}`);
        fail(res, error.status || 500, error.message);
    }
};

exports.block = setRestriction(true);
exports.unblock = setRestriction(false);
