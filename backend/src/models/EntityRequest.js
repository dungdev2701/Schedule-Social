const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const EntityRequest = sequelize.define(
  "entity_request",
  {
    id: {
      type: DataTypes.STRING,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.STRING,
    },
    entity_email: {
      type: DataTypes.STRING,
    },
    app_password: {
      type: DataTypes.STRING,
    },
    id_tool: {
      type: DataTypes.STRING,
    },
    auction_price: {
      type: DataTypes.STRING,
    },
    entity_limit: {
      type: DataTypes.INTEGER,
    },
    username: {
      type: DataTypes.STRING,
    },
    website: {
      type: DataTypes.STRING,
    },
    fixed_sites: {
      type: DataTypes.TEXT,
    },
    account_type: {
      type: DataTypes.STRING,
    },
    spin_content: {
      type: DataTypes.TEXT,
    },
    entity_connect: {
      type: DataTypes.STRING,
    },
    social_connect: {
      type: DataTypes.STRING,
    },
    first_name: {
      type: DataTypes.STRING,
    },
    last_name: {
      type: DataTypes.STRING,
    },
    about: {
      type: DataTypes.TEXT,
    },
    address: {
      type: DataTypes.STRING,
    },
    phone: {
      type: DataTypes.STRING,
    },
    location: {
      type: DataTypes.STRING,
    },
    status: {
      type: DataTypes.STRING,
    },
    deletedAt: {
      type: DataTypes.DATE,
    },
    checkedAt: {
      type: DataTypes.DATE,
    },
    is_delete: {
      type: DataTypes.INTEGER,
    },
    run_count: {
      type: DataTypes.INTEGER,
    },
    domains: {
      type: DataTypes.TEXT,
    },
    data: {
      type: DataTypes.TEXT,
    },
  },
  {
    tableName: "entity_request",
    timestamps: true,
    paranoid: true,
  }
);

module.exports = EntityRequest;
