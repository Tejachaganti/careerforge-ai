"use strict";

const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { analyze, getLatest } = require("../controllers/githubController");

const router = express.Router();

router.use(protect);

router.post("/analyze", analyze);
router.get("/latest", getLatest);
router.get("/", getLatest);

module.exports = router;

