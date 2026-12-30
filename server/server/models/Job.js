const mongoose = require('mongoose')

const allowedStatuses = [
  'Saved',
  'Preparing',
  'Applied',
  'Assessment',
  'Interview',
  'Offer',
  'Rejected',
  'Withdrawn'
]

const jobSchema = new mongoose.Schema(
  {
    company: {
      type: String,
      required: true,
      trim: true,
    },
    location: {
      type: String,
      default: '',
      trim: true,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
    role: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: allowedStatuses,
      default: 'Saved',
    },
    appliedDate: {
      type: Date,
      default: Date.now,
    },
    jobId: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },
    requisitionId: {
      type: String,
      default: '',
      trim: true,
    },
    employerDomain: {
      type: String,
      default: '',
      trim: true,
    },
    url: {
      type: String,
      default: '',
      trim: true,
    },
    salary: {
      type: String,
      default: '',
      trim: true,
    },
    source: {
      type: String,
      default: 'adzuna',
      trim: true,
    },
    sourceVerificationStatus: {
      type: String,
      default: '',
      trim: true,
    },
    lastVerifiedAt: {
      type: Date,
      default: null,
    },
    resumeVersion: {
      type: String,
      default: '',
      trim: true,
    },
    nextAction: {
      type: String,
      default: '',
      trim: true,
    },
    followUpDate: {
      type: Date,
      default: null,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  },
)

jobSchema.index({ userId: 1, createdAt: -1 });
jobSchema.index({ userId: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('Job', jobSchema)
