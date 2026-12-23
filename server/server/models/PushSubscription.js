"use strict";

const mongoose = require("mongoose");

const pushSubscriptionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  endpoint: { type: String, required: true, unique: true, maxlength: 2048 },
  encryptedKeys: {
    iv: { type: String, required: true },
    tag: { type: String, required: true },
    value: { type: String, required: true },
  },
  expirationTime: { type: Date, default: null },
  userAgent: { type: String, default: "", maxlength: 512 },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

pushSubscriptionSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.models.PushSubscription || mongoose.model("PushSubscription", pushSubscriptionSchema);
