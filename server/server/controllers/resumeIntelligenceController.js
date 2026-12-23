"use strict";

const { resumeIntelligenceService } = require("../services/resume/resumeIntelligence.service");

function sendError(res, error) { const status = /not found/i.test(error.message) ? 404 : /must|unsupported|invalid|at least|exceed|question|please enter/i.test(error.message) ? 400 : 500; return res.status(status).json({ message: error.message }); }
const upload = async (req, res) => { try { const result = await resumeIntelligenceService.uploadAndAnalyze({ userId: req.user._id, file: req.file, resumeText: req.body.resumeText, title: req.body.title, jobDescription: req.body.jobDescription, documentId: req.body.documentId }); res.status(201).json(result); } catch (error) { sendError(res, error); } };
const history = async (req, res) => {
  try {
    const { page, limit } = req.query;
    const resumes = await resumeIntelligenceService.history(req.user._id);

    if (page !== undefined || limit !== undefined) {
      const parsedPage = Math.max(1, parseInt(page, 10) || 1);
      const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
      const skip = (parsedPage - 1) * parsedLimit;
      const total = resumes.length;
      const totalPages = Math.ceil(total / parsedLimit);
      const items = resumes.slice(skip, skip + parsedLimit);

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

    res.json(resumes);
  } catch (error) {
    sendError(res, error);
  }
};
const chat = async (req, res) => { try { res.json(await resumeIntelligenceService.chat({ userId: req.user._id, resumeId: req.params.id, question: req.body.question, conversation: req.body.conversation })); } catch (error) { sendError(res, error); } };
const compare = async (req, res) => { try { res.json(await resumeIntelligenceService.compare({ userId: req.user._id, leftId: req.query.left, rightId: req.query.right })); } catch (error) { sendError(res, error); } };
const search = async (req, res) => { try { res.json(await resumeIntelligenceService.search({ userId: req.user._id, query: req.query.q, topK: req.query.topK ? Number(req.query.topK) : undefined })); } catch (error) { sendError(res, error); } };
const exportImproved = async (req, res) => {
  try {
    const format = String(req.body?.format || req.query?.format || "pdf").toLowerCase().trim();
    const doc = await resumeIntelligenceService.exportImprovedResume({
      userId: req.user._id,
      resumeId: req.params.id,
      format,
      jobDescription: req.body?.jobDescription || "",
      appliedSuggestions: Array.isArray(req.body?.appliedSuggestions) ? req.body.appliedSuggestions : [],
      targetRole: req.body?.targetRole || "",
      company: req.body?.company || "",
    });
    res.setHeader("Content-Type", doc.mimeType);
    res.setHeader("Content-Disposition", `attachment; filename="${doc.fileName}"`);
    res.setHeader("Content-Length", doc.buffer.length);
    return res.status(200).send(doc.buffer);
  } catch (error) {
    return sendError(res, error);
  }
};
const remove = async (req, res) => { try { const deleted = await resumeIntelligenceService.remove({ userId: req.user._id, resumeId: req.params.id }); if (!deleted) return res.status(404).json({ message: "Resume was not found." }); return res.status(204).end(); } catch (error) { sendError(res, error); } };

module.exports = { upload, history, chat, compare, search, exportImproved, remove };
