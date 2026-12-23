const mongoose = require('mongoose')

const Job = require('../models/Job')

const allowedStatuses = [
  'Saved',
  'Applied',
  'Interview',
  'Offer',
  'Rejected'
]

const validateJobPayload = ({ company, role, status }) => {
  if (!company || !role) {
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
      url = '',
      salary = '',
      source = 'adzuna',
    } = req.body;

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
      url: String(url || '').trim(),
      salary: String(salary || '').trim(),
      source: String(source || 'adzuna').trim(),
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

    const validationError = validateJobPayload(req.body)

    if (validationError) {
      return res.status(400).json({ message: validationError })
    }

    const updatedJob = await Job.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      {
        company: req.body.company,
        location: req.body.location || '',
        notes: req.body.notes || '',
        role: req.body.role,
        status: req.body.status || 'Saved',
      },
      { new: true, runValidators: true },
    )

    if (!updatedJob) {
      return res.status(404).json({ message: 'Job not found' })
    }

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
