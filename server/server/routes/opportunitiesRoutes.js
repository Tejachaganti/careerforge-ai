"use strict";

const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { aiLimiter, verificationLimiter } = require("../middleware/rateLimiters");
const controller = require("../controllers/opportunitiesController");

const router = express.Router();

router.use(protect);

router.get("/search", controller.searchOpportunities);
router.get("/employers", controller.listOfficialEmployers);
router.get("/intelligence", controller.getIntelligence);
router.get("/jobs/:jobId", controller.getOpportunityDetail);
router.post("/verify", verificationLimiter, controller.verifyOpportunity);
router.post("/verify-url", verificationLimiter, controller.verifyExternalUrl);
router.post("/agent/run", aiLimiter, controller.runAgentSweep);

module.exports = router;
