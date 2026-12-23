const express = require("express");

const {
  getProfile,
  saveProfile,
  getCareerEvidence,
  compareCareerEvidence,
} = require("../controllers/profileController");

const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.get("/", getProfile);
router.put("/", saveProfile);
router.get("/evidence", getCareerEvidence);
router.post("/evidence/compare", compareCareerEvidence);

module.exports = router;
