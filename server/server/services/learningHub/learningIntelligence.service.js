"use strict";

const LearningSession = require("../../models/LearningSession");
const LearningProgress = require("../../models/LearningProgress");
const LibraryResource = require("../../models/learning/LibraryResource");
const LibraryCollection = require("../../models/learning/LibraryCollection");
const { careerContextService } = require("../career/careerContext.service");
const { learningProgressService } = require("../learning/learningProgress.service");
const { normalizeCanonicalSkill } = require("../../utils/canonicalSkill");
const { isModelReady } = require("./learningSafety");

const DEFAULT_SUGGESTED_TOPICS = [
  { label: "Python from Basics", prompt: "Teach me Python from the basics", level: "beginner", category: "Programming" },
  { label: "RAG Internals", prompt: "Explain how RAG works internally", level: "intermediate", category: "AI & ML" },
  { label: "React Hooks", prompt: "Teach me React hooks with practical examples", level: "intermediate", category: "Frontend" },
  { label: "Database Indexing", prompt: "Explain database indexing with diagrams", level: "intermediate", category: "Databases" },
  { label: "System Design", prompt: "Help me understand system design", level: "intermediate", category: "Architecture" },
  { label: "Transformer Architecture", prompt: "Explain transformer architecture", level: "intermediate", category: "AI & ML" },
  { label: "Production Node.js API", prompt: "Help me build a production-ready Node.js API", level: "intermediate", category: "Backend" },
  { label: "English Communication", prompt: "Teach me English communication", level: "beginner", category: "Communication" },
];

function summarizeTopicStage(skillEntry = {}) {
  const stage = skillEntry.evidenceStage || "none";
  const quiz = skillEntry.quizScore;
  const practice = skillEntry.practiceScore;
  if (stage === "knowledge_demonstrated" || ((quiz >= 75 || practice >= 75) && skillEntry.practiceCompleted > 0)) {
    return "knowledge_demonstrated";
  }
  if (stage === "assessment_completed" || quiz !== null) {
    return "assessment_completed";
  }
  if (stage === "exercise_attempted" || (skillEntry.practiceCompleted || 0) > 0) {
    return "exercise_attempted";
  }
  if (stage === "studied" || Number(skillEntry.progress || 0) >= 35) {
    return "studied";
  }
  if (stage === "opened" || Number(skillEntry.lessonsOpened || 0) > 0 || Number(skillEntry.progress || 0) > 0) {
    return "opened";
  }
  return "none";
}

class LearningIntelligenceService {
  constructor({
    sessionModel = LearningSession,
    progressModel = LearningProgress,
    resourceModel = LibraryResource,
    collectionModel = LibraryCollection,
    careerService = careerContextService,
    progressService = learningProgressService,
  } = {}) {
    this.sessionModel = sessionModel;
    this.progressModel = progressModel;
    this.resourceModel = resourceModel;
    this.collectionModel = collectionModel;
    this.careerService = careerService;
    this.progressService = progressService;
  }

