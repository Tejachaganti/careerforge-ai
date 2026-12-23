"use strict";

const AI = require("../ai");
const { DEFAULT_TOP_K, MAX_TOP_K } = require("./knowledge.constants");
const { assertNonEmptyString, assertPlainObject, metadataMatches } = require("./knowledge.utils");

function normalizeSearchOptions(options = {}) {
  assertPlainObject(options, "search options");
  const topK = options.topK === undefined ? DEFAULT_TOP_K : options.topK;
  if (!Number.isInteger(topK) || topK < 1 || topK > MAX_TOP_K) throw new TypeError(`topK must be an integer between 1 and ${MAX_TOP_K}.`);
  if (options.userId !== undefined) assertNonEmptyString(options.userId, "userId");
  if (options.type !== undefined) assertNonEmptyString(options.type, "type");
  if (options.metadata !== undefined) assertPlainObject(options.metadata, "metadata filter");
  return { topK, userId: options.userId, type: options.type, metadata: options.metadata || {} };
}
function buildFilter({ userId, type, metadata }) {
  return (document) => {
    const candidate = document.metadata || {};
    return (!userId || String(candidate.userId) === String(userId)) && (!type || candidate.type === type) && metadataMatches(candidate, metadata);
  };
}

class SearchService {
  constructor({ ai = AI } = {}) { this.ai = ai; }
  async search(query, options = {}) {
    assertNonEmptyString(query, "query");
    const normalized = normalizeSearchOptions(options);
    const filter = buildFilter(normalized);

    if (this.ai.embeddings?.isExhausted?.()) {
      return this.searchLexically(query, normalized);
    }

    try {
      await this.ai.initialize();
      const store = this.ai.vectorStore.requireStore();
      let matches;
      if (typeof store.similaritySearchWithScore === "function") {
        matches = await store.similaritySearchWithScore(query.trim(), normalized.topK, filter);
        return matches.map(([document, score], index) => this.toResult(document, Number(score), index));
      }
      matches = await this.ai.vectorStore.similaritySearch(query.trim(), normalized.topK, filter);
      return matches.map((document, index) => this.toResult(document, Math.max(0, 1 - (index / Math.max(1, matches.length))), index));
    } catch (error) {
      const { isTerminalEmbeddingError } = require("../ai/vectorstore/mongoVectorStore");
      const { toAIProviderError } = require("../ai/utils/providerError");
      const mapped = toAIProviderError(error);
      if (isTerminalEmbeddingError(mapped) || isTerminalEmbeddingError(error)) {
        this.ai.embeddings?.recordTerminalError?.(mapped);
        return this.searchLexically(query, normalized);
      }
      throw error;
    }
  }

  async searchLexically(query, { userId, type, metadata, topK }) {
    const { documentRepository } = require("./document.repository");
    const terms = [...new Set(String(query).toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || [])];
    if (!terms.length) return [];
    try {
      const documents = await documentRepository.findAll({ includeContent: true });
      const scored = [];
      for (const doc of documents) {
        const meta = typeof doc.toObject === "function" ? doc.toObject() : doc;
        if (userId && String(meta.userId) !== String(userId)) continue;
        if (type && meta.type !== type) continue;
        if (metadata && !metadataMatches(meta, metadata)) continue;
        const text = String(meta.content || meta.title || "").toLowerCase();
        const hits = terms.reduce((count, term) => count + (text.includes(term) ? 1 : 0), 0);
        if (hits > 0) {
          scored.push({
            content: meta.content || meta.title || "",
            metadata: meta,
            score: Math.max(0.25, hits / terms.length),
          });
        }
      }
      scored.sort((a, b) => b.score - a.score);
      return scored.slice(0, topK).map((item, index) => ({
        content: item.content,
        metadata: item.metadata,
        score: item.score,
        rank: index + 1,
      }));
    } catch (_) {
      return [];
    }
  }

  toResult(document, score, rank) {
    return { content: document.pageContent, metadata: document.metadata || {}, score: Number.isFinite(score) ? score : 0, rank: rank + 1 };
  }
}

module.exports = { SearchService, searchService: new SearchService(), normalizeSearchOptions, buildFilter };
