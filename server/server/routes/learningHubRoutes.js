"use strict";

const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { aiLimiter } = require("../middleware/rateLimiters");
const controller = require("../controllers/learningHubController");

const router = express.Router();

router.use(protect);

router.get("/overview", controller.getOverview);

router.post("/studio/ask", aiLimiter, controller.askStudio);
router.post("/studio/visual", aiLimiter, controller.generateVisual);
router.post("/studio/activity/generate", aiLimiter, controller.generateActivity);
router.post("/studio/activity/submit", aiLimiter, controller.submitActivity);

router.post("/discover", controller.discoverResources);

router.get("/library", controller.listLibraryResources);
router.get("/library/:resourceId", controller.getLibraryResource);
router.post("/library", controller.saveLibraryResource);
router.patch("/library/:resourceId", controller.updateLibraryResource);
router.delete("/library/:resourceId", controller.deleteLibraryResource);

router.get("/collections", controller.listCollections);
router.post("/collections", controller.createCollection);
router.delete("/collections/:collectionId", controller.deleteCollection);

module.exports = router;
