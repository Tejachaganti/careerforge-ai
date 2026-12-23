"use strict";

const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { aiLimiter } = require("../middleware/rateLimiters");
const { analyze, getLatest } = require("../controllers/portfolioController");

const router = express.Router();

router.use(protect);

router.post("/analyze", aiLimiter, analyze);
router.get("/latest", getLatest);
router.get("/", getLatest);

module.exports = router;

