"use strict";

const { RecursiveCharacterTextSplitter } = require("@langchain/textsplitters");
const { buildTextSplitterConfig } = require("../config/ai.config");

function createTextSplitter(options = {}) {
  const config = buildTextSplitterConfig();
  const chunkSize = options.chunkSize === undefined ? config.chunkSize : options.chunkSize;
  const chunkOverlap = options.chunkOverlap === undefined ? config.chunkOverlap : options.chunkOverlap;
  if (!Number.isInteger(chunkSize) || chunkSize < 1) throw new TypeError("chunkSize must be a positive integer.");
  if (!Number.isInteger(chunkOverlap) || chunkOverlap < 0 || chunkOverlap >= chunkSize) throw new TypeError("chunkOverlap must be a non-negative integer smaller than chunkSize.");
  return new RecursiveCharacterTextSplitter({ chunkSize, chunkOverlap });
}

async function splitDocuments(documents, options) {
  if (!Array.isArray(documents) || documents.length === 0) throw new TypeError("splitDocuments requires a non-empty array of LangChain Documents.");
  if (documents.some((document) => !document || typeof document.pageContent !== "string")) throw new TypeError("Every item passed to splitDocuments must be a LangChain Document.");
  return createTextSplitter(options).splitDocuments(documents);
}

module.exports = { createTextSplitter, splitDocuments };
