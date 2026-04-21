const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const SocialGroup = sequelize.define(
  "social_group",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    userId: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    id_tool: {
      type: DataTypes.INTEGER,
    },
    name: {
      type: DataTypes.STRING,
    },
    gmail: {
      type: DataTypes.STRING,
    },
    pass_mail: {
      type: DataTypes.STRING,
    },
    twoFA: {
      type: DataTypes.STRING,
    },
    recovery_mail: {
      type: DataTypes.STRING,
    },
    status: {
      type: DataTypes.STRING,
    },
    deletedAt: {
      type: DataTypes.DATE,
    },
    domains: {
      type: DataTypes.TEXT,
    },
  },
  {
    tableName: "social_group",
    timestamps: true,
    paranoid: true,
  }
);

module.exports = SocialGroup;
