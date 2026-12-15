'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class MasterDepartment extends Model {
    static associate(models) {
      MasterDepartment.hasMany(models.masterteam, {
        foreignKey: 'department_id',
        as: 'teams'
      });
      MasterDepartment.hasMany(models.masterdepartmentcalltype, {
        foreignKey: 'department_id',
        as: 'access'
      });
      MasterDepartment.hasMany(models.masterdepartmentpin, {
        foreignKey: 'department_id',
        as: 'pins'
      });
    }
  }
  
  MasterDepartment.init({
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false
    },
    department_code: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    pic_name: { type: DataTypes.STRING(255), allowNull: true },
    pic_email: { type: DataTypes.STRING(255), allowNull: true },
    monthly_budget: { type: DataTypes.DECIMAL(15, 2), allowNull: false, defaultValue: 0 },
    alert_threshold: { type: DataTypes.DECIMAL(15, 2), allowNull: false, defaultValue: 0 },
    alert_sent_period: { type: DataTypes.STRING(7), allowNull: true }
  }, {
    sequelize,
    modelName: 'masterdepartment',
    tableName: 'master_departments',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });
  
  return MasterDepartment;
};
