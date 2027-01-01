const sequelize = require('../config/database');
const User = require('./User');
const Category = require('./Category');
const Event = require('./Event');
const EventPhoto = require('./EventPhoto');

Category.belongsTo(Category, { as: 'parent', foreignKey: 'parentId' });
Category.hasMany(Category, { as: 'children', foreignKey: 'parentId' });

Event.belongsTo(Category, { as: 'category', foreignKey: 'categoryId' });
Category.hasMany(Event, { as: 'events', foreignKey: 'categoryId' });

Event.belongsTo(User, { as: 'creator', foreignKey: 'createdBy' });
User.hasMany(Event, { as: 'events', foreignKey: 'createdBy' });

Event.hasMany(EventPhoto, { as: 'photos', foreignKey: 'eventId' });
EventPhoto.belongsTo(Event, { as: 'event', foreignKey: 'eventId' });

module.exports = { sequelize, User, Category, Event, EventPhoto };
