"use strict";

const { documentIngestion } = require("./document.ingestion");
const { documentRepository } = require("./document.repository");

class DocumentService {
  constructor({ ingestion = documentIngestion, repository = documentRepository } = {}) { this.ingestion = ingestion; this.repository = repository; }
  async ingestDocument(input) { return this.ingestion.ingestDocument(input); }
  async updateDocument(documentId, input) { return this.ingestion.updateDocument(documentId, input); }
  async deleteDocument(documentId) { return this.ingestion.deleteDocument(documentId); }
  async reindexDocument(documentId) { return this.ingestion.reindexDocument(documentId); }
  async findById(documentId) { return this.repository.findById(documentId); }
  async findByUser(userId, options) { return this.repository.findByUser(userId, options); }
  async findByType(type, options) { return this.repository.findByType(type, options); }
}

module.exports = { DocumentService, documentService: new DocumentService() };
