'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class MasterDepartmentPin extends Model {
    static associate(models) {
      MasterDepartmentPin.belongsTo(models.masterdepartment, { foreignKey: 'department_id', as: 'department' });
    }
  }

  MasterDepartmentPin.init({
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    pin: { type: DataTypes.STRING(32), allowNull: false, unique: true },
    department_id: { type: DataTypes.UUID, allowNull: false },
    description: { type: DataTypes.STRING(100), allowNull: true },
    authorization_level: { type: DataTypes.INTEGER, allowNull: true },
    // Exclude dept: tidak dibatasi dan tidak memotong budget departemen. Exclude user: kuota user tidak berlaku.
    is_excluded: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    is_user_excluded: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    is_limited: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    original_level: { type: DataTypes.INTEGER, allowNull: true },
    limited_level: { type: DataTypes.INTEGER, allowNull: true },
    user_quota: { type: DataTypes.DECIMAL(15, 2), allowNull: true },
    limit_reason: { type: DataTypes.STRING(12), allowNull: true }
  }, {
    sequelize,
    modelName: 'masterdepartmentpin',
    tableName: 'master_department_pins',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  return MasterDepartmentPin;
};
