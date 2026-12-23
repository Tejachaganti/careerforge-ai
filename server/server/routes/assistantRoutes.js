"use strict";

const router = require("express").Router();
const { protect } = require("../middleware/authMiddleware");
const controller = require("../controllers/assistantController");

router.use(protect);
router.post("/messages", controller.ask);
router.post("/ask", controller.ask);
router.get("/sessions", controller.history);
router.patch("/sessions/:sessionId/attachment", controller.setAttachment);
router.delete("/sessions/:sessionId", controller.remove);
module.exports = router;
