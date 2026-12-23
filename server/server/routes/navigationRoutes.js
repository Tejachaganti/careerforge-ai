"use strict";

const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const controller = require("../controllers/navigationController");

const router = express.Router();

router.use(protect);

router.get("/preferences", controller.getPreferences);
router.put("/preferences", controller.updatePreferences);
router.post("/preferences/reset", controller.resetPreferences);

module.exports = router;

