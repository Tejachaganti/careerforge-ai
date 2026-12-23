"use strict";

const express = require("express");

const {
  searchJobs,
} = require("../controllers/jobSearchController");

const {
  rankedJobs,
} = require("../controllers/jobRankingController");

const {
  protect,
} = require("../middleware/authMiddleware");

const router =
  express.Router();

router.use(protect);


/*
 * Basic job search
 */
router.get(
  "/search",
  searchJobs
);


/*
 * Personalized ranked job search
 */
router.get(
  "/search/ranked",
  rankedJobs
);


module.exports = router;
