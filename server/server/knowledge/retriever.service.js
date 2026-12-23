"use strict";

const { searchService } = require("./search.service");
const { assertNonEmptyString, assertPlainObject } = require("./knowledge.utils");

class RetrieverService {
  constructor({ search = searchService } = {}) { this.search = search; }
  async retrieve(query, options = {}) { return this.search.search(query, options); }
  async retrieveByUser(query, userId, options = {}) {
    assertNonEmptyString(userId, "userId"); assertPlainObject(options, "retrieve options");
    return this.retrieve(query, { ...options, userId });
  }
  async retrieveByType(query, type, options = {}) {
    assertNonEmptyString(type, "type"); assertPlainObject(options, "retrieve options");
    return this.retrieve(query, { ...options, type });
  }
  async retrieveTopK(query, topK, options = {}) {
    if (!Number.isInteger(topK) || topK < 1) throw new TypeError("topK must be a positive integer.");
    assertPlainObject(options, "retrieve options"); return this.retrieve(query, { ...options, topK });
  }
  async retrieveWithMetadata(query, metadata, options = {}) {
    assertPlainObject(metadata, "metadata filter"); assertPlainObject(options, "retrieve options");
    return this.retrieve(query, { ...options, metadata });
  }
}

module.exports = { RetrieverService, retrieverService: new RetrieverService() };
