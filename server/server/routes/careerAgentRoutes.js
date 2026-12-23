"use strict";

const express = require("express");

const {
  getCareerAgentState,
  getCommandCenterSnapshot,
  planAction,
  listActions,
  getAction,
  approveAction,
  rejectAction,
  executeAction,
  verifyAction,
  getSettings,
  updateSettings,
} = require("../controllers/careerAgentController");

const {
  protect,
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.get(
  "/",
  getCareerAgentState
);

router.get(
  "/command-center",
  getCommandCenterSnapshot
);

router.get("/settings", getSettings);
router.put("/settings", updateSettings);

router.post("/actions", planAction);
router.get("/actions", listActions);
router.get("/actions/:id", getAction);
router.post("/actions/:id/approve", approveAction);
router.post("/actions/:id/reject", rejectAction);
router.post("/actions/:id/execute", executeAction);
router.post("/actions/:id/verify", verifyAction);

module.exports = router;
