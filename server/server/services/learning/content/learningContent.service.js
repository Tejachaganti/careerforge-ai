"use strict";

const LearningContent = require("../../../models/learning/LearningContent");

function normalizeSkill(skill) {
  return String(skill || "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

function detectSourceType(url) {
  const value = String(url || "").toLowerCase();

  if (
    value.includes("youtube.com") ||
    value.includes("youtu.be")
  ) {
    return "youtube";
  }

  return "web";
}

class LearningContentService {
  async createContent({
    userId,
    skill,
    sourceUrl,
    sourceType = null,
    title = "",
    description = "",
    metadata = {},
  } = {}) {
    if (!userId) {
      throw new Error("userId is required.");
    }

    const normalizedSkill =
      normalizeSkill(skill);

    if (!normalizedSkill) {
      throw new Error("skill is required.");
    }

    if (!sourceUrl) {
      throw new Error("sourceUrl is required.");
    }

    const detectedType =
      sourceType ||
      detectSourceType(sourceUrl);

    const existing =
      await LearningContent.findOne({
        userId,
        sourceUrl: String(sourceUrl).trim(),
      });

    if (existing) {
      return existing;
    }

    const content =
      await LearningContent.create({
        userId,

        skill:
          normalizedSkill,

        sourceType:
          detectedType,

        sourceUrl:
          String(sourceUrl).trim(),

        title:
          String(title || "").trim(),

        description:
          String(description || ""),

        metadata:
          metadata || {},

        processingStatus:
          "pending",
      });

    return content;
  }

  async getContent({
    userId,
    contentId,
  } = {}) {
    if (!userId) {
      throw new Error("userId is required.");
    }

    if (!contentId) {
      throw new Error("contentId is required.");
    }

    const content =
      await LearningContent.findOne({
        _id: contentId,
        userId,
      });

    if (!content) {
      throw new Error(
        "Learning content not found."
      );
    }

    return content;
  }

  async getUserContent({
    userId,
    skill = null,
  } = {}) {
    if (!userId) {
      throw new Error("userId is required.");
    }

    const query = {
      userId,
    };

    if (skill) {
      query.skill =
        normalizeSkill(skill);
    }

    return LearningContent
      .find(query)
      .sort({
        createdAt: -1,
      });
  }

  async updateProcessingStatus({
    contentId,
    status,
    processingError = null,
  } = {}) {
    if (!contentId) {
      throw new Error(
        "contentId is required."
      );
    }

    const allowedStatuses = [
      "pending",
      "processing",
      "completed",
      "failed",
    ];

    if (!allowedStatuses.includes(status)) {
      throw new Error(
        "Invalid processing status."
      );
    }

    const update = {
      processingStatus: status,
      processingError,
    };

    if (status === "completed") {
      update.processedAt =
        new Date();
    }

    if (status !== "failed") {
      update.processingError = null;
    }

    return LearningContent.findByIdAndUpdate(
      contentId,
      update,
      {
        new: true,
      }
    );
  }

  async saveTranscript({
    contentId,
    transcript,
    transcriptLanguage = null,
    durationSeconds = null,
    summary = "",
    structuredSummary = null,
    chunkCount = 0,
    segments = [],
    title = null,
    metadata = null,
  } = {}) {
    if (!contentId) {
      throw new Error(
        "contentId is required."
      );
    }

    const cleanTranscript =
      String(transcript || "").trim();

    if (!cleanTranscript) {
      throw new Error(
        "transcript is required."
      );
    }

    const update = {
      transcript:
        cleanTranscript,

      transcriptLanguage,

      durationSeconds,

      processingStatus:
        "completed",

      processingError:
        null,

      processedAt:
        new Date(),
    };

    if (Array.isArray(segments) && segments.length > 0) {
      update.segments = segments;
    }

    if (title && String(title).trim()) {
      update.title = String(title).trim();
    }

    if (metadata && typeof metadata === "object") {
      update.metadata = metadata;
    }

    if (summary) {
      update.summary = String(summary).trim();
    }

    if (structuredSummary && typeof structuredSummary === "object") {
      update.structuredSummary = structuredSummary;
    }

    if (chunkCount > 0) {
      update.chunkCount = chunkCount;
    }

    return LearningContent.findByIdAndUpdate(
      contentId,
      update,
      {
        new: true,
      }
    );
  }

  async saveSummary({
    contentId,
    summary,
    structuredSummary = null,
  } = {}) {
    if (!contentId) {
      throw new Error("contentId is required.");
    }

    const update = {
      summary: String(summary || "").trim(),
      processingStatus: "completed",
      processingError: null,
      processedAt: new Date(),
    };

    if (structuredSummary && typeof structuredSummary === "object") {
      update.structuredSummary = structuredSummary;
    }

    return LearningContent.findByIdAndUpdate(
      contentId,
      update,
      {
        new: true,
      }
    );
  }
}

module.exports = {
  LearningContentService,

  learningContentService:
    new LearningContentService(),
};