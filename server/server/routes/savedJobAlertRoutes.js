"use strict";

const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const controller = require("../controllers/savedJobAlertController");

const router = express.Router();
router.use(protect);
router.get("/", controller.list);
router.post("/", controller.create);
router.put("/:id", controller.update);
router.patch("/:id/pause", controller.pause);
router.patch("/:id/resume", controller.resume);
router.delete("/:id", controller.remove);

module.exports = router;
