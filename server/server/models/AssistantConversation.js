"use strict";

const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema({ messageId: { type: String, required: true }, replyTo: { type: String }, role: { type: String, enum: ["user", "assistant"], required: true }, content: { type: String, required: true, maxlength: 20000 }, sources: { type: [mongoose.Schema.Types.Mixed], default: [] } }, { timestamps: true, _id: false });
const conversationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  sessionId: { type: String, required: true, index: true },
  summary: { type: String, default: "", maxlength: 12000 },
  attachment: { resumeId: { type: String }, documentId: { type: String }, name: { type: String }, type: { type: String } },
  messages: { type: [messageSchema], default: [] },
}, { timestamps: true, collection: "assistant_conversations" });
conversationSchema.index({ userId: 1, sessionId: 1 }, { unique: true });

module.exports = mongoose.models.AssistantConversation || mongoose.model("AssistantConversation", conversationSchema);
