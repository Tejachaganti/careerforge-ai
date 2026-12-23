"use strict";

const { assertPlainObject } = require("../knowledge/knowledge.utils");

function formatConversation(conversation, maxMessages) {
  if (conversation === undefined) return "";

  if (
    !Array.isArray(conversation) ||
    conversation.some(
      (message) =>
        !message ||
        typeof message.role !== "string" ||
        typeof message.content !== "string"
    )
  ) {
    throw new TypeError(
      "conversation must be an array of messages with role and content strings."
    );
  }

  return conversation
    .slice(-maxMessages)
    .map(
      (message) =>
        `${message.role}: ${message.content.trim().slice(0, 250)}`
    )
    .join("\n");
}

function buildRagContext({
  documents = [],
  conversation,
  userContext,
  metadata,
  maxCharacters = 1000,
  maxConversationMessages = 4,
} = {}) {
  if (!Array.isArray(documents)) {
    throw new TypeError("documents must be an array.");
  }

  if (
    !Number.isInteger(maxCharacters) ||
    maxCharacters < 0
  ) {
    throw new TypeError(
      "maxCharacters must be a non-negative integer."
    );
  }
  if (!Number.isInteger(maxConversationMessages) || maxConversationMessages < 0) throw new TypeError("maxConversationMessages must be a non-negative integer.");

  if (userContext !== undefined) {
    assertPlainObject(userContext, "userContext");
  }

  if (metadata !== undefined) {
    assertPlainObject(metadata, "metadata");
  }

  const sections = [];

  if (documents.length && maxCharacters > 0) {
    // Allocate the document budget deterministically; metadata never enters the LLM prompt.
    const perDocument = documents.length === 1
      ? maxCharacters
      : Math.max(1, Math.floor((maxCharacters * 0.65) / documents.length));
    const entries = documents.map((document, index) => `[${index + 1}] ${String(document?.content || "").trim().slice(0, perDocument)}`).filter((entry) => entry.length > 5);
    if (entries.length) sections.push(`Retrieved knowledge:\n${entries.join("\n\n")}`);
  }

  const conversationText =
    formatConversation(conversation, maxConversationMessages);

  if (conversationText) {
    sections.push(
      `Conversation context:\n${conversationText}`
    );
  }

  if (
    userContext &&
    Object.keys(userContext).length
  ) {
    sections.push(
      `User context:\n${JSON.stringify(userContext)}`
    );
  }

  return sections
    .join("\n\n")
    .slice(0, maxCharacters);
}

module.exports = {
  buildRagContext,
};
