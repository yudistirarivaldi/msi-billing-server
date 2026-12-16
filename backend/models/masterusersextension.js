'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class MasterUsersExtension extends Model {}

  MasterUsersExtension.init({
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false
    },
    // PIN = kode FAC (authorizationCodeValue), pengenal utama. Nama boleh kosong.
    pin: {
      type: DataTypes.STRING(32),
      allowNull: true,
      unique: true
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: true
    },
    team_id: {
      type: DataTypes.UUID,
      allowNull: true
    },
    monthly_quota: {
      type: DataTypes.DECIMAL(15, 2),
      allowNull: false,
      defaultValue: 0
    },
    is_restricted: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    device_name: {
      type: DataTypes.STRING(255),
      allowNull: true
    },
    // Dari CUCM lewat Sync from CUCM; lihat migration 20261217100000
    fac_uuid: { type: DataTypes.STRING(64), allowNull: true },
    fac_name: { type: DataTypes.STRING(255), allowNull: true },
    authorization_level: { type: DataTypes.INTEGER, allowNull: true },
    in_cucm: { type: DataTypes.BOOLEAN, allowNull: true }
  }, {
    sequelize,
    modelName: 'masterusersextension',
    tableName: 'master_users_extensions',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        fields: ['device_name']
      },
      {
        fields: ['team_id']
      }
    ]
  });

  MasterUsersExtension.associate = function(models) {
    MasterUsersExtension.hasMany(models.callsprocessed, {
      foreignKey: 'user_id',
      as: 'calls'
    });
    MasterUsersExtension.belongsTo(models.masterteam, {
      foreignKey: 'team_id',
      as: 'team'
    });
  };
  return MasterUsersExtension;
};
