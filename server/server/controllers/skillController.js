const pdf = require("pdf-parse")
const mammoth = require("mammoth")

const SKILLS_DB = [
  "python",
  "java",
  "javascript",
  "react",
  "node.js",
  "mongodb",
  "mysql",
  "sql",
  "html",
  "css",
  "git",
  "github",
  "aws",
  "docker",
  "kubernetes",
  "machine learning",
  "deep learning",
  "artificial intelligence",
  "tensorflow",
  "pytorch",
  "express",
  "c++",

  // QA Skills
  "qa",
  "quality assurance",
  "testing",
  "manual testing",
  "automation testing",
  "test cases",
  "test scripts",
  "bug tracking",
  "jira",
  "documentation",
  "selenium",
  "postman",

]

const extractSkills = async (req, res) => {

  try {

    if (!req.file) {
      return res.status(400).json({
        message: "Resume file required",
      })
    }

    let text = ""

    if (
      req.file.mimetype ===
      "application/pdf"
    ) {

      const pdfData =
        await pdf(req.file.buffer)

      text = pdfData.text

    }

    else if (
      req.file.mimetype.includes(
        "wordprocessingml"
      )
    ) {

      const docData =
        await mammoth.extractRawText({
          buffer: req.file.buffer,
        })

      text = docData.value

    }

    else if (
      req.file.mimetype === "text/plain"
    ) {

      text = req.file.buffer.toString("utf8");

    }

    else {

      return res.status(400).json({
        message:
          "Only PDF, DOCX, and TXT files are supported",
      })

    }

    text = text.toLowerCase()

   const foundSkills =
  SKILLS_DB.filter(skill => {

    const regex =
      new RegExp(
        `\\b${skill.replace(/\+/g,"\\+")}\\b`,
        "i"
      )

    return regex.test(text)

  })

    res.status(200).json({
      skills: foundSkills,
    })

  }

  catch (error) {

    console.error(error)

    res.status(500).json({
      message:
        "Skill extraction failed",
    })

  }

}

const getSkillProgress = async (req, res) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const {
      learningProgressService,
    } = require("../services/learning/learningProgress.service");
    const {
      practiceService,
    } = require("../services/practice/practice.service");
    const Profile = require("../models/Profile");

    // Fetch learning progress (source of truth in MongoDB)
    const progressData = await learningProgressService.getProgress({ userId });

    // Fetch practice stats safely
    let practiceStats = null;
    try {
      practiceStats = await practiceService.getPerformance(userId);
    } catch (_) {}

    // Fetch profile safely
    let profile = null;
    try {
      profile = await Profile.findOne({ userId }).lean();
    } catch (_) {}

    // Parse profile skills into array of strings
    const rawProfileSkills = Array.isArray(profile?.skills)
      ? profile.skills
      : typeof profile?.skills === "string"
      ? profile.skills.split(",").map((s) => s.trim()).filter(Boolean)
      : [];

    const quizAccuracy = practiceStats?.accuracy ?? null;
    const quizSessions =
      practiceStats?.sessions ??
      practiceStats?.totalSessions ??
      practiceStats?.attempts ??
      0;

    const totalMilestones = progressData.skills?.length || 0;
    const completedMilestones = progressData.completedSkills || 0;
    const milestonePct =
      totalMilestones > 0
        ? Math.round((completedMilestones / totalMilestones) * 100)
        : 0;

    return res.status(200).json({
      success: true,
      data: {
        skills: progressData.skills || [],
        milestones: progressData.skills || [],
        summary: {
          verifiedSkillsCount:
            rawProfileSkills.length || progressData.skills?.length || 0,
          planCompletionPct: milestonePct,
          completedMilestones,
          totalMilestones,
          quizAccuracy,
          quizSessions,
          overallProgress: progressData.overallProgress || 0,
          masteredSkills: progressData.masteredSkills || 0,
          totalLearningHours: progressData.totalLearningHours || 0,
        },
        targetRole: progressData.targetRole || profile?.careerGoal || null,
        practiceStats: practiceStats || {
          available: false,
          sessions: 0,
          accuracy: null,
        },
        profile: {
          skills: rawProfileSkills,
          careerGoal: profile?.careerGoal || null,
        },
      },
    });
  } catch (error) {
    console.error("GET SKILL PROGRESS ERROR:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to retrieve skill progress.",
    });
  }
};

module.exports = {
  extractSkills,
  getSkillProgress,
}