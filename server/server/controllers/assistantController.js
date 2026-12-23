"use strict";

const { assistantService } = require("../services/assistant/assistant.service");

function respond(res, error) {
  const message =
    error instanceof Error
      ? error.message
      : String(error?.message || error || "Internal server error");

  const code =
    typeof error?.code === "string"
      ? error.code
      : undefined;

  let status = 500;

  if (/must|cannot exceed|non-empty|invalid|required/i.test(message)) {
    status = 400;
  }

  if (
    code === "AI_CREDITS_EXHAUSTED" ||
    code === "AI_PROVIDER_UNAVAILABLE"
  ) {
    status = 503;
  }

  if (code === "AI_RATE_LIMITED" || code === "AI_DAILY_QUOTA_EXHAUSTED") {
    status = 429;
  }

  return res.status(status).json({
    message,
    ...(code ? { code } : {}),
  });
}
const ask = async (req, res) => { try { res.json(await assistantService.ask({ userId: req.user._id, question: req.body.question || req.body.prompt, sessionId: req.body.sessionId, resumeId: req.body.resumeId, clientMessageId: req.body.clientMessageId, userContext: req.body.userContext, requestId: req.id || null })); } catch (error) { respond(res, error); } };
const history = async (req, res) => { try { res.json(await assistantService.history(req.user._id)); } catch (error) { respond(res, error); } };
const setAttachment = async (req, res) => { try { res.json(await assistantService.setAttachment({ userId: req.user._id, sessionId: req.params.sessionId, resumeId: req.body.resumeId })); } catch (error) { respond(res, error); } };
const remove = async (req, res) => { try { const deleted = await assistantService.removeSession(req.user._id, req.params.sessionId); return deleted ? res.status(204).end() : res.status(404).json({ message: "Conversation was not found." }); } catch (error) { respond(res, error); } };

module.exports = { ask, history, setAttachment, remove };
