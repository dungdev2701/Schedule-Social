const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const EntityLink = sequelize.define(
  "entity_link",
  {
    id: {
      type: DataTypes.STRING,
      primaryKey: true,
    },
    entityRequestId: {
      type: DataTypes.STRING,
    },
    id_tool: {
      type: DataTypes.STRING,
    },
    email: {
      type: DataTypes.STRING,
    },
    username: {
      type: DataTypes.STRING,
    },
    password: {
      type: DataTypes.STRING,
    },
    about: {
      type: DataTypes.TEXT,
    },
    site: {
      type: DataTypes.STRING,
    },
    link_profile: {
      type: DataTypes.TEXT,
    },
    link_post: {
      type: DataTypes.TEXT,
    },
    status: {
      type: DataTypes.STRING,
    },
    note: {
      type: DataTypes.TEXT,
    },
    deletedAt: {
      type: DataTypes.DATE,
    },
    index: {
      type: DataTypes.INTEGER,
    },
    type: {
      type: DataTypes.STRING,
    },
  },
  {
    tableName: "entity_link",
    timestamps: true,
    paranoid: true,
  }
);

module.exports = EntityLink;
