"use strict";

const crypto = require("crypto");

function assertNonEmptyString(value, name) {
  if (typeof value !== "string" || !value.trim()) throw new TypeError(`${name} must be a non-empty string.`);
  return value.trim();
}
function assertPlainObject(value, name) {
  if (!value || Array.isArray(value) || typeof value !== "object") throw new TypeError(`${name} must be an object.`);
  return value;
}
function normalizeText(text) { return assertNonEmptyString(text, "text").replace(/\r\n/g, "\n"); }
function hashText(text) { return crypto.createHash("sha256").update(normalizeText(text), "utf8").digest("hex"); }
function uniqueStrings(values, name) {
  if (values === undefined) return [];
  if (!Array.isArray(values) || values.some((value) => typeof value !== "string" || !value.trim())) throw new TypeError(`${name} must be an array of non-empty strings.`);
  return [...new Set(values.map((value) => value.trim()))];
}
function chunkArray(items, size) {
  if (!Array.isArray(items)) throw new TypeError("items must be an array.");
  if (!Number.isInteger(size) || size < 1) throw new TypeError("batch size must be a positive integer.");
  const chunks = [];
  for (let index = 0; index < items.length; index += size) chunks.push(items.slice(index, index + size));
  return chunks;
}
function metadataMatches(metadata, filter) {
  return Object.entries(filter || {}).every(([key, value]) => metadata && metadata[key] === value);
}

module.exports = { assertNonEmptyString, assertPlainObject, normalizeText, hashText, uniqueStrings, chunkArray, metadataMatches };
