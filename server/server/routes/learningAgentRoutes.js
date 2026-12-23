"use strict";

const express = require("express");

const {
  protect,
} = require("../middleware/authMiddleware");

const {
  buildLearningContext,
  generateDynamicTopic,
  recordDynamicKnowledgeCheck,
} = require("../controllers/learningAgentController");

const {
  startSession,
} = require("../controllers/learningSessionController");

const {
  evaluateSession,
} = require("../controllers/learningSessionController");

const {
  startLearningPractice,
} = require("../controllers/learningSessionController");

const {
  submitLearningPractice,
} = require("../controllers/learningSessionController");

const {
   executeNextLearningAction,
} = require("../controllers/learningSessionController");


const {
  addYouTubeContent,
  getLearningContent,
  getUserLearningContent,
  askContentQuestion,
  reindexContent,
} = require("../controllers/learningContentController");

const router = express.Router();

router.use(protect);

router.get(
  "/context",

  buildLearningContext
);

router.post("/topic/generate", generateDynamicTopic);
router.post("/topic/progress", recordDynamicKnowledgeCheck);

router.post(
  "/practice/start",
  startLearningPractice
);

router.post(
  "/practice/submit",
  submitLearningPractice
);

router.post(
  "/session/start",
  startSession
);

router.post(
  "/session/evaluate",
  evaluateSession
);



router.post(
  "/next-action/execute",
  executeNextLearningAction
);

router.post(
  "/content/youtube",
  addYouTubeContent
);

router.get(
  "/content",
  getUserLearningContent
);

router.get(
  "/content/:contentId",
  getLearningContent
);

router.post(
  "/content/:contentId/question",
  askContentQuestion
);

router.post(
  "/content/:contentId/reindex",
  reindexContent
);

module.exports = router;
