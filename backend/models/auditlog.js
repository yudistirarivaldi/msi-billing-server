'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class AuditLog extends Model {}

  AuditLog.init({
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    area: { type: DataTypes.STRING(30), allowNull: false },
    message: { type: DataTypes.STRING(500), allowNull: false },
    created_by: { type: DataTypes.STRING(100), allowNull: true }
  }, {
    sequelize,
    modelName: 'auditlog',
    tableName: 'audit_logs',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: false
  });

  return AuditLog;
};
