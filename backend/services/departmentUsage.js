'use strict';

const { QueryTypes } = require('sequelize');
const db = require('../models');

const monthRange = (month, year) => ({
  start: new Date(year, month - 1, 1, 0, 0, 0),
  end: new Date(year, month, 0, 23, 59, 59)
});

// Departemen sebuah panggilan: dari PIN bila ada, kalau tidak dari team user. department_id kosong = tidak terpetakan.
// budget=true: panggilan PIN yang sedang di-Exclude dept saat import (c.is_excluded) tidak masuk total_cost (tidak memakan jatah), tapi tetap tercatat di excluded_cost.
// Tanpa budget (laporan/tagihan) total_cost memuat semua panggilan.
const usageByDepartment = (start, end, { budget = false } = {}) => db.sequelize.query(
  `SELECT COALESCE(c.department_id, t.department_id) AS department_id,
          SUM(c.duration) AS total_duration,
          COALESCE(SUM(c.cost) FILTER (WHERE ${budget ? 'NOT c.is_excluded' : 'true'}), 0) AS total_cost,
          COALESCE(SUM(c.cost) FILTER (WHERE c.is_excluded), 0) AS excluded_cost,
          COUNT(c.id) AS total_calls
   FROM calls_processed c
   LEFT JOIN master_users_extensions u ON u.id = c.user_id
   LEFT JOIN master_teams t ON t.id = u.team_id
   WHERE c.normalized_time BETWEEN :start AND :end
   GROUP BY 1`,
  { replacements: { start, end }, type: QueryTypes.SELECT }
);

// Top up jatah dalam rentang waktu: Map department_id -> { total, count }. Top up hanya menambah jatah bulan terjadinya.
// Top up yang sudah expired hanya dihitung bagian yang terpakai (used_amount); sisanya hangus.
const topupsByDepartment = async (start, end) => new Map((await db.sequelize.query(
  `SELECT department_id, SUM(COALESCE(used_amount, amount)) AS total, COUNT(*) AS n FROM master_department_topups
   WHERE created_at BETWEEN :start AND :end GROUP BY 1`,
  { replacements: { start, end }, type: QueryTypes.SELECT }
)).map(r => [r.department_id, { total: parseFloat(r.total), count: parseInt(r.n, 10) }]));

const periodKey = (month, year) => `${year}-${String(month).padStart(2, '0')}`;
const currentPeriod = () => { const now = new Date(); return periodKey(now.getMonth() + 1, now.getFullYear()); };

// Budget dasar per departemen untuk satu bulan (YYYY-MM): perubahan terakhir yang berlaku pada/sebelum bulan itu.
const budgetsFor = async (period) => new Map((await db.sequelize.query(
  `SELECT DISTINCT ON (department_id) department_id, amount FROM master_department_budgets
   WHERE period <= :period ORDER BY department_id, period DESC`,
  { replacements: { period }, type: QueryTypes.SELECT }
)).map(r => [r.department_id, parseFloat(r.amount)]));

// Rekap budget satu bulan per departemen. used = pemakaian yang memotong budget (tanpa PIN Exclude).
// Pemakaian dipecah untuk tagihan: dalam budget, talangan terpakai, lewat batas (panggilan sebelum pembatasan sempat jalan),
// PIN Exclude, dan tanpa budget (departemen tanpa budget bulan itu). Jumlah kelimanya = seluruh pemakaian departemen.
async function monthSummary(month, year) {
  const { start, end } = monthRange(month, year);
  const [budgets, topups, rows] = await Promise.all([
    budgetsFor(periodKey(month, year)), topupsByDepartment(start, end), usageByDepartment(start, end, { budget: true })
  ]);
  const usage = new Map(rows.filter(r => r.department_id).map(r => [r.department_id, r]));
  const ids = new Set([...budgets.keys(), ...topups.keys(), ...usage.keys()]);
  return new Map([...ids].map((id) => {
    const base = budgets.get(id) || 0;
    const topup = topups.get(id)?.total || 0;
    const u = usage.get(id);
    const used = u ? parseFloat(u.total_cost) : 0;
    const hasBudget = base > 0;
    const topupUsed = hasBudget ? Math.min(topup, Math.max(0, used - base)) : 0;
    return [id, {
      base, topup, topup_count: topups.get(id)?.count || 0, used, topup_used: topupUsed, remaining: base + topup - used,
      within_budget: hasBudget ? Math.min(used, base) : 0,
      over_limit: hasBudget ? Math.max(0, used - base - topup) : 0,
      excluded: u ? parseFloat(u.excluded_cost) : 0,
      no_budget: hasBudget ? 0 : used
    }];
  }));
}

// Jatah bulan ini per departemen yang punya budget: [{ department, topup, budget, used, remaining }].
// used tidak memuat PIN yang di-Exclude dept. Dipakai email peringatan dan pembatasan otomatis.
async function budgetStatus(onlyId) {
  const now = new Date();
  const summary = await monthSummary(now.getMonth() + 1, now.getFullYear());
  const ids = [...summary].filter(([id, s]) => s.base > 0 && (!onlyId || id === onlyId)).map(([id]) => id);
  if (ids.length === 0) return [];
  const departments = await db.masterdepartment.findAll({ where: { id: ids } });
  return departments.map((department) => {
    const s = summary.get(department.id);
    return { department, topup: s.topup, budget: s.base + s.topup, used: s.used, remaining: s.remaining };
  });
}

// Biaya bulan berjalan per PIN untuk kuota user bulanan. Panggilan saat PIN di-Exclude user tidak dihitung (Exclude dept tetap dihitung).
const monthCostByPin = async () => {
  const now = new Date();
  const { start, end } = monthRange(now.getMonth() + 1, now.getFullYear());
  return new Map((await db.sequelize.query(
    `SELECT pin, SUM(cost) AS cost FROM calls_processed
     WHERE pin IS NOT NULL AND pin <> '' AND NOT is_user_excluded AND normalized_time BETWEEN :start AND :end GROUP BY pin`,
    { replacements: { start, end }, type: QueryTypes.SELECT }
  )).map(r => [r.pin, parseFloat(r.cost)]));
};

module.exports = { monthRange, periodKey, currentPeriod, usageByDepartment, topupsByDepartment, budgetsFor, monthSummary, budgetStatus, monthCostByPin };
