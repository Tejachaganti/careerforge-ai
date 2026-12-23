"use strict";

const {
  practiceQuestionService,
} = require("../practice/practiceQuestion.service");

const {
  practiceService,
} = require("../practice/practice.service");

const {
  learningProgressService,
} = require("./learningProgress.service");


function normalizePracticeDifficulty(level) {
  const value =
    String(level || "medium")
      .toLowerCase()
      .trim();

  const mapping = {
    beginner: "easy",
    foundation: "easy",
    intermediate: "medium",
    advanced: "hard",
    easy: "easy",
    medium: "medium",
    hard: "hard",
  };

  return mapping[value] || "medium";
}


class LearningPracticeService {
  constructor({
    questionService = practiceQuestionService,
    practice = practiceService,
  } = {}) {
    this.questionService = questionService;
    this.practice = practice;
  }


  async createPracticeSession({
    userId,
    skill,
    level = "medium",
    count = 5,
    careerGoal = null,
    skills = [],
  } = {}) {
    if (!userId) {
      throw new Error("userId is required.");
    }

    if (!skill) {
      throw new Error("skill is required.");
    }

    const normalizedSkills =
      Array.isArray(skills)
        ? skills
        : [];

    const difficulty =
      normalizePracticeDifficulty(level);

    const generated =
      await this.questionService.generate({
        userId,
        type: "technical",
        topic: skill,
        difficulty,
        count,
        careerGoal,
        skills:
          normalizedSkills.length
            ? normalizedSkills
            : [skill],
      });

    const session =
      await this.practice.createSession({
        userId,
        type: generated.type,
        topic: generated.topic,
        difficulty: generated.difficulty,
        questions: generated.questions,
      });

    return {
      sessionId:
        session.sessionId,

      skill,

      type:
        session.type,

      topic:
        session.topic,

      difficulty:
        session.difficulty,

      totalQuestions:
        session.totalQuestions,

      status:
        session.status,

      questions:
        session.questions,
    };
  }


  async submitPracticeSession({
    userId,
    sessionId,
    skill,
    answers = [],
  } = {}) {
    if (!userId) {
      throw new Error("userId is required.");
    }

    if (!sessionId) {
      throw new Error("sessionId is required.");
    }

    if (!skill) {
      throw new Error("skill is required.");
    }

    if (!Array.isArray(answers)) {
      throw new Error("answers must be an array.");
    }

    const result =
      await this.practice.submit({
        userId,
        sessionId,
        answers,
      });

    const progress =
      await learningProgressService.updateSkillProgress({
        userId,
        skill,
        practiceScore: result.score,
        practiceCompletedIncrement: 1,
      });

    return {
        
      practice: result,
      progress,
    };
  }
}


module.exports = {
  LearningPracticeService,

  learningPracticeService:
    new LearningPracticeService(),
};