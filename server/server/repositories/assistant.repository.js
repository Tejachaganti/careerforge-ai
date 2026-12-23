"use strict";

const AssistantConversation = require("../models/AssistantConversation");

const MAX_MESSAGES = Number(process.env.ASSISTANT_MAX_SESSION_MESSAGES || 100);

class AssistantRepository {
  async getSession(userId, sessionId) {
    return AssistantConversation.findOne({ userId, sessionId });
  }

  async findBySessionId(sessionId) {
    return AssistantConversation.findOne({ sessionId });
  }

  async appendMessage(userId, sessionId, message) {
    const session = await AssistantConversation.findOneAndUpdate(
      {
        userId,
        sessionId,
        "messages.messageId": { $ne: message.messageId },
      },
      {
        $push: {
          messages: {
            $each: [message],
            $slice: -MAX_MESSAGES,
          },
        },
      },
      { new: true, upsert: false }
    );

    if (session) return session;

    const existing = await AssistantConversation.findOne({ userId, sessionId });
    if (existing) return existing;

    return AssistantConversation.findOneAndUpdate(
      { userId, sessionId },
      {
        $setOnInsert: { userId, sessionId },
        $push: {
          messages: {
            $each: [message],
            $slice: -MAX_MESSAGES,
          },
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
  }

  async updateSummary(userId, sessionId, summary) {
    return AssistantConversation.findOneAndUpdate(
      { userId, sessionId },
      { $set: { summary } },
      { new: true }
    );
  }

  async setAttachment(userId, sessionId, attachment) {
    return AssistantConversation.findOneAndUpdate(
      { userId, sessionId },
      { $set: { attachment: attachment || null } },
      { new: true }
    );
  }

  async listSessions(userId, limit = 30) {
    return AssistantConversation.find({ userId })
      .sort({ updatedAt: -1 })
      .limit(limit)
      .select("sessionId summary updatedAt attachment")
      .slice("messages", -1);
  }

  async deleteSession(userId, sessionId) {
    return AssistantConversation.findOneAndDelete({ userId, sessionId });
  }

  async deleteAllSessions(userId) {
    return AssistantConversation.deleteMany({ userId });
  }
}

module.exports = {
  AssistantRepository,
  assistantRepository: new AssistantRepository(),
};
