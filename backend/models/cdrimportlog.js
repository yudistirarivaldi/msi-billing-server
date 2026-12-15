'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class CdrImportLog extends Model {}

  CdrImportLog.init({
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    file_name: { type: DataTypes.STRING(255), allowNull: false },
    status: { type: DataTypes.STRING(10), allowNull: false },
    total_rows: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    imported_rows: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    skipped_rows: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    error_rows: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    error_message: { type: DataTypes.TEXT, allowNull: true }
  }, {
    sequelize,
    modelName: 'cdrimportlog',
    tableName: 'cdr_import_logs',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: false
  });

  return CdrImportLog;
};
