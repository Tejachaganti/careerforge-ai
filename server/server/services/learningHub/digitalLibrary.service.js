"use strict";

const crypto = require("node:crypto");
const LibraryResource = require("../../models/learning/LibraryResource");
const LibraryCollection = require("../../models/learning/LibraryCollection");
const {
  isModelReady,
  sanitizeOutputText,
  sanitizePromptInput,
  validateSafeHttpUrl,
} = require("./learningSafety");

const VALID_TYPES = new Set([
  "lesson",
  "explanation",
  "note",
  "snippet",
  "diagram",
  "article",
  "documentation",
  "youtube",
  "document",
  "conversation_excerpt",
]);

function normalizeTags(tags) {
  const arr = Array.isArray(tags)
    ? tags
    : typeof tags === "string"
    ? tags.split(",")
    : [];
  const seen = new Set();
  const out = [];
  for (const raw of arr) {
    const clean = String(raw || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "-")
      .slice(0, 40);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
    if (out.length >= 12) break;
  }
  return out;
}

function formatResource(doc) {
  const r = doc?.toObject ? doc.toObject() : doc;
  if (!r) return null;
  return {
    resourceId: r.resourceId,
    type: r.type,
    title: r.title,
    topic: r.topic,
    summary: r.summary || "",
    content: r.content || "",
    codeLanguage: r.codeLanguage || "",
    diagramData: r.diagramData || null,
    externalUrl: r.externalUrl || "",
    provider: r.provider || "",
    sourceKind: r.sourceKind || "user_note",
    isVerifiedUrl: Boolean(r.isVerifiedUrl),
    collectionId: r.collectionId || null,
    collectionName: r.collectionName || "",
    tags: Array.isArray(r.tags) ? r.tags : [],
    personalNotes: r.personalNotes || "",
    isFavorite: Boolean(r.isFavorite),
    linkedSessionId: r.linkedSessionId || null,
    linkedContentId: r.linkedContentId || null,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

class DigitalLibraryService {
  constructor({
    resourceModel = LibraryResource,
    collectionModel = LibraryCollection,
    urlValidator = validateSafeHttpUrl,
  } = {}) {
    this.resourceModel = resourceModel;
    this.collectionModel = collectionModel;
    this.urlValidator = urlValidator;
  }

  async listResources({
    userId,
    type = "",
    collectionId = "",
    tag = "",
    topic = "",
    favoritesOnly = false,
    q = "",
    limit = 60,
  } = {}) {
    if (!userId) throw new Error("userId is required.");
    if (!this.resourceModel || !isModelReady(this.resourceModel)) {
      return [];
    }

    const filter = { userId };
    if (type && VALID_TYPES.has(String(type))) {
      filter.type = String(type);
    }
    if (collectionId) {
      filter.collectionId = String(collectionId);
    }
    if (topic) {
      filter.topic = String(topic).toLowerCase().trim();
    }
    if (tag) {
      filter.tags = String(tag).toLowerCase().trim();
    }
    if (favoritesOnly === true || favoritesOnly === "true") {
      filter.isFavorite = true;
    }

    const boundedLimit = Math.max(1, Math.min(Number(limit) || 60, 100));
    let query = this.resourceModel.find(filter);
    if (query && typeof query.sort === "function") {
      query = query.sort({ isFavorite: -1, updatedAt: -1 });
    }
    if (query && typeof query.limit === "function") {
      query = query.limit(boundedLimit);
    }
    const docs = typeof query?.lean === "function" ? await query.lean() : await query;

    const search = String(q || "").trim().toLowerCase();
    const mapped = (docs || []).map(formatResource).filter(Boolean);
    if (!search) return mapped;

    return mapped.filter((item) => {
      const hay = [
        item.title,
        item.topic,
        item.summary,
        item.content,
        item.personalNotes,
        item.provider,
        ...(item.tags || []),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(search);
    });
  }

  async getResource({ userId, resourceId } = {}) {
    if (!userId || !resourceId) throw new Error("userId and resourceId are required.");
    if (!this.resourceModel || !isModelReady(this.resourceModel)) {
      throw new Error("Digital library persistence unavailable.");
    }
    const doc = await this.resourceModel.findOne({ userId, resourceId });
    if (!doc) throw new Error("Library resource not found.");
    return formatResource(doc);
  }

  async saveResource({
    userId,
    type = "note",
    title,
    topic = "general",
    summary = "",
    content = "",
    codeLanguage = "",
    diagramData = null,
    externalUrl = "",
    provider = "",
    sourceKind = "user_note",
    collectionId = null,
    collectionName = "",
    tags = [],
    personalNotes = "",
    isFavorite = false,
    linkedSessionId = null,
    linkedContentId = null,
  } = {}) {
    if (!userId) throw new Error("userId is required.");

    const safeTitle = sanitizeOutputText(sanitizePromptInput(title, 240));
    if (!safeTitle) {
      throw new Error("Resource title is required.");
    }

    const safeType = VALID_TYPES.has(String(type)) ? String(type) : "note";
    const safeContent = sanitizeOutputText(sanitizePromptInput(content, 40000));
    const safeSummary = sanitizeOutputText(sanitizePromptInput(summary, 2000));
    const safeNotes = sanitizePromptInput(personalNotes, 15000);

    let verifiedExternalUrl = "";
    let isVerifiedUrl = false;
    if (externalUrl && String(externalUrl).trim()) {
      const urlCheck = await this.urlValidator(externalUrl, { skipDnsLookup: true });
      if (!urlCheck.valid) {
        throw new Error(urlCheck.reason || "External URL is unsafe or invalid.");
      }
      verifiedExternalUrl = urlCheck.url;
      isVerifiedUrl = true;
    }

    if (!safeContent && !verifiedExternalUrl && !diagramData && !safeNotes) {
      throw new Error("Provide content, notes, a diagram, or a valid external URL to save.");
    }

    let resolvedCollectionName = String(collectionName || "").trim().slice(0, 100);
    let resolvedCollectionId = collectionId ? String(collectionId).trim() : null;
    if (resolvedCollectionId && this.collectionModel && isModelReady(this.collectionModel)) {
      const col = await this.collectionModel.findOne({ userId, collectionId: resolvedCollectionId });
      if (!col) {
        throw new Error("Collection not found.");
      }
      resolvedCollectionName = col.name;
    }

    const validSourceKind = [
      "ai_generated",
      "external_verified",
      "user_note",
      "youtube_transcript",
    ].includes(sourceKind)
      ? sourceKind
      : verifiedExternalUrl
      ? "external_verified"
      : "user_note";

    if (!this.resourceModel || !isModelReady(this.resourceModel)) {
      throw new Error("Digital library persistence unavailable.");
    }

    const normalizedTopic = String(topic || "general").toLowerCase().trim().slice(0, 120) || "general";
    // Prevent accidental duplicate saves of the exact same lesson/snippet/link
    const duplicateFilter = {
      userId,
      type: safeType,
      title: safeTitle,
      topic: normalizedTopic,
      ...(verifiedExternalUrl ? { externalUrl: verifiedExternalUrl } : { content: safeContent }),
    };
    const existingDuplicate =
      typeof this.resourceModel.findOne === "function"
        ? await this.resourceModel.findOne(duplicateFilter)
        : null;
    if (existingDuplicate) {
      if (resolvedCollectionId && existingDuplicate.collectionId !== resolvedCollectionId) {
        existingDuplicate.collectionId = resolvedCollectionId;
        existingDuplicate.collectionName = resolvedCollectionName;
        await existingDuplicate.save();
      }
      return {
        ...formatResource(existingDuplicate),
        duplicatePrevented: true,
      };
    }

    const doc = await this.resourceModel.create({
      resourceId: `lib-${crypto.randomUUID()}`,
      userId,
      type: safeType,
      title: safeTitle,
      topic: normalizedTopic,
      summary: safeSummary,
      content: safeContent,
      codeLanguage: String(codeLanguage || "").trim().slice(0, 40),
      diagramData: diagramData && typeof diagramData === "object" ? diagramData : null,
      externalUrl: verifiedExternalUrl,
      provider: sanitizePromptInput(provider, 120),
      sourceKind: validSourceKind,
      isVerifiedUrl,
      collectionId: resolvedCollectionId,
      collectionName: resolvedCollectionName,
      tags: normalizeTags(tags),
      personalNotes: safeNotes,
      isFavorite: Boolean(isFavorite),
      linkedSessionId: linkedSessionId ? String(linkedSessionId) : null,
      linkedContentId: linkedContentId ? String(linkedContentId) : null,
    });

    return formatResource(doc);
  }

  async updateResource({
    userId,
    resourceId,
    title,
    topic,
    content,
    personalNotes,
    tags,
    collectionId,
    isFavorite,
  } = {}) {
    if (!userId || !resourceId) throw new Error("userId and resourceId are required.");
    if (!this.resourceModel || !isModelReady(this.resourceModel)) {
      throw new Error("Digital library persistence unavailable.");
    }

    const doc = await this.resourceModel.findOne({ userId, resourceId });
    if (!doc) throw new Error("Library resource not found.");

    if (typeof title === "string") {
      const cleanTitle = sanitizeOutputText(sanitizePromptInput(title, 240));
      if (!cleanTitle) throw new Error("Resource title cannot be empty.");
      doc.title = cleanTitle;
    }
    if (typeof topic === "string") {
      doc.topic = topic.toLowerCase().trim().slice(0, 120) || "general";
    }
    if (typeof content === "string") {
      doc.content = sanitizeOutputText(sanitizePromptInput(content, 40000));
    }
    if (typeof personalNotes === "string") {
      doc.personalNotes = sanitizePromptInput(personalNotes, 15000);
    }
    if (tags !== undefined) {
      doc.tags = normalizeTags(tags);
    }
    if (typeof isFavorite === "boolean") {
      doc.isFavorite = isFavorite;
    }
    if (collectionId !== undefined) {
      if (!collectionId) {
        doc.collectionId = null;
        doc.collectionName = "";
      } else if (this.collectionModel && isModelReady(this.collectionModel)) {
        const col = await this.collectionModel.findOne({ userId, collectionId: String(collectionId) });
        if (!col) throw new Error("Collection not found.");
        doc.collectionId = col.collectionId;
        doc.collectionName = col.name;
      }
    }

    await doc.save();
    return formatResource(doc);
  }

  async deleteResource({ userId, resourceId } = {}) {
    if (!userId || !resourceId) throw new Error("userId and resourceId are required.");
    if (!this.resourceModel || !isModelReady(this.resourceModel)) {
      throw new Error("Digital library persistence unavailable.");
    }
    const deleted = await this.resourceModel.findOneAndDelete({ userId, resourceId });
    if (!deleted) throw new Error("Library resource not found.");
    return { deleted: true, resourceId };
  }

  async listCollections({ userId } = {}) {
    if (!userId) throw new Error("userId is required.");
    if (!this.collectionModel || !isModelReady(this.collectionModel)) {
      return [];
    }
    const cols = await this.collectionModel.find({ userId }).sort({ createdAt: -1 }).lean();
    return (cols || []).map((c) => ({
      collectionId: c.collectionId,
      name: c.name,
      description: c.description || "",
      color: c.color || "violet",
      createdAt: c.createdAt,
    }));
  }

  async createCollection({ userId, name, description = "", color = "violet" } = {}) {
    if (!userId) throw new Error("userId is required.");
    const cleanName = sanitizePromptInput(name, 80);
    if (!cleanName) throw new Error("Collection name is required.");
    if (!this.collectionModel || !isModelReady(this.collectionModel)) {
      throw new Error("Collection persistence unavailable.");
    }

    const col = await this.collectionModel.create({
      collectionId: `col-${crypto.randomUUID()}`,
      userId,
      name: cleanName,
      description: sanitizePromptInput(description, 400),
      color: ["violet", "sky", "emerald", "amber", "rose"].includes(color) ? color : "violet",
    });

    return {
      collectionId: col.collectionId,
      name: col.name,
      description: col.description,
      color: col.color,
      createdAt: col.createdAt,
    };
  }

  async deleteCollection({ userId, collectionId } = {}) {
    if (!userId || !collectionId) throw new Error("userId and collectionId are required.");
    if (!this.collectionModel || !isModelReady(this.collectionModel)) {
      throw new Error("Collection persistence unavailable.");
    }
    const deleted = await this.collectionModel.findOneAndDelete({ userId, collectionId });
    if (!deleted) throw new Error("Collection not found.");

    if (this.resourceModel && isModelReady(this.resourceModel)) {
      await this.resourceModel.updateMany(
        { userId, collectionId },
        { $set: { collectionId: null, collectionName: "" } }
      );
    }

    return { deleted: true, collectionId };
  }
}

module.exports = {
  DigitalLibraryService,
  digitalLibraryService: new DigitalLibraryService(),
  VALID_TYPES,
  normalizeTags,
  formatResource,
};
