const Profile = require("../models/Profile");
const { careerEvidenceService } = require("../services/career/careerEvidence.service");

const getProfile = async (req, res) => {
  try {
    const profile = await Profile.findOne({
      userId: req.user._id,
    });

    res.json(profile);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

const ALLOWED_PROFILE_FIELDS = [
  "fullName",
  "email",
  "phone",
  "location",
  "linkedin",
  "github",
  "portfolio",
  "skills",
  "careerGoal",
  "targetRole",
  "profileImage",
];

function sanitizeProfilePayload(body) {
  const source = body && typeof body === "object" ? body : {};
  const payload = {};
  for (const field of ALLOWED_PROFILE_FIELDS) {
    if (source[field] !== undefined) {
      if (field === "skills" && Array.isArray(source[field])) {
        payload[field] = source[field].map((s) => String(s || "").trim()).filter(Boolean).join(", ");
      } else if (typeof source[field] === "string") {
        payload[field] = source[field].trim();
      }
    }
  }
  return payload;
}

const saveProfile = async (req, res) => {
  try {
    const payload = sanitizeProfilePayload(req.body);

    const profile = await Profile.findOneAndUpdate(
      { userId: req.user._id },
      {
        $set: {
          ...payload,
          userId: req.user._id,
        },
      },
      {
        upsert: true,
        new: true,
        runValidators: true,
      }
    );

    res.json(profile);
  } catch (error) {
    console.error("PROFILE SAVE ERROR:", error);

    res.status(500).json({
      message: error.message,
    });
  }
};

const getCareerEvidence = async (req, res) => {
  try {
    const evidence = await careerEvidenceService.getEvidenceGraph(req.user._id);
    res.json({
      success: true,
      data: evidence,
    });
  } catch (error) {
    console.error("GET CAREER EVIDENCE ERROR:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to retrieve career evidence graph.",
    });
  }
};

const compareCareerEvidence = async (req, res) => {
  try {
    const jobRequirements = req.body.jobRequirements || req.body;
    const comparison = await careerEvidenceService.compareWithJob(req.user._id, jobRequirements);
    res.json({
      success: true,
      data: comparison,
    });
  } catch (error) {
    console.error("COMPARE CAREER EVIDENCE ERROR:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to compare profile evidence with job.",
    });
  }
};

module.exports = {
  getProfile,
  saveProfile,
  getCareerEvidence,
  compareCareerEvidence,
};