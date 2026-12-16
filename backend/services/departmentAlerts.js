'use strict';

const db = require('../models');
const log = require('../logger').child({ label: 'ALERT' });
const { sendMail } = require('./mailer');
const { budgetStatus } = require('./departmentUsage');

const rupiah = (n) => `Rp ${Math.round(n).toLocaleString('id-ID')}`;

// Kirim email ke PIC saat sisa jatah bulan ini <= alert_threshold. Satu email per bulan per departemen;
// alert_sent_period berganti bulan sendiri, atau dikosongkan di sini bila sisa naik lagi (jatah ditambah).
// Mengembalikan id departemen yang jatahnya sudah habis (sisa <= 0), untuk dibatasi otomatis oleh pemanggil.
async function checkDepartments(onlyId) {
  const now = new Date();
  const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const statuses = await budgetStatus(onlyId);
  const exhausted = [];

  for (const { department: d, topup, budget, used, remaining } of statuses) {
    if (remaining <= 0) exhausted.push(d.id);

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
        `Sisa jatah telepon departemen ${d.name} bulan ${period} sudah mencapai batas peringatan.`,
        `Jatah bulanan : ${rupiah(budget)}${topup ? ` (termasuk top up ${rupiah(topup)})` : ''}`,
        `Terpakai      : ${rupiah(used)}`,
        `Sisa          : ${rupiah(remaining)}`,
        `Batas peringatan: ${rupiah(parseFloat(d.alert_threshold))}`,
        '',
        'Email ini dikirim otomatis sekali per bulan.'
      ].join('\n')
    });
    if (sent) {
      await d.update({ alert_sent_period: period });
      log.info(`Threshold email sent for department ${d.name} to ${d.pic_email}`);
    }
  }
  return exhausted;
}

module.exports = { checkDepartments };