  async getOverview({ userId } = {}) {
    if (!userId) throw new Error("userId is required.");

    const [
      conversations,
      skillProgressSummary,
      libraryDocs,
      collections,
      careerContext,
    ] = await Promise.all([
      this.sessionModel && isModelReady(this.sessionModel)
        ? this.sessionModel
            .find({ userId, conversationMode: true })
            .sort({ updatedAt: -1, createdAt: -1 })
            .limit(15)
            .lean()
            .catch(() => [])
        : [],
      this.progressService && typeof this.progressService.getProgress === "function"
        ? this.progressService.getProgress(userId).catch(() => null)
        : null,
      this.resourceModel && isModelReady(this.resourceModel)
        ? this.resourceModel.find({ userId }).sort({ updatedAt: -1 }).limit(30).lean().catch(() => [])
        : [],
      this.collectionModel && isModelReady(this.collectionModel)
        ? this.collectionModel.find({ userId }).sort({ createdAt: -1 }).limit(20).lean().catch(() => [])
        : [],
      this.careerService && typeof this.careerService.getContext === "function"
        ? this.careerService.getContext(userId).catch(() => null)
        : null,
    ]);

    const recentConversations = (conversations || []).map((c) => {
      const msgs = Array.isArray(c.conversationMessages) ? c.conversationMessages : [];
      const last = msgs[msgs.length - 1];
      return {
        sessionId: c.sessionId,
        topic: c.title || c.skill || "Learning Session",
        skill: c.skill,
        level: c.level || "beginner",
        evidenceStage: c.evidenceStage || (msgs.length > 0 ? "opened" : "none"),
        messageCount: msgs.length,
        quizCompleted: Boolean(c.quizCompleted),
        quizScore: c.quizScore ?? null,
        preview: last?.content
          ? String(last.content)
              .replace(/[#*`>|_~]+/g, " ")
              .replace(/\s+/g, " ")
              .trim()
              .slice(0, 140)
          : "New session",
        updatedAt: c.updatedAt || c.createdAt,
      };
    });

    const skillsList = Array.isArray(skillProgressSummary?.skills) ? skillProgressSummary.skills : [];
    const topicsBreakdown = skillsList.map((s) => {
      const canonical = normalizeCanonicalSkill(s.displayName || s.skill);
      const stage = summarizeTopicStage(s);
      return {
        skill: canonical.display || s.displayName || s.skill,
        stage,
        progress: Number(s.progress || 0),
        masteryScore: stage === "knowledge_demonstrated" ? Number(s.masteryScore || 0) : null,
        quizScore: s.quizScore ?? null,
        practiceScore: s.practiceScore ?? null,
        lessonsOpened: Number(s.lessonsOpened || 0),
        exercisesAttempted: Number(s.exercisesAttempted || s.practiceCompleted || 0),
        weakConcepts: Array.isArray(s.weakConcepts) ? s.weakConcepts : [],
        recurringMistakes: Array.isArray(s.recurringMistakes) ? s.recurringMistakes : [],
        revisionNeeded: Boolean(s.revisionNeeded || (s.quizScore !== null && s.quizScore < 70)),
        lastStudiedAt: s.lastStudiedAt || null,
      };
    });

    const openedTopics = topicsBreakdown.filter((t) => t.stage === "opened");
    const studiedTopics = topicsBreakdown.filter((t) => t.stage === "studied");
    const practicedTopics = topicsBreakdown.filter(
      (t) => t.stage === "exercise_attempted" || t.stage === "assessment_completed"
    );
    const demonstratedTopics = topicsBreakdown.filter((t) => t.stage === "knowledge_demonstrated");

    const weakConcepts = [];
    const recurringMistakes = [];
    const revisionNeeded = [];
    for (const topic of topicsBreakdown) {
      for (const wc of topic.weakConcepts) {
        if (wc && !weakConcepts.includes(wc)) weakConcepts.push(wc);
      }
      for (const rm of topic.recurringMistakes) {
        if (rm && !recurringMistakes.includes(rm)) recurringMistakes.push(rm);
      }
      if (topic.revisionNeeded) {
        revisionNeeded.push({
          topic: topic.skill,
          reason:
            topic.quizScore !== null && topic.quizScore < 70
              ? `Recent quiz score was ${topic.quizScore}% — review mistakes and re-verify.`
              : "Flagged for spaced revision.",
        });
      }
    }

    // Build honest next-step recommendations grounded in real evidence (or gap signals)
    const recommendations = [];
    if (revisionNeeded.length > 0) {
      recommendations.push({
        title: `Revise ${revisionNeeded[0].topic}`,
        prompt: `Help me review weak concepts in ${revisionNeeded[0].topic} with a short quiz`,
        reason: revisionNeeded[0].reason,
        kind: "revision",
      });
    } else if (studiedTopics.length > 0) {
      recommendations.push({
        title: `Verify ${studiedTopics[0].skill} with an Exercise`,
        prompt: `Give me an interactive practice exercise and knowledge check for ${studiedTopics[0].skill}`,
        reason: `You studied ${studiedTopics[0].skill}, but have not completed a knowledge check yet.`,
        kind: "verify_understanding",
      });
    }

    const gapSkills = Array.isArray(careerContext?.skillGap?.gaps)
      ? careerContext.skillGap.gaps.slice(0, 3)
      : [];
    for (const gap of gapSkills) {
      const gapName = gap?.skill || gap;
      if (gapName) {
        recommendations.push({
          title: `Learn ${gapName}`,
          prompt: `Teach me ${gapName} from core concepts with practical examples`,
          reason: gap?.reason || "Identified as a skill opportunity from your career goals.",
          kind: "career_aligned",
        });
      }
    }

    const libraryStats = {
      totalSaved: (libraryDocs || []).length,
      favoritesCount: (libraryDocs || []).filter((d) => Boolean(d.isFavorite)).length,
      collectionsCount: (collections || []).length,
      recentSaved: (libraryDocs || []).slice(0, 4).map((d) => ({
        resourceId: d.resourceId,
        title: d.title,
        type: d.type,
        topic: d.topic,
        updatedAt: d.updatedAt,
      })),
    };

    const suggestedPrompts = [...DEFAULT_SUGGESTED_TOPICS];
    if (gapSkills[0]?.skill) {
      suggestedPrompts.unshift({
        label: gapSkills[0].skill,
        prompt: `Teach me ${gapSkills[0].skill} with step-by-step examples and a knowledge check`,
        level: "beginner",
        category: "Recommended",
      });
    }

    return {
      recentConversations: recentConversations.slice(0, 8),
      recentTopics: topicsBreakdown.slice(0, 8),
      libraryStats,
      intelligence: {
        topicsStudiedCount: topicsBreakdown.length,
        sessionsCount: recentConversations.length,
        openedCount: openedTopics.length,
        studiedCount: studiedTopics.length,
        exercisesAttemptedCount: practicedTopics.length,
        demonstratedCount: demonstratedTopics.length,
        hasDemonstratedMastery: demonstratedTopics.length > 0,
        weakConcepts: weakConcepts.slice(0, 8),
        recurringMistakes: recurringMistakes.slice(0, 8),
        revisionNeeded: revisionNeeded.slice(0, 5),
        topics: topicsBreakdown,
        recommendations: recommendations.slice(0, 4),
        evidenceNotice:
          demonstratedTopics.length > 0
            ? "Mastery is credited only after verified quiz or exercise performance."
            : "Opening or reading lessons logs study activity only. Complete quizzes or exercises to demonstrate mastery.",
      },
      suggestedTopics: suggestedPrompts.slice(0, 8),
    };
  }
}

module.exports = {
  LearningIntelligenceService,
  learningIntelligenceService: new LearningIntelligenceService(),
  DEFAULT_SUGGESTED_TOPICS,
  summarizeTopicStage,
};
