"use strict";

const JobApplication = require("../models/JobApplication");

class JobApplicationRepository {
  constructor({ model = JobApplication } = {}) {
    this.model = model;
  }

  async create(data) {
    return this.model.create(data);
  }

  async findById(id, userId) {
    return this.model.findOne({
      _id: id,
      userId,
    });
  }

  async listByUser(userId, { status, limit = 50 } = {}) {
    const filter = {
      userId,
    };

    if (status) {
      filter.status = status;
    }

    return this.model
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(limit);
  }

  async findByJobId(jobId, userId) {
    return this.model.findOne({
      jobId,
      userId,
    });
  }

  async updateStatus(
    id,
    userId,
    status,
    extra = {}
  ) {
    return this.model.findOneAndUpdate(
      {
        _id: id,
        userId,
      },
      {
        $set: {
          status,
          ...extra,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );
  }

  async updateApplication(id, userId, updates = {}) {
    return this.model.findOneAndUpdate(
      { _id: id, userId },
      { $set: updates },
      { new: true, runValidators: true }
    );
  }

  async updateById(id, userId, data) {
    return this.model.findOneAndUpdate(
      {
        _id: id,
        userId,
      },
      {
        $set: data,
      },
      {
        new: true,
        runValidators: true,
      }
    );
  }

  async deleteById(id, userId) {
    return this.model.findOneAndDelete({
      _id: id,
      userId,
    });
  }
}

module.exports = {
  JobApplicationRepository,
  jobApplicationRepository:
    new JobApplicationRepository(),
};
