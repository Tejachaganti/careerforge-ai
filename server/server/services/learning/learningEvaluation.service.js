"use strict";

function normalizeAnswer(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/g, "");
}

function compactAnswer(value) {
  return normalizeAnswer(value)
    .replace(/[`'"]/g, "")
    .replace(/[(),:;]/g, "");
}

function answersMatch(
  submitted,
  expected,
  options = []
) {
  const submittedNormalized =
    compactAnswer(submitted);

  const expectedNormalized =
    compactAnswer(expected);

  if (
    !submittedNormalized ||
    !expectedNormalized
  ) {
    return false;
  }

  // Exact match
  if (
    submittedNormalized ===
    expectedNormalized
  ) {
    return true;
  }

  /*
   * If the submitted answer is one of the
   * available options, compare that option
   * against the AI-generated correct answer.
   */
  if (Array.isArray(options)) {
    const matchingOption =
      options.find(
        (option) =>
          compactAnswer(option) ===
          submittedNormalized
      );

    if (matchingOption) {
      const optionNormalized =
        compactAnswer(matchingOption);

      /*
       * The AI answer may be longer than
       * the selected option.
       *
       * Example:
       *
       * option:
       * "Copies an existing repository"
       *
       * answer:
       * "Copies an existing Git repository"
       */
      if (
        expectedNormalized.includes(
          optionNormalized
        ) ||
        optionNormalized.includes(
          expectedNormalized
        )
      ) {
        return true;
      }

      /*
       * Compare meaningful words.
       */
      const optionWords =
        new Set(
          optionNormalized
            .split(" ")
            .filter(
              (word) => word.length >= 3
            )
        );

      const expectedWords =
        new Set(
          expectedNormalized
            .split(" ")
            .filter(
              (word) => word.length >= 3
            )
        );

      if (
        optionWords.size > 0 &&
        expectedWords.size > 0
      ) {
        const commonWords =
          [...optionWords].filter(
            (word) =>
              expectedWords.has(word)
          ).length;

        const similarity =
          commonWords /
          Math.max(
            optionWords.size,
            expectedWords.size
          );

        if (similarity >= 0.6) {
          return true;
        }
      }
    }
  }

  return false;
}

class LearningEvaluationService {
  evaluateQuiz({
    quiz = [],
    answers = [],
  } = {}) {
    if (
      !Array.isArray(quiz) ||
      quiz.length === 0
    ) {
      throw new Error(
        "Quiz is required."
      );
    }

    if (!Array.isArray(answers)) {
      throw new Error(
        "Answers must be an array."
      );
    }

    const normalizedAnswers =
      new Map(
        answers.map((item) => {
          const raw =
            item?.selectedOption !== undefined && item?.selectedOption !== null
              ? item.selectedOption
              : item?.answer;
          return [
            Number(item?.questionIndex ?? item?.index ?? 0),
            String(raw || "").trim(),
          ];
        })
      );

    let correct = 0;

    const results =
      quiz.map(
        (question, index) => {
          const submitted =
            normalizedAnswers.get(
              index
            ) || "";

          const expected =
            String(
              question.answer || question.correctAnswer || ""
            ).trim();

          const isCorrect =
            answersMatch(
              submitted,
              expected,
              question.options
            );

          if (isCorrect) {
            correct += 1;
          }

          return {
            questionIndex: index,

            question:
              question.question,

            submittedAnswer:
              submitted || null,

            correctAnswer:
              question.answer || question.correctAnswer,

            correct: isCorrect,

            explanation:
              question.explanation ||
              "",
          };
        }
      );

    const total =
      quiz.length;

    const score =
      Math.round(
        (correct / total) * 100
      );

    let mastery;

    if (score >= 90) {
      mastery = "mastered";
    } else if (score >= 70) {
      mastery = "developing";
    } else {
      mastery = "needs_practice";
    }

    return {
      score,
      correct,
      total,
      mastery,
      results,
    };
  }
}

module.exports = {
  LearningEvaluationService,

  learningEvaluationService:
    new LearningEvaluationService(),
};