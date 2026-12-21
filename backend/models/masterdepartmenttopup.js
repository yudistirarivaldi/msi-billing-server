'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class MasterDepartmentTopup extends Model {
    static associate(models) {
      MasterDepartmentTopup.belongsTo(models.masterdepartment, { foreignKey: 'department_id', as: 'department' });
    }
  }

  MasterDepartmentTopup.init({
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    department_id: { type: DataTypes.UUID, allowNull: false },
    amount: { type: DataTypes.DECIMAL(15, 2), allowNull: false },
    note: { type: DataTypes.STRING(255), allowNull: true },
    created_by: { type: DataTypes.STRING(100), allowNull: true },
    // Kosong = sampai akhir bulan. used_amount diisi saat expired (sisa hangus).
    expires_at: { type: DataTypes.DATE, allowNull: true },
    used_amount: { type: DataTypes.DECIMAL(15, 2), allowNull: true }
  }, {
    sequelize,
    modelName: 'masterdepartmenttopup',
    tableName: 'master_department_topups',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  return MasterDepartmentTopup;
};
