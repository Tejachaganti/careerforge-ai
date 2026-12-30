const mongoose = require('mongoose')

const Job = require('../models/Job')

const allowedStatuses = [
  'Saved',
  'Preparing',
  'Applied',
  'Assessment',
  'Interview',
  'Offer',
  'Rejected',
  'Withdrawn',
]

const validateJobPayload = ({ company, role, status }, { partial = false } = {}) => {
  if (!partial && (!company || !role)) {
    return 'Company and role are required'
  }

  if (status && !allowedStatuses.includes(status)) {
    return 'Invalid job status'
  }

  return null
}

const addJob = async (req, res) => {
  try {
    const validationError = validateJobPayload(req.body)

    if (validationError) {
      return res.status(400).json({ message: validationError })
    }

    const {
      company,
      location = '',
      notes = '',
      role,
      status = 'Saved',
      jobId = '',
      requisitionId = '',
      employerDomain = '',
      url = '',
      salary = '',
      source = 'adzuna',
      sourceVerificationStatus = '',
      resumeVersion = '',
      nextAction = '',
      followUpDate = null,
    } = req.body;

    const { canonicalizeJobUrl } = require('../services/jobs/jobVerification.service');
    const rawUrl = String(url || '').trim();
    let validatedUrl = '';
    if (rawUrl) {
      const check = canonicalizeJobUrl(rawUrl);
      if (!check.valid) {
        return res.status(400).json({ message: check.reason || 'Invalid or unsafe job URL.' });
      }
      validatedUrl = check.canonicalUrl;
    }

    const trimmedJobId = String(jobId || '').trim();
    const trimmedCompany = String(company || '').trim();
    const trimmedRole = String(role || '').trim();

    // Duplicate check scoped to current user
    let existing = null;
    if (trimmedJobId) {
      existing = await Job.findOne({ userId: req.user._id, jobId: trimmedJobId });
    }
    if (!existing && trimmedCompany && trimmedRole) {
      existing = await Job.findOne({
        userId: req.user._id,
        company: { $regex: new RegExp(`^${trimmedCompany.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
        role: { $regex: new RegExp(`^${trimmedRole.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
      });
    }

    if (existing) {
      return res.status(200).json(existing);
    }

    const newJob = await Job.create({
      company: trimmedCompany,
      location: String(location || '').trim(),
      notes: String(notes || '').trim(),
      role: trimmedRole,
      status,
      jobId: trimmedJobId,
      requisitionId: String(requisitionId || '').trim(),
      employerDomain: String(employerDomain || '').trim(),
      url: validatedUrl,
      salary: String(salary || '').trim(),
      source: String(source || 'adzuna').trim(),
      sourceVerificationStatus: String(sourceVerificationStatus || '').trim(),
      resumeVersion: String(resumeVersion || '').trim(),
      nextAction: String(nextAction || '').trim(),
      followUpDate: followUpDate ? new Date(followUpDate) : null,
      userId: req.user._id,
    });

    res.status(201).json(newJob);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getJobs = async (req, res) => {
  try {
    const { page, limit, status } = req.query;
    const filter = { userId: req.user._id };
    if (status) filter.status = status;

    if (page !== undefined || limit !== undefined) {
      const parsedPage = Math.max(1, parseInt(page, 10) || 1);
      const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
      const skip = (parsedPage - 1) * parsedLimit;

      const [items, total] = await Promise.all([
        Job.find(filter).sort({ createdAt: -1 }).skip(skip).limit(parsedLimit).lean(),
        Job.countDocuments(filter),
      ]);

      const totalPages = Math.ceil(total / parsedLimit);
      return res.status(200).json({
        items,
        pagination: {
          page: parsedPage,
          limit: parsedLimit,
          total,
          totalPages,
          hasNextPage: parsedPage < totalPages,
          hasPreviousPage: parsedPage > 1,
        },
      });
    }

    const jobs = await Job.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    res.status(200).json(jobs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
}

const updateJob = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid job id' })
    }

    const existing = await Job.findOne({ _id: req.params.id, userId: req.user._id })
    if (!existing) {
      return res.status(404).json({ message: 'Job not found' })
    }

    const validationError = validateJobPayload(req.body, { partial: true })

    if (validationError) {
      return res.status(400).json({ message: validationError })
    }

    const updates = {}
    if (req.body.company !== undefined) updates.company = String(req.body.company).trim()
    if (req.body.role !== undefined) updates.role = String(req.body.role).trim()
    if (req.body.location !== undefined) updates.location = String(req.body.location || '').trim()
    if (req.body.notes !== undefined) updates.notes = String(req.body.notes || '').trim()
    if (req.body.status !== undefined) updates.status = req.body.status
    if (req.body.resumeVersion !== undefined) updates.resumeVersion = String(req.body.resumeVersion || '').trim()
    if (req.body.nextAction !== undefined) updates.nextAction = String(req.body.nextAction || '').trim()
    if (req.body.followUpDate !== undefined) {
      updates.followUpDate = req.body.followUpDate ? new Date(req.body.followUpDate) : null
    }
    if (req.body.requisitionId !== undefined) updates.requisitionId = String(req.body.requisitionId || '').trim()
    if (req.body.employerDomain !== undefined) updates.employerDomain = String(req.body.employerDomain || '').trim()
    if (req.body.sourceVerificationStatus !== undefined) {
      updates.sourceVerificationStatus = String(req.body.sourceVerificationStatus || '').trim()
    }
    if (req.body.url !== undefined) {
      const rawUrl = String(req.body.url || '').trim()
      if (!rawUrl) {
        updates.url = ''
      } else {
        const { canonicalizeJobUrl } = require('../services/jobs/jobVerification.service')
        const check = canonicalizeJobUrl(rawUrl)
        if (!check.valid) {
          return res.status(400).json({ message: check.reason || 'Invalid or unsafe job URL.' })
        }
        updates.url = check.canonicalUrl
      }
    }

    const updatedJob = await Job.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      updates,
      { new: true, runValidators: true },
    )

    res.status(200).json(updatedJob)
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}

const deleteJob = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid job id' })
    }

    const deletedJob = await Job.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    })

    if (!deletedJob) {
      return res.status(404).json({ message: 'Job not found' })
    }

    res.status(200).json({ message: 'Job deleted successfully' })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}

module.exports = {
  addJob,
  deleteJob,
  getJobs,
  updateJob,
}
