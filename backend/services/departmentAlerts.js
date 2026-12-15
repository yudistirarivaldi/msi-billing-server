'use strict';

const { Op } = require('sequelize');
const db = require('../models');
const log = require('../logger').child({ label: 'ALERT' });
const { sendMail } = require('./mailer');
const { monthRange, usageByDepartment } = require('./departmentUsage');

const rupiah = (n) => `Rp ${Math.round(n).toLocaleString('id-ID')}`;

// Kirim email ke PIC saat sisa jatah bulan ini <= alert_threshold. Satu email per bulan per departemen;
// alert_sent_period berganti bulan sendiri, atau dikosongkan di sini bila sisa naik lagi (jatah ditambah).
async function checkDepartments(onlyId) {
  const now = new Date();
  const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const where = { monthly_budget: { [Op.gt]: 0 } };
  if (onlyId) where.id = onlyId;
  const departments = await db.masterdepartment.findAll({ where });
  if (departments.length === 0) return;

  const { start, end } = monthRange(now.getMonth() + 1, now.getFullYear());
  const usage = new Map((await usageByDepartment(start, end)).map(r => [r.department_id, parseFloat(r.total_cost)]));

  for (const d of departments) {
    const budget = parseFloat(d.monthly_budget);
    const used = usage.get(d.id) || 0;
    const remaining = budget - used;

    if (remaining > parseFloat(d.alert_threshold)) {
      if (d.alert_sent_period === period) await d.update({ alert_sent_period: null });
      continue;
    }
    if (d.alert_sent_period === period || !d.pic_email) continue;

    const sent = await sendMail({
      to: d.pic_email,
      subject: `[Billing] Sisa jatah telepon ${d.name} tinggal ${rupiah(remaining)}`,
      text: [
        `Halo ${d.pic_name || 'PIC'},`,
        '',
        `Sisa jatah telepon departemen ${d.name} (${d.department_code}) bulan ${period} sudah mencapai batas peringatan.`,
        `Jatah bulanan : ${rupiah(budget)}`,
        `Terpakai      : ${rupiah(used)}`,
        `Sisa          : ${rupiah(remaining)}`,
        `Batas peringatan: ${rupiah(parseFloat(d.alert_threshold))}`,
        '',
        'Email ini dikirim otomatis sekali per bulan.'
      ].join('\n')
    });
    if (sent) {
      await d.update({ alert_sent_period: period });
      log.info(`Threshold email sent for department ${d.department_code} to ${d.pic_email}`);
    }
  }
}

module.exports = { checkDepartments };
