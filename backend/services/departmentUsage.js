'use strict';

const { QueryTypes } = require('sequelize');
const db = require('../models');

const monthRange = (month, year) => ({
  start: new Date(year, month - 1, 1, 0, 0, 0),
  end: new Date(year, month, 0, 23, 59, 59)
});

// Departemen sebuah panggilan: dari PIN bila ada, kalau tidak dari team pemakai extension. department_id kosong = tidak terpetakan.
const usageByDepartment = (start, end) => db.sequelize.query(
  `SELECT COALESCE(c.department_id, t.department_id) AS department_id,
          SUM(c.duration) AS total_duration,
          SUM(c.cost) AS total_cost,
          COUNT(c.id) AS total_calls
   FROM calls_processed c
   LEFT JOIN master_users_extensions u ON u.id = c.user_id
   LEFT JOIN master_teams t ON t.id = u.team_id
   WHERE c.normalized_time BETWEEN :start AND :end
   GROUP BY 1`,
  { replacements: { start, end }, type: QueryTypes.SELECT }
);

module.exports = { monthRange, usageByDepartment };
