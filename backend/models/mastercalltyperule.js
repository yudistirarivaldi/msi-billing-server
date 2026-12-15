'use strict';
const { Model } = require('sequelize');

// partition_contains / number_prefix / max_digits butuh value; fallback tidak.
const MATCH_TYPES = ['partition_contains', 'number_prefix', 'max_digits', 'fallback'];

module.exports = (sequelize, DataTypes) => {
  class MasterCallTypeRule extends Model {
    static associate(models) {
      models.mastercalltype.hasMany(MasterCallTypeRule, { as: 'rules', foreignKey: 'call_type_id', onDelete: 'CASCADE' });
      MasterCallTypeRule.belongsTo(models.mastercalltype, { as: 'callType', foreignKey: 'call_type_id' });
    }
  }

  MasterCallTypeRule.init({
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      allowNull: false
    },
    call_type_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    match_type: {
      type: DataTypes.STRING(30),
      allowNull: false,
      validate: { isIn: [MATCH_TYPES] }
    },
    value: {
      type: DataTypes.STRING(100),
      allowNull: true
    },
    priority: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 100
    }
  }, {
    sequelize,
    modelName: 'mastercalltyperule',
    tableName: 'master_call_type_rules',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  });

  MasterCallTypeRule.MATCH_TYPES = MATCH_TYPES;
  return MasterCallTypeRule;
};
