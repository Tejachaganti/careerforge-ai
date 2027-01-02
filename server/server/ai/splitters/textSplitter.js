"use strict";

const { buildTextSplitterConfig } = require("../config/ai.config");

function splitSingleText(text, chunkSize, chunkOverlap) {
  const source = String(text || "");
  if (source.length <= chunkSize) return [source];

  const step = Math.max(1, chunkSize - chunkOverlap);
  const chunks = [];
  for (let start = 0; start < source.length; start += step) {
    const slice = source.slice(start, start + chunkSize);
    if (slice) chunks.push(slice);
    if (start + chunkSize >= source.length) break;
  }
  return chunks;
}

/**
 * Lightweight text splitter compatibility adapter matching LangChain's
 * `createTextSplitter` / `splitDocuments` contract without `@langchain/textsplitters`.
 */
function createTextSplitter(options = {}) {
  const config = buildTextSplitterConfig();
  const chunkSize = options.chunkSize === undefined ? config.chunkSize : options.chunkSize;
  const chunkOverlap = options.chunkOverlap === undefined ? config.chunkOverlap : options.chunkOverlap;
  if (!Number.isInteger(chunkSize) || chunkSize < 1) {
    throw new TypeError("chunkSize must be a positive integer.");
  }
  if (!Number.isInteger(chunkOverlap) || chunkOverlap < 0 || chunkOverlap >= chunkSize) {
    throw new TypeError("chunkOverlap must be a non-negative integer smaller than chunkSize.");
  }

  return {
    chunkSize,
    chunkOverlap,
    async splitDocuments(documents) {
      const output = [];
      for (const doc of documents) {
        const parts = splitSingleText(doc.pageContent, chunkSize, chunkOverlap);
        parts.forEach((part, idx) => {
          output.push({
            pageContent: part,
            metadata: { ...(doc.metadata || {}), chunkPart: idx },
          });
        });
      }
      return output;
    },
  };
}

async function splitDocuments(documents, options) {
  if (!Array.isArray(documents) || documents.length === 0) {
    throw new TypeError("splitDocuments requires a non-empty array of Documents.");
  }
  if (documents.some((document) => !document || typeof document.pageContent !== "string")) {
    throw new TypeError("Every item passed to splitDocuments must be a Document with pageContent.");
  }
  return createTextSplitter(options).splitDocuments(documents);
}

module.exports = { createTextSplitter, splitDocuments };
