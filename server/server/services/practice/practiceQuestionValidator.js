"use strict";

const FORBIDDEN_PHRASES = [
  "explain an important",
  "correct explanation of",
  "an unrelated concept",
  "an incorrect implementation",
  "an unrelated technology",
  "mock question",
  "practice question 1:",
  "practice question 2:",
  "practice question 3:",
  "practice question 4:",
  "practice question 5:",
  "sample option",
  "dummy answer",
];

function validateQuestion(question, context = {}) {
  if (!question || typeof question !== "object") {
    return { valid: false, reason: "Question is not an object" };
  }

  const questionText = String(question.question || "").trim();
  if (questionText.length < 10) {
    return { valid: false, reason: "Question text is too short" };
  }

  const lowerQuestion = questionText.toLowerCase();
  for (const phrase of FORBIDDEN_PHRASES) {
    if (lowerQuestion.includes(phrase)) {
      return {
        valid: false,
        reason: `Question contains placeholder template phrase: "${phrase}"`,
      };
    }
  }

  const options = Array.isArray(question.options)
    ? question.options.map((opt) => String(opt || "").trim()).filter(Boolean)
    : [];

  if (options.length !== 4) {
    return {
      valid: false,
      reason: `Question must have exactly 4 options, got ${options.length}`,
    };
  }

  const uniqueOptions = new Set(options.map((o) => o.toLowerCase()));
  if (uniqueOptions.size !== 4) {
    return { valid: false, reason: "Options contain duplicates" };
  }

  for (const opt of options) {
    const lowerOpt = opt.toLowerCase();
    for (const phrase of FORBIDDEN_PHRASES) {
      if (lowerOpt.includes(phrase)) {
        return {
          valid: false,
          reason: `Option contains placeholder phrase: "${phrase}"`,
        };
      }
    }
  }

  const correctAnswer = String(question.correctAnswer || "").trim();
  if (!correctAnswer) {
    return { valid: false, reason: "Missing correctAnswer" };
  }

  const answerMatchesOption = options.some(
    (opt) => opt === correctAnswer || opt.toLowerCase() === correctAnswer.toLowerCase()
  );
  if (!answerMatchesOption) {
    return {
      valid: false,
      reason: `correctAnswer "${correctAnswer}" is not present in options`,
    };
  }

  const explanation = String(question.explanation || "").trim();
  if (explanation.length < 10) {
    return { valid: false, reason: "Explanation is missing or too short" };
  }

  for (const phrase of FORBIDDEN_PHRASES) {
    if (explanation.toLowerCase().includes(phrase)) {
      return {
        valid: false,
        reason: `Explanation contains placeholder phrase: "${phrase}"`,
      };
    }
  }

  let optionExplanations;
  if (
    question.optionExplanations !== undefined &&
    Object.keys(question.optionExplanations || {}).length > 0
  ) {
    if (
      !question.optionExplanations ||
      typeof question.optionExplanations !== "object" ||
      Array.isArray(question.optionExplanations)
    ) {
      return {
        valid: false,
        reason: "optionExplanations must be an object when provided",
      };
    }
    optionExplanations = {};
    for (const option of options) {
      if (option.toLowerCase() === correctAnswer.toLowerCase()) continue;
      const key = Object.keys(question.optionExplanations).find(
        (candidate) => candidate.toLowerCase() === option.toLowerCase()
      );
      const detail = key ? String(question.optionExplanations[key] || "").trim() : "";
      if (detail.length < 10) {
        return {
          valid: false,
          reason: `Missing meaningful explanation for incorrect option: ${option}`,
        };
      }
      optionExplanations[option] = detail;
    }
  }

  const concept =
    typeof question.concept === "string"
      ? question.concept.trim().slice(0, 100)
      : undefined;

  if (context.topic) {
    const topic = context.topic.toLowerCase();
    if (topic === "number series" && !/\d+/.test(questionText)) {
      return {
        valid: false,
        reason: "Number series question must contain numerical sequence data",
      };
    }
  }

  return {
    valid: true,
    question: {
      ...question,
      question: questionText,
      options,
      correctAnswer,
      explanation,
      ...(optionExplanations ? { optionExplanations } : {}),
      ...(concept ? { concept } : {}),
    },
  };
}

module.exports = {
  validateQuestion,
  FORBIDDEN_PHRASES,
};
