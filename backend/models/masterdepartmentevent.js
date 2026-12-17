'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class MasterDepartmentEvent extends Model {
    static associate(models) {
      MasterDepartmentEvent.belongsTo(models.masterdepartment, { foreignKey: 'department_id', as: 'department' });
    }
  }

  MasterDepartmentEvent.init({
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    department_id: { type: DataTypes.UUID, allowNull: false },
    type: { type: DataTypes.STRING(30), allowNull: false },
    message: { type: DataTypes.STRING(500), allowNull: false },
    created_by: { type: DataTypes.STRING(100), allowNull: true },
    pin: { type: DataTypes.STRING(32), allowNull: true }
  }, {
    sequelize,
    modelName: 'masterdepartmentevent',
    tableName: 'master_department_events',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: false
  });

  return MasterDepartmentEvent;
};
