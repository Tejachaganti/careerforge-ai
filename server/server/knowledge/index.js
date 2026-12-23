"use strict";

const { documentService, DocumentService } = require("./document.service");
const { retrieverService, RetrieverService } = require("./retriever.service");
const { searchService, SearchService } = require("./search.service");
const { documentRepository, DocumentRepository } = require("./document.repository");

module.exports = Object.freeze({
  ingestDocument: documentService.ingestDocument.bind(documentService),
  updateDocument: documentService.updateDocument.bind(documentService),
  deleteDocument: documentService.deleteDocument.bind(documentService),
  reindexDocument: documentService.reindexDocument.bind(documentService),
  retrieve: retrieverService.retrieve.bind(retrieverService),
  search: searchService.search.bind(searchService),
  documentService,
  retrieverService,
  searchService,
  documentRepository,
  DocumentService,
  RetrieverService,
  SearchService,
  DocumentRepository,
});
