"use strict";

const express = require("express");

const {
  protect,
} = require("../middleware/authMiddleware");

const {
  buildLearningContext,
  generateDynamicTopic,
  recordDynamicKnowledgeCheck,
  listTutorConversations,
  getTutorConversation,
  createTutorConversation,
  sendTutorMessage,
  createTutorActivity,
  listStructuredLearning,
  getStructuredLearning,
  generateLearningPath,
  generateStructuredCourse,
  enrollCatalogCourse,
  enrollCatalogPath,
  enrollStructuredLearning,
  completeStructuredLesson,
  assessStructuredCourse,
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

router.get("/conversation", listTutorConversations);
router.post("/conversation", createTutorConversation);
router.get("/conversation/:sessionId", getTutorConversation);
router.post("/conversation/:sessionId/message", sendTutorMessage);
router.post("/conversation/:sessionId/activity", createTutorActivity);

router.get("/structured", listStructuredLearning);
router.post("/structured/path/generate", generateLearningPath);
router.post("/structured/course/generate", generateStructuredCourse);
router.post("/structured/enroll/catalog", enrollCatalogCourse);
router.post("/structured/enroll/path-catalog", enrollCatalogPath);
router.get("/structured/:sessionId", getStructuredLearning);
router.post("/structured/:sessionId/enroll", enrollStructuredLearning);
router.post("/structured/:sessionId/lesson/complete", completeStructuredLesson);
router.post("/structured/:sessionId/assessment", assessStructuredCourse);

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
