const express = require("express")

const {
  analyzeResume,
  askAI,
  getHistory,
  clearHistory,
} = require(
  "../controllers/aiController"
)
const {
  generateQuestions,
  listSavedBanks,
  getSavedBank,
} = require("../controllers/questionBankController")
const {
  protect,
} = require("../middleware/authMiddleware")
const AI = require("../ai")

const { resumeUpload, handleResumeUploadError } = require("../middleware/resumeUpload")

const router = express.Router()

router.use(protect)

router.post(
  "/ask",
  askAI
)

router.post(
  "/question-bank/generate",
  generateQuestions
)

router.get(
  "/question-bank/saved",
  listSavedBanks
)

router.get(
  "/question-bank/session/:sessionId",
  getSavedBank
)

router.get(
  "/history",
  getHistory
)

router.delete(
  "/history",
  clearHistory
)

router.post(
  "/resume/analyze",
  resumeUpload,
  handleResumeUploadError,
  analyzeResume
)
router.get("/test", async (req, res) => {
  try {
    // Configuration/initialization health only: this endpoint never calls a paid model.
    res.json({ success: true, data: await AI.health() })
  } catch (error) {
    res.status(503).json({ success: false, code: error.code || "AI_NOT_CONFIGURED", message: error.message })
  }
})
module.exports = router
