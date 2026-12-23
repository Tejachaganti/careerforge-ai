"use strict";

const AutonomousAction = require("../models/AutonomousAction");

class AutonomousActionRepository {
  constructor({ model = AutonomousAction } = {}) { this.model = model; }
  create(data) { return this.model.create(data); }
  findById(actionId, userId) { return this.model.findOne({ actionId, userId }); }
  listByUser(userId, { limit = 50 } = {}) { return this.model.find({ userId }).sort({ createdAt: -1 }).limit(Math.min(Math.max(Number(limit) || 50, 1), 100)); }
  update(actionId, userId, data) { return this.model.findOneAndUpdate({ actionId, userId }, { $set: data }, { new: true, runValidators: true }); }
  updateStatus(actionId, userId, status, extra = {}) { return this.update(actionId, userId, { status, ...extra }); }
}

module.exports = { AutonomousActionRepository, autonomousActionRepository: new AutonomousActionRepository() };
