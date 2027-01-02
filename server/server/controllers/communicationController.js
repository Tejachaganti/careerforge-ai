"use strict";

const multer = require("multer");
const { getProviderDiagnostics, redactDiagnostic } = require("../ai/utils/providerError");
const { pronunciationService } = require("../services/communication/pronunciation.service");
const { communicationService } = require("../services/communication/communication.service");
const {
  communicationPerformanceService,
} = require("../services/communication/communicationPerformance.service");
const {
  getCommunicationCareerContext,
} = require("../services/communication/careerContextAdapter");

const respond = (res, error) => {
  const safeDiag = getProviderDiagnostics(error);
  console.error("COMMUNICATION ERROR:", safeDiag);

  const rawMessage = redactDiagnostic(error?.message || "Communication request failed.");

  let status = error?.statusCode || error?.status || 500;
  if (!error?.statusCode && !error?.status) {
    if (/not found/i.test(rawMessage)) {
      status = 404;
    } else if (/required|must be|cannot exceed|Invalid|empty|corrupt/i.test(rawMessage)) {
      status = 400;
    }
  }

  return res.status(status).json({
    message: rawMessage,
    ...(error?.code ? { code: error.code } : {}),
  });
};

const getScenarios = (_req, res) => {
  return res.status(200).json({
    success: true,
    data: communicationService.getScenarios(),
  });
};

const createSession = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id || req.user;
    const {
      mode = "casual",
      scenarioId = "",
      supportLanguage = "te",
      difficultyLevel = "beginner",
      targetRole,
    } = req.body || {};

    let resolvedRole = typeof targetRole === "string" ? targetRole.trim() : "";
    const careerContext = await getCommunicationCareerContext(userId);

    if (!resolvedRole && careerContext) {
      resolvedRole = careerContext.targetRole || careerContext.careerGoal || "";
    }

    const session = await communicationService.createSession({
      userId,
      mode,
      scenarioId,
      supportLanguage,
      difficultyLevel,
      targetRole: resolvedRole,
      careerGoal: careerContext?.careerGoal || "",
      skills: careerContext?.skills || [],
    });

    return res.status(201).json({
      success: true,
      data: session,
      session,
    });
  } catch (error) {
    return respond(res, error);
  }
};

const getActiveSession = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id || req.user;
    if (!userId) {
      return res.status(401).json({ message: "Authentication required" });
    }

    const session = await communicationService.getActiveSession(userId);
    return res.status(200).json({
      success: true,
      data: session,
      session,
    });
  } catch (error) {
    return respond(res, error);
  }
};

const getSession = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id || req.user;
    const sessionId = req.params.id || req.params.sessionId;

    const session = await communicationService.getSession(userId, sessionId);
    return res.status(200).json({
      success: true,
      data: session,
      session,
    });
  } catch (error) {
    return respond(res, error);
  }
};

const submitTurn = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id || req.user;
    const sessionId = req.params.id || req.body?.sessionId;
    const message = req.body?.message || req.body?.text;
    const { mode, scenarioId, supportLanguage, inputMode, difficultyLevel } = req.body || {};

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ message: "message must be a non-empty string." });
    }

    if (req.params.id) {
      await communicationService.getSession(userId, req.params.id);
    }

    const result = await communicationService.respond({
      userId,
      sessionId,
      message,
      conversation: req.body?.conversation || [],
      mode,
      scenarioId,
      supportLanguage,
      inputMode,
      difficultyLevel,
    });

    return res.status(200).json({
      success: true,
      data: result,
      feedback: result,
      ...result,
    });
  } catch (error) {
    return respond(res, error);
  }
};

const completeSession = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id || req.user;
    const sessionId = req.params.id || req.body?.sessionId;

    const result = await communicationService.completeSession({
      userId,
      sessionId,
    });

    return res.status(200).json({
      success: true,
      data: result,
      session: result,
    });
  } catch (error) {
    return respond(res, error);
  }
};

const history = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id || req.user;
    const { mode, limit } = req.query || {};

    const sessions = await communicationService.history(userId, { mode, limit });

    return res.status(200).json({
      success: true,
      data: sessions,
    });
  } catch (error) {
    return respond(res, error);
  }
};

const conversation = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id || req.user;
    const result = await communicationService.respond({
      userId,
      sessionId: req.body?.sessionId,
      message: req.body?.message || req.body?.text,
      conversation: req.body?.conversation || [],
      mode: req.body?.mode || "casual",
      scenarioId: req.body?.scenarioId,
      supportLanguage: req.body?.supportLanguage,
      inputMode: req.body?.inputMode,
      difficultyLevel: req.body?.difficultyLevel,
    });

    return res.status(200).json(result);
  } catch (error) {
    return respond(res, error);
  }
};

const translateText = async (req, res) => {
  try {
    const { text, toLanguage = "te", fromLanguage = "auto" } = req.body || {};
    const translated = await communicationService.translateText({
      text,
      toLanguage,
      fromLanguage,
    });

    return res.status(200).json({
      success: true,
      translatedText: translated.translatedText,
      toLanguage: translated.toLanguage,
      source: translated.source,
    });
  } catch (error) {
    return respond(res, error);
  }
};

const getPerformance = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id || req.user;
    const performance = await communicationPerformanceService.analyze(userId);
    return res.status(200).json({
      success: true,
      data: performance,
      performance,
    });
  } catch (error) {
    return respond(res, error);
  }
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
  fileFilter: (_req, file, callback) => {
    if (file.mimetype && file.mimetype.startsWith("audio/")) {
      callback(null, true);
      return;
    }
    const err = new Error(
      "Only audio files are allowed (e.g., .webm, .wav, .mp3, .ogg, .m4a)."
    );
    err.statusCode = 400;
    err.code = "INVALID_AUDIO_FORMAT";
    callback(err);
  },
});

const handleAudioUpload = (req, res, next) => {
  upload.single("audio")(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(400).json({
            message: "Audio file cannot exceed 10 MB.",
            code: "FILE_TOO_LARGE",
          });
        }
        return res.status(400).json({
          message: err.message,
          code: err.code || "UPLOAD_ERROR",
        });
      }
      return res.status(400).json({
        message: err.message || "Invalid audio upload.",
        code: err.code || "INVALID_AUDIO",
      });
    }
    return next();
  });
};

const pronunciation = async (req, res) => {
  try {
    const audio = req.file;
    const transcript = req.body?.transcript;
    const referenceText = req.body?.referenceText || req.body?.readingPrompt || "";
    const sessionId = req.body?.sessionId || null;
    const mode = req.body?.mode || "casual";
    const durationSeconds = req.body?.durationSeconds
      ? Number(req.body.durationSeconds)
      : null;
    const userId = req.user?._id || req.user?.id || req.user || null;

    if (!audio && (!transcript || !String(transcript).trim())) {
      return res.status(400).json({
        message: "Audio file is required.",
        code: "MISSING_AUDIO",
      });
    }

    const result = await pronunciationService.analyze({
      audio,
      transcript,
      referenceText,
      userId,
      sessionId,
      mode,
      durationSeconds,
    });

    return res.status(200).json(result);
  } catch (error) {
    return respond(res, error);
  }
};

module.exports = {
  getScenarios,
  createSession,
  getActiveSession,
  getSession,
  submitTurn,
  completeSession,
  history,
  conversation,
  translateText,
  getPerformance,
  pronunciation,
  upload,
  handleAudioUpload,
};
