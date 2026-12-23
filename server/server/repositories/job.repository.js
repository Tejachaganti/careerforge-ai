"use strict";

const mongoose = require("mongoose");
const Job = require("../models/Job");

function isModelReady(model) {
  if (!model) return false;
  if (!model.db) return true;
  return model.db.readyState === 1;
}

function calculateFunnelFromJobs(jobs = []) {
  const funnel = {
    saved: 0,
    applied: 0,
    interview: 0,
    offer: 0,
    rejected: 0,
  };

  const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  let submittedThisWeek = 0;
  let awaitingResponse = 0;

  for (const job of jobs) {
    const status = String(job.status || "Saved").toLowerCase();
    if (status === "saved") {
      funnel.saved += 1;
    } else if (status === "applied") {
      funnel.applied += 1;
      awaitingResponse += 1;
      const appDate = job.appliedDate || job.createdAt;
      if (appDate && new Date(appDate) >= oneWeekAgo) {
        submittedThisWeek += 1;
      }
    } else if (status === "interview") {
      funnel.interview += 1;
      const appDate = job.appliedDate || job.createdAt;
      if (appDate && new Date(appDate) >= oneWeekAgo) {
        submittedThisWeek += 1;
      }
    } else if (status === "offer") {
      funnel.offer += 1;
    } else if (status === "rejected") {
      funnel.rejected += 1;
    }
  }

  const total = jobs.length;
  const active = funnel.applied + funnel.interview + funnel.offer;
  const submitted = funnel.applied + funnel.interview + funnel.offer + funnel.rejected;

  return {
    total,
    active,
    submitted,
    submittedThisWeek,
    awaitingResponse,
    saved: funnel.saved,
    funnel,
  };
}

class JobRepository {
  async listByUser(userId, limit = 50) {
    if (!userId || !mongoose.Types.ObjectId.isValid(userId) || !isModelReady(Job)) {
      return [];
    }

    try {
      return await Job.find({
        userId,
      })
        .sort({
          createdAt: -1,
        })
        .limit(limit)
        .lean();
    } catch {
      return [];
    }
  }

  async findById(id, userId) {
    if (!id || !mongoose.Types.ObjectId.isValid(id) || !isModelReady(Job)) {
      return null;
    }

    try {
      return await Job.findOne({
        _id: id,
        userId,
      }).lean();
    } catch {
      return null;
    }
  }

  async getApplicationStats(userId) {
    if (!userId || !mongoose.Types.ObjectId.isValid(userId) || !isModelReady(Job)) {
      return calculateFunnelFromJobs([]);
    }

    try {
      const jobs = await Job.find({ userId }).lean();
      return calculateFunnelFromJobs(jobs);
    } catch {
      return calculateFunnelFromJobs([]);
    }
  }
}

module.exports = {
  JobRepository,
  jobRepository: new JobRepository(),
  calculateFunnelFromJobs,
};