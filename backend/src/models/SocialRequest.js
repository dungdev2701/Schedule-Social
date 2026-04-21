const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const SocialRequest = sequelize.define(
  "social_request",
  {
    id: {
      type: DataTypes.STRING,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.STRING,
    },
    socialGroupId: {
      type: DataTypes.STRING,
    },
    id_tool: {
      type: DataTypes.STRING,
    },
    data: {
      type: DataTypes.TEXT,
    },
    name: {
      type: DataTypes.STRING,
    },
    auction_price: {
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
    tableName: "social_request",
    timestamps: true,
    paranoid: true,
  }
);

module.exports = SocialRequest;
