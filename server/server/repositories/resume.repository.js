"use strict";

const Resume = require("../models/Resume");

class ResumeRepository {
  async create(data) { return Resume.create(data); }
  async findById(id, userId, { includeText = false } = {}) { return Resume.findOne({ _id: id, userId }).select(includeText ? "+text" : ""); }
  async findByDocumentId(documentId, userId, { includeText = false } = {}) { return Resume.findOne({ documentId, userId }).sort({ version: -1 }).select(includeText ? "+text" : ""); }
  async findByHash(hash, userId) { return Resume.findOne({ hash, userId }).select("+text"); }
  async getLatestResume(userId) { return Resume.findOne({ userId }).sort({ createdAt: -1 }); }
  async listByUser(userId, limit = 50) { return Resume.find({ userId }).sort({ createdAt: -1 }).limit(limit); }
  async listVersions(documentId, userId) { return Resume.find({ documentId, userId }).sort({ version: -1 }); }
  async deleteById(id, userId) { return Resume.findOneAndDelete({ _id: id, userId }).select("+text"); }
  async updateById(id, userId, updates) { return Resume.findOneAndUpdate({ _id: id, userId }, { $set: updates }, { new: true }); }
}

module.exports = { ResumeRepository, resumeRepository: new ResumeRepository() };
