"use strict";

const { ragChain } = require("./rag.chain");

class RAGService {
  constructor({ chain = ragChain } = {}) { this.chain = chain; }
  async answer(request) { return this.chain.invoke(request); }
}

module.exports = { RAGService, ragService: new RAGService() };
