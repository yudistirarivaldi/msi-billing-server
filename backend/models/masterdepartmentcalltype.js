'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class MasterDepartmentCallType extends Model {
    static associate(models) {
      MasterDepartmentCallType.belongsTo(models.masterdepartment, { foreignKey: 'department_id', as: 'department' });
      MasterDepartmentCallType.belongsTo(models.mastercalltype, { foreignKey: 'call_type_id', as: 'callType' });
    }
  }

  MasterDepartmentCallType.init({
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    department_id: { type: DataTypes.UUID, allowNull: false },
    call_type_id: { type: DataTypes.INTEGER, allowNull: false },
    rate_per_second: { type: DataTypes.DECIMAL(10, 4), allowNull: true }
  }, {
    sequelize,
    modelName: 'masterdepartmentcalltype',
    tableName: 'master_department_call_types',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  return MasterDepartmentCallType;
};
