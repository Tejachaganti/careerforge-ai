"use strict";

const JobApplication = require("../models/JobApplication");

class JobApplicationRepository {
  async create(data) {
    return JobApplication.create(data);
  }

  async findById(id, userId) {
    return JobApplication.findOne({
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

    return JobApplication
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(limit);
  }

  async findByJobId(jobId, userId) {
    return JobApplication.findOne({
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
    return JobApplication.findOneAndUpdate(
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
    return JobApplication.findOneAndUpdate(
      { _id: id, userId },
      { $set: updates },
      { new: true, runValidators: true }
    );
  }

  async updateById(id, userId, data) {
    return JobApplication.findOneAndUpdate(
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
    return JobApplication.findOneAndDelete({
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