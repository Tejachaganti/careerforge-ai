"use strict";

const path = require("path");
const multer = require("multer");

const MAX_FILE_SIZE = Number(process.env.RESUME_MAX_FILE_SIZE_BYTES || 5 * 1024 * 1024);
const ALLOWED = new Map([
  ["application/pdf", [".pdf"]],
  ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", [".docx"]],
  ["text/plain", [".txt"]],
]);
if (!Number.isSafeInteger(MAX_FILE_SIZE) || MAX_FILE_SIZE < 1024 || MAX_FILE_SIZE > 25 * 1024 * 1024) throw new Error("RESUME_MAX_FILE_SIZE_BYTES must be between 1024 and 26214400.");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1, fields: 10 },
  fileFilter(req, file, callback) {
    const extension = path.extname(file.originalname || "").toLowerCase();
    const extensions = ALLOWED.get(file.mimetype);
    if (!extensions || !extensions.includes(extension)) return callback(new multer.MulterError("LIMIT_UNEXPECTED_FILE", "resume"));
    callback(null, true);
  },
});

function handleResumeUploadError(error, req, res, next) {
  if (error instanceof multer.MulterError) {
    const message = error.code === "LIMIT_FILE_SIZE" ? `Resume file exceeds the ${MAX_FILE_SIZE} byte limit.` : "Upload a PDF, DOCX, or TXT resume file.";
    return res.status(400).json({ message });
  }
  return next(error);
}

module.exports = { resumeUpload: upload.single("resume"), handleResumeUploadError, MAX_FILE_SIZE };
