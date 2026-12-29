"use strict";

const DIFFICULTIES = ["easy", "medium", "hard"];
const VALID_PRACTICE_TYPES = new Set([
  "technical",
  "aptitude",
  "verbal",
  "logical_reasoning",
  "coding",
]);
const ADAPTIVE_MIN_ANSWERS = 5;
const ADAPTIVE_MIN_SESSIONS = 2;

function computeEvidenceConfidence(answered = 0, sessions = 0) {
  if (answered >= 10 && sessions >= 2) return "verified";
  if (answered >= ADAPTIVE_MIN_ANSWERS && sessions >= ADAPTIVE_MIN_SESSIONS) return "developing";
  return "insufficient";
}

function evaluateMidSessionAdjustment({
  historicalAdaptation = null,
  session = null,
  currentDifficulty = "medium",
} = {}) {
  const safeDifficulty = DIFFICULTIES.includes(currentDifficulty)
    ? currentDifficulty
    : (DIFFICULTIES.includes(session?.currentDifficulty) ? session.currentDifficulty : (session?.difficulty || "medium"));
  const alreadyAdjusted = Boolean(
    Array.isArray(session?.adaptiveHistory) &&
    session.adaptiveHistory.some((entry) => Boolean(entry?.difficultyChanged))
  );

  const answers = Array.isArray(session?.answers) ? session.answers : [];
  const questionMap = new Map(
    (session?.questions || []).map((q) => [String(q.questionId), q])
  );

  const answeredEntries = answers
    .filter((a) => a && (a.selectedOption || a.answer || typeof a.correct === "boolean"))
    .map((a) => {
      const q = questionMap.get(String(a.questionId));
      return {
        questionId: String(a.questionId),
        correct: Boolean(a.correct),
        difficulty: DIFFICULTIES.includes(q?.difficulty) ? q.difficulty : safeDifficulty,
        concept: q?.concept || q?.skill || q?.topic || session?.topic || "Core concepts",
      };
    });

  const missedConceptsMap = new Map();
  for (const item of answeredEntries) {
    if (!item.correct && item.concept) {
      missedConceptsMap.set(item.concept, (missedConceptsMap.get(item.concept) || 0) + 1);
    }
  }
  const targetWeakConcepts = [...missedConceptsMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([concept]) => concept);

  const entriesAtCurrent = answeredEntries.filter((e) => e.difficulty === safeDifficulty);
  const answeredAtCurrent = entriesAtCurrent.length;
  const correctAtCurrent = entriesAtCurrent.filter((e) => e.correct).length;
  const incorrectAtCurrent = answeredAtCurrent - correctAtCurrent;
  const sessionAccuracyAtCurrent = answeredAtCurrent > 0
    ? Math.round((correctAtCurrent / answeredAtCurrent) * 100)
    : null;

  const historicalAnswered = Number(historicalAdaptation?.answered || 0);
  const historicalSessions = Number(historicalAdaptation?.sessions || 0);
  const cumulativeAnswered = historicalAnswered + answeredAtCurrent;
  const totalSessionsEstimate = historicalSessions + (answeredAtCurrent > 0 ? 1 : 0);

  if (alreadyAdjusted) {
    return {
      shouldAdjust: false,
      fromDifficulty: safeDifficulty,
      toDifficulty: safeDifficulty,
      targetWeakConcepts,
      reason: `Holding ${safeDifficulty} difficulty for the rest of this session after a prior adjustment to prevent oscillation.`,
    };
  }

  if (answeredAtCurrent < 3) {
    return {
      shouldAdjust: false,
      fromDifficulty: safeDifficulty,
      toDifficulty: safeDifficulty,
      targetWeakConcepts,
      reason: `Recorded ${answeredAtCurrent}/3 in-session checkpoints at ${safeDifficulty} difficulty. Keeping difficulty steady until enough answers are observed.`,
    };
  }

  const diffIndex = DIFFICULTIES.indexOf(safeDifficulty);
  const latestThree = entriesAtCurrent.slice(-3);
  const threeInARowCorrect = latestThree.length === 3 && latestThree.every((e) => e.correct);
  const threeInARowWrong = latestThree.length === 3 && latestThree.every((e) => !e.correct);

  // Step up only when sustained mastery is backed by >=3 in-session answers + sufficient cumulative evidence (or 4+ clean)
  const canStepUp =
    diffIndex < DIFFICULTIES.length - 1 &&
    (
      (threeInARowCorrect && cumulativeAnswered >= ADAPTIVE_MIN_ANSWERS && totalSessionsEstimate >= ADAPTIVE_MIN_SESSIONS) ||
      (answeredAtCurrent >= 4 && sessionAccuracyAtCurrent === 100)
    );

  if (canStepUp) {
    const nextDiff = DIFFICULTIES[diffIndex + 1];
    return {
      shouldAdjust: true,
      fromDifficulty: safeDifficulty,
      toDifficulty: nextDiff,
      targetWeakConcepts,
      reason: `Strong streak (${correctAtCurrent}/${answeredAtCurrent} correct at ${safeDifficulty}) with verified cumulative evidence — stepping up to ${nextDiff} difficulty.`,
    };
  }

  // Step down when >=3 wrong at current difficulty (<=40% accuracy or 3 consecutive misses)
  const canStepDown =
    diffIndex > 0 &&
    (threeInARowWrong || (incorrectAtCurrent >= 3 && (sessionAccuracyAtCurrent ?? 100) <= 40));

  if (canStepDown) {
    const nextDiff = DIFFICULTIES[diffIndex - 1];
    const focusNote = targetWeakConcepts[0] ? ` targeting ${targetWeakConcepts[0]}` : "";
    return {
      shouldAdjust: true,
      fromDifficulty: safeDifficulty,
      toDifficulty: nextDiff,
      targetWeakConcepts,
      reason: `${incorrectAtCurrent} incorrect responses at ${safeDifficulty} difficulty — stepping down to ${nextDiff} reinforcement${focusNote}.`,
    };
  }

  return {
    shouldAdjust: false,
    fromDifficulty: safeDifficulty,
    toDifficulty: safeDifficulty,
    targetWeakConcepts,
    reason: targetWeakConcepts[0]
      ? `Keeping ${safeDifficulty} difficulty (${correctAtCurrent}/${answeredAtCurrent} accurate) while prioritizing ${targetWeakConcepts[0]}.`
      : `Keeping ${safeDifficulty} difficulty (${correctAtCurrent}/${answeredAtCurrent} accurate in this session).`,
  };
}

function normalizeTopic(value) {
  return String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function evaluateAdaptiveEvidence({ sessions = [], topic, requestedDifficulty = "medium" } = {}) {
  const target = normalizeTopic(topic);
  const relevantSessions = sessions.filter((session) => {
    if (session?.status && session.status !== "completed") return false;
    return !target || normalizeTopic(session?.topic) === target || (session?.questions || []).some((question) => normalizeTopic(question?.topic || session.topic) === target);
  });

  const baseDifficulty = DIFFICULTIES.includes(requestedDifficulty)
    ? requestedDifficulty
    : (DIFFICULTIES.includes(relevantSessions[0]?.difficulty) ? relevantSessions[0].difficulty : "medium");
  const topicResponses = [];
  for (const session of relevantSessions) {
    const answers = new Map((session.answers || []).map((answer) => [String(answer.questionId), answer]));
    for (const question of session.questions || []) {
      const questionTopic = normalizeTopic(question.topic || session.topic);
      if (target && questionTopic !== target) continue;
      const answer = answers.get(String(question.questionId));
      if (answer && typeof answer.correct === "boolean") {
        topicResponses.push({
          correct: answer.correct,
          sessionId: session.sessionId,
          difficulty: DIFFICULTIES.includes(question.difficulty) ? question.difficulty : session.difficulty,
        });
      }
    }
  }

  const responses = topicResponses.filter((response) => response.difficulty === baseDifficulty);
  const sessionCount = new Set(responses.map((response) => response.sessionId).filter(Boolean)).size;
  const correct = responses.filter((response) => response.correct).length;
  const incorrect = responses.length - correct;
  const accuracy = responses.length ? Math.round((correct / responses.length) * 100) : null;
  const enoughEvidence = responses.length >= 5 && sessionCount >= 2;

  let recommendedDifficulty = baseDifficulty;
  let decision = "insufficient_evidence";
  let reason = "Complete at least 5 answered questions across 2 sessions in this topic before changing difficulty.";
  if (enoughEvidence && accuracy >= 85) {
    recommendedDifficulty = DIFFICULTIES[Math.min(DIFFICULTIES.indexOf(baseDifficulty) + 1, DIFFICULTIES.length - 1)];
    decision = recommendedDifficulty === baseDifficulty ? "maintain_at_maximum" : "increase";
    reason = `Accuracy is ${accuracy}% across ${sessionCount} sessions, showing consistent mastery at ${baseDifficulty} difficulty.`;
  } else if (enoughEvidence && (accuracy <= 50 || incorrect >= 3)) {
    recommendedDifficulty = DIFFICULTIES[Math.max(DIFFICULTIES.indexOf(baseDifficulty) - 1, 0)];
    decision = recommendedDifficulty === baseDifficulty ? "maintain_at_minimum" : "decrease";
    reason = `${incorrect} incorrect responses across ${sessionCount} sessions indicate this topic needs reinforcement before increasing difficulty.`;
  } else if (enoughEvidence) {
    decision = "maintain";
    reason = `Performance is developing at ${accuracy}% across ${sessionCount} sessions; keep the current difficulty and continue practice.`;
  }

  return {
    topic: topic || null,
    accuracy,
    answered: responses.length,
    topicAnswered: topicResponses.length,
    sessions: sessionCount,
    correct,
    incorrect,
    baseDifficulty,
    recommendedDifficulty,
    decision,
    reason,
    evidenceSufficient: enoughEvidence,
    requiredAnswers: ADAPTIVE_MIN_ANSWERS,
    requiredSessions: ADAPTIVE_MIN_SESSIONS,
  };
}

function buildAdaptiveWorkspaceOverview({
  sessions = [],
  performance = null,
  careerContext = null,
  topic = null,
  type = null,
} = {}) {
  const completedSessions = (Array.isArray(sessions) ? sessions : []).filter(
    (session) => !session?.status || session.status === "completed"
  );

  // Aggregate topic and concept metrics from completed PracticeAttempt sessions
  const topicStatsMap = new Map();
  const conceptStatsMap = new Map();

  for (const session of completedSessions) {
    const sessionType = session.type || "technical";
    const completedAt = session.completedAt || session.createdAt || null;
    const answersMap = new Map(
      (session.answers || []).map((answer) => [String(answer.questionId), answer])
    );

    for (const question of session.questions || []) {
      const qTopic = String(question.topic || session.topic || "General").trim();
      const topicKey = normalizeTopic(qTopic);
      const ans = answersMap.get(String(question.questionId));
      const isAnswered = Boolean(ans && typeof ans.correct === "boolean");
      const isCorrect = Boolean(ans?.correct);

      if (topicKey) {
        const currentTopic = topicStatsMap.get(topicKey) || {
          topic: qTopic,
          type: sessionType,
          questions: 0,
          answered: 0,
          correct: 0,
          lastPracticedAt: completedAt,
        };
        currentTopic.questions += 1;
        if (isAnswered) {
          currentTopic.answered += 1;
          if (isCorrect) currentTopic.correct += 1;
        }
        if (completedAt && (!currentTopic.lastPracticedAt || new Date(completedAt) > new Date(currentTopic.lastPracticedAt))) {
          currentTopic.lastPracticedAt = completedAt;
        }
        topicStatsMap.set(topicKey, currentTopic);
      }

      const rawConcept = String(question.concept || question.skill || question.topic || session.topic || "").trim();
      const conceptKey = normalizeTopic(rawConcept);
      if (conceptKey && isAnswered) {
        const currentConcept = conceptStatsMap.get(conceptKey) || {
          concept: rawConcept,
          topic: qTopic,
          type: sessionType,
          answered: 0,
          correct: 0,
          incorrectCount: 0,
          lastPracticedAt: completedAt,
        };
        currentConcept.answered += 1;
        if (isCorrect) currentConcept.correct += 1;
        else currentConcept.incorrectCount += 1;
        if (completedAt && (!currentConcept.lastPracticedAt || new Date(completedAt) > new Date(currentConcept.lastPracticedAt))) {
          currentConcept.lastPracticedAt = completedAt;
        }
        conceptStatsMap.set(conceptKey, currentConcept);
      }
    }
  }

  const weakConcepts = [...conceptStatsMap.values()]
    .map((item) => ({
      ...item,
      accuracy: item.answered > 0 ? Math.round((item.correct / item.answered) * 100) : null,
    }))
    .filter((item) => item.incorrectCount > 0 || (item.accuracy !== null && item.accuracy < 75))
    .sort((a, b) => (b.incorrectCount - a.incorrectCount) || ((a.accuracy ?? 100) - (b.accuracy ?? 100)))
    .slice(0, 8);

  // Merge practiced topic metrics with performance analysis and CareerContext evidence
  const practicedTopics = [...topicStatsMap.values()].map((item) => {
    const accuracy = item.answered > 0 ? Math.round((item.correct / item.answered) * 100) : null;
    const score = item.questions > 0 ? Math.round((item.correct / item.questions) * 100) : null;
    const adaptation = evaluateAdaptiveEvidence({
      sessions: completedSessions,
      topic: item.topic,
      requestedDifficulty: "adaptive",
    });
    return {
      skill: item.topic,
      type: item.type,
      questions: item.questions,
      answered: item.answered,
      correct: item.correct,
      score,
      accuracy,
      lastPracticedAt: item.lastPracticedAt,
      evidenceSource: "Practice History",
      confidence: computeEvidenceConfidence(item.answered, adaptation.sessions || (item.answered > 0 ? 1 : 0)),
      adaptation,
    };
  });

  const strongSkills = practicedTopics
    .filter((item) => item.answered >= 2 && (item.accuracy ?? 0) >= 80)
    .sort((a, b) => (b.accuracy ?? 0) - (a.accuracy ?? 0) || b.answered - a.answered)
    .slice(0, 8);

  // Supplement strong skills with verified CareerContext evidence when not already listed
  const existingStrongKeys = new Set(strongSkills.map((item) => normalizeTopic(item.skill)));
  for (const ev of careerContext?.skillEvidence || []) {
    const key = normalizeTopic(ev?.skill);
    if (!key || existingStrongKeys.has(key)) continue;
    if (ev.strength === "STRONGLY_SUPPORTED") {
      existingStrongKeys.add(key);
      strongSkills.push({
        skill: ev.skill,
        type: "technical",
        questions: 0,
        answered: 0,
        correct: 0,
        score: null,
        accuracy: null,
        lastPracticedAt: null,
        evidenceSource: (ev.sources || []).join(", ") || "Verified Career Evidence",
        strength: ev.strength,
        confidence: "verified",
        adaptation: null,
      });
    }
    if (strongSkills.length >= 8) break;
  }

  const improvingSkills = practicedTopics
    .filter((item) => item.answered < 2 || (item.accuracy ?? 0) < 80)
    .sort((a, b) => (a.accuracy ?? 100) - (b.accuracy ?? 100) || a.answered - b.answered);

  const existingAllKeys = new Set([
    ...strongSkills.map((item) => normalizeTopic(item.skill)),
    ...improvingSkills.map((item) => normalizeTopic(item.skill)),
  ]);

  // Add CareerContext weaknesses or declared target skills lacking practice evidence
  const careerWeaknesses = [
    ...(careerContext?.learning?.weaknesses || []),
    ...(careerContext?.coding?.weaknesses || []),
    ...(careerContext?.practice?.weaknesses || []),
  ];
  for (const entry of careerWeaknesses) {
    const skillName = typeof entry === "string" ? entry : entry?.area;
    const key = normalizeTopic(skillName);
    if (!key || existingAllKeys.has(key)) continue;
    existingAllKeys.add(key);
    improvingSkills.push({
      skill: skillName,
      type: "technical",
      questions: 0,
      answered: 0,
      correct: 0,
      score: null,
      accuracy: null,
      lastPracticedAt: null,
      evidenceSource: "Career Context Gap",
      confidence: "insufficient",
      needsBaseline: true,
      adaptation: evaluateAdaptiveEvidence({ sessions: completedSessions, topic: skillName, requestedDifficulty: "medium" }),
    });
  }

  for (const rawSkill of careerContext?.skills || []) {
    const key = normalizeTopic(rawSkill);
    if (!key || existingAllKeys.has(key)) continue;
    existingAllKeys.add(key);
    improvingSkills.push({
      skill: rawSkill,
      type: "technical",
      questions: 0,
      answered: 0,
      correct: 0,
      score: null,
      accuracy: null,
      lastPracticedAt: null,
      evidenceSource: "Career Profile Skill",
      confidence: "insufficient",
      needsBaseline: true,
      adaptation: evaluateAdaptiveEvidence({ sessions: completedSessions, topic: rawSkill, requestedDifficulty: "medium" }),
    });
    if (improvingSkills.length >= 10) break;
  }

  // Choose primary recommended next topic & evaluation
  const requestedTopicClean = String(topic || "").trim();
  const weakestPracticed = practicedTopics
    .filter((item) => item.answered > 0)
    .sort((a, b) => (a.accuracy ?? 100) - (b.accuracy ?? 100))[0];
  const recommendedFocusTopic = performance?.recommendedFocus?.topic || "";
  const firstGapTopic = improvingSkills.find((item) => item.needsBaseline)?.skill || "";

  const targetTopic =
    requestedTopicClean ||
    weakestPracticed?.skill ||
    recommendedFocusTopic ||
    firstGapTopic ||
    "JavaScript";

  const matchedPracticed = practicedTopics.find(
    (item) => normalizeTopic(item.skill) === normalizeTopic(targetTopic)
  );
  const resolvedType =
    (type && VALID_PRACTICE_TYPES.has(type) ? type : null) ||
    matchedPracticed?.type ||
    performance?.recommendedFocus?.practiceType ||
    "technical";

  const currentAdaptation = evaluateAdaptiveEvidence({
    sessions: completedSessions,
    topic: targetTopic,
    requestedDifficulty: "adaptive",
  });

  const topicWeakConcepts = weakConcepts
    .filter((item) => normalizeTopic(item.topic) === normalizeTopic(targetTopic))
    .map((item) => item.concept);

  const hasPracticeHistory = completedSessions.length > 0;
  const totalQuestions = completedSessions.reduce((sum, s) => sum + Number(s.totalQuestions || (s.questions || []).length || 0), 0);
  const attemptedQuestions = completedSessions.reduce((sum, s) => {
    const answeredInSession = s.attemptedQuestions != null
      ? Number(s.attemptedQuestions)
      : (s.answers || []).filter((a) => typeof a?.correct === "boolean").length;
    return sum + answeredInSession;
  }, 0);
  const correctAnswers = completedSessions.reduce((sum, s) => {
    const correctInSession = s.correctAnswers != null
      ? Number(s.correctAnswers)
      : (s.answers || []).filter((a) => a?.correct === true).length;
    return sum + correctInSession;
  }, 0);

  const overallScore = performance?.overall?.score ?? (
    hasPracticeHistory && totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : null
  );
  const overallAccuracy = performance?.overall?.accuracy ?? (
    hasPracticeHistory && attemptedQuestions > 0 ? Math.round((correctAnswers / attemptedQuestions) * 100) : null
  );

  let recommendationReason = currentAdaptation.reason;
  if (!hasPracticeHistory) {
    recommendationReason = `Insufficient practice history to adapt difficulty automatically. Start a baseline ${targetTopic} session; difficulty adapts after at least ${ADAPTIVE_MIN_ANSWERS} answered questions across ${ADAPTIVE_MIN_SESSIONS} completed sessions.`;
  } else if (!currentAdaptation.evidenceSufficient && matchedPracticed) {
    recommendationReason = `You have ${currentAdaptation.answered}/${ADAPTIVE_MIN_ANSWERS} answered questions across ${currentAdaptation.sessions}/${ADAPTIVE_MIN_SESSIONS} sessions in ${targetTopic} at ${currentAdaptation.baseDifficulty} difficulty. Complete the remaining threshold before difficulty adapts.`;
  } else if (!matchedPracticed && improvingSkills.some((item) => normalizeTopic(item.skill) === normalizeTopic(targetTopic))) {
    recommendationReason = `${targetTopic} appears in your career focus with no completed practice baseline yet. Complete at least ${ADAPTIVE_MIN_ANSWERS} questions across ${ADAPTIVE_MIN_SESSIONS} sessions to calibrate adaptive difficulty.`;
  }

  const learningObjective = topicWeakConcepts.length > 0
    ? `Reinforce ${topicWeakConcepts.slice(0, 2).join(" and ")} in ${targetTopic} to raise concept accuracy above 80%.`
    : currentAdaptation.evidenceSufficient && currentAdaptation.decision === "increase"
    ? `Advance ${targetTopic} problem solving at ${currentAdaptation.recommendedDifficulty} difficulty and validate edge-case reasoning.`
    : `Build a verified ${targetTopic} baseline and identify concept-level gaps${careerContext?.targetRole ? ` for ${careerContext.targetRole}` : ""}.`;

  const recentActivity = completedSessions.slice(0, 5).map((session) => ({
    sessionId: session.sessionId,
    type: session.type,
    topic: session.topic,
    difficulty: session.difficulty,
    score: session.score ?? null,
    accuracy: session.accuracy ?? null,
    correctAnswers: session.correctAnswers ?? 0,
    totalQuestions: session.totalQuestions ?? (session.questions || []).length,
    completedAt: session.completedAt || session.createdAt || null,
  }));

  const chronologicalSessions = [...completedSessions]
    .slice(0, 8)
    .reverse()
    .map((session, idx) => ({
      index: idx + 1,
      sessionId: session.sessionId,
      topic: session.topic || "General",
      type: session.type || "technical",
      difficulty: session.difficulty || "medium",
      score: session.score ?? null,
      accuracy: session.accuracy ?? null,
      completedAt: session.completedAt || session.createdAt || null,
    }));

  const trendObj = performance?.trend || {
    available: false,
    direction: "unknown",
    message: "Complete at least two practice sessions to measure improvement.",
  };
  const learningProgress = {
    available: chronologicalSessions.length >= 2,
    sessionsCount: completedSessions.length,
    timeline: chronologicalSessions,
    delta: trendObj.available && typeof trendObj.difference === "number" ? trendObj.difference : null,
    direction: trendObj.direction || "unknown",
    headline: !hasPracticeHistory
      ? "Complete your first session to start tracking progress across attempts."
      : chronologicalSessions.length < 2
      ? "One completed session recorded. Complete a second session to measure cross-session progress."
      : trendObj.direction === "improving"
      ? `Accuracy improved by +${trendObj.difference || 0}% compared to your earlier sessions.`
      : trendObj.direction === "declining"
      ? `Recent accuracy shifted by ${trendObj.difference || 0}% — targeted reinforcement recommended.`
      : "Performance has held steady across recent sessions.",
  };

  const topicSessionCount = completedSessions.filter(
    (s) => normalizeTopic(s.topic) === normalizeTopic(targetTopic)
  ).length;
  const topicTotalAnswered = Math.max(
    currentAdaptation.answered,
    matchedPracticed?.answered || 0
  );
  const topicTotalSessions = Math.max(currentAdaptation.sessions, topicSessionCount);
  const coachConfidence = computeEvidenceConfidence(topicTotalAnswered, topicTotalSessions);
  const topicReason = !hasPracticeHistory
    ? `Selected ${targetTopic} as your starting focus${careerContext?.targetRole ? ` aligned to ${careerContext.targetRole}` : ""}.`
    : weakestPracticed && normalizeTopic(weakestPracticed.skill) === normalizeTopic(targetTopic)
    ? `Chosen because your measured accuracy in ${targetTopic} is ${weakestPracticed.accuracy}% across ${weakestPracticed.answered} answered questions${topicWeakConcepts.length ? ` (especially ${topicWeakConcepts.slice(0, 2).join(", ")})` : ""}.`
    : matchedPracticed
    ? `Focused on ${targetTopic} where your current measured accuracy is ${matchedPracticed.accuracy ?? "pending"}% across ${currentAdaptation.sessions || 1} session(s).`
    : `Chosen because ${targetTopic} appears in your career focus without a completed practice baseline yet.`;

  const coachHeadline = !hasPracticeHistory
    ? `Let's establish your ${targetTopic} baseline.`
    : currentAdaptation.evidenceSufficient && currentAdaptation.decision === "decrease"
    ? `Let's reinforce ${targetTopic} before raising the bar.`
    : currentAdaptation.evidenceSufficient && currentAdaptation.decision === "increase"
    ? `You're ready to push ${targetTopic} to ${currentAdaptation.recommendedDifficulty} difficulty.`
    : matchedPracticed
    ? `Building verified evidence in ${targetTopic} (${currentAdaptation.answered}/${ADAPTIVE_MIN_ANSWERS} answers).`
    : `Ready for your first ${targetTopic} calibration session.`;

  const coachMessage = !hasPracticeHistory
    ? "I don't fabricate scores or mastery without completed attempts. Take a short 5- or 10-question baseline so I can map your concept strengths and tailor future difficulty."
    : !currentAdaptation.evidenceSufficient
    ? `You currently have ${overallAccuracy ?? "measured"}% accuracy overall across ${completedSessions.length} session(s). Because reliable adaptation requires at least ${ADAPTIVE_MIN_ANSWERS} answered questions across ${ADAPTIVE_MIN_SESSIONS} sessions in ${targetTopic}, I'm holding ${currentAdaptation.recommendedDifficulty} difficulty while collecting clean evidence.`
    : `Based on ${currentAdaptation.answered} answered questions across ${currentAdaptation.sessions} sessions in ${targetTopic} (${currentAdaptation.accuracy}% accuracy at ${currentAdaptation.baseDifficulty}), I selected ${currentAdaptation.recommendedDifficulty} difficulty${topicWeakConcepts.length ? ` and prioritized ${topicWeakConcepts.slice(0, 2).join(" & ")}` : ""}.`;

  const coachSummary = {
    headline: coachHeadline,
    message: coachMessage,
    actionLabel: !matchedPracticed
      ? `Start ${targetTopic} Baseline`
      : currentAdaptation.decision === "decrease"
      ? `Start ${targetTopic} Reinforcement`
      : `Continue Adaptive ${targetTopic}`,
    confidence: coachConfidence,
    whyThisPractice: {
      topicReason,
      difficultyReason: recommendationReason,
      weakConcepts: topicWeakConcepts,
      evidenceSummary: `${currentAdaptation.answered}/${ADAPTIVE_MIN_ANSWERS} answers · ${currentAdaptation.sessions}/${ADAPTIVE_MIN_SESSIONS} sessions`,
    },
  };

  return {
    available: hasPracticeHistory,
    evidenceThreshold: {
      minAnswers: ADAPTIVE_MIN_ANSWERS,
      minSessions: ADAPTIVE_MIN_SESSIONS,
    },
    coachSummary,
    learningProgress,
    overview: {
      hasHistory: hasPracticeHistory,
      sessions: completedSessions.length,
      totalQuestions,
      attemptedQuestions,
      correctAnswers,
      overallScore,
      overallAccuracy,
      trend: trendObj,
      targetRole: careerContext?.targetRole || null,
      currentFocus: targetTopic,
      currentAdaptation,
    },
    skillIntelligence: {
      strongSkills,
      improvingSkills: improvingSkills.slice(0, 10),
      weakConcepts,
      practicedTopics,
    },
    nextRecommendation: {
      topic: targetTopic,
      type: resolvedType,
      recommendedDifficulty: currentAdaptation.recommendedDifficulty,
      decision: currentAdaptation.decision,
      confidence: coachConfidence,
      evidenceSufficient: currentAdaptation.evidenceSufficient,
      insufficientHistory: !currentAdaptation.evidenceSufficient,
      evidenceProgress: {
        answered: currentAdaptation.answered,
        requiredAnswers: ADAPTIVE_MIN_ANSWERS,
        sessions: currentAdaptation.sessions,
        requiredSessions: ADAPTIVE_MIN_SESSIONS,
      },
      reason: recommendationReason,
      whyThisPractice: coachSummary.whyThisPractice,
      previousPerformance: matchedPracticed
        ? {
            available: true,
            score: matchedPracticed.score,
            accuracy: matchedPracticed.accuracy,
            questions: matchedPracticed.questions,
            answered: matchedPracticed.answered,
            sessions: currentAdaptation.sessions,
            lastPracticedAt: matchedPracticed.lastPracticedAt,
          }
        : {
            available: false,
            score: null,
            accuracy: null,
            questions: 0,
            answered: 0,
            sessions: 0,
            lastPracticedAt: null,
          },
      learningObjective,
    },
    recentActivity,
  };
}

class AdaptivePracticeService {
  constructor({ model, performanceService } = {}) {
    this.model = model || require("../../models/PracticeAttempt");
    this.performanceService = performanceService || require("./practicePerformance.service").practicePerformanceService;
  }

  async analyze({ userId, topic, requestedDifficulty = "medium" } = {}) {
    if (!userId) throw new Error("userId is required.");
    let sessions = [];
    const isReady = !this.model?.db || this.model.db.readyState === 1;
    if (isReady && typeof this.model?.find === "function") {
      try {
        sessions = await this.model.find({ userId, status: "completed" })
          .select("sessionId topic difficulty questions.questionId questions.topic questions.difficulty questions.concept questions.skill answers.questionId answers.correct status completedAt")
          .sort({ completedAt: -1 })
          .limit(30)
          .lean();
      } catch (_) {
        sessions = [];
      }
    }
    return evaluateAdaptiveEvidence({ sessions, topic, requestedDifficulty });
  }

  async getWeakConceptsForUser({ userId, topic = null } = {}) {
    if (!userId) throw new Error("userId is required.");
    const isReady = !this.model?.db || this.model.db.readyState === 1;
    if (!isReady || typeof this.model?.find !== "function") return [];
    try {
      const sessions = await this.model.find({ userId, status: "completed" })
        .select("topic questions.questionId questions.topic questions.concept questions.skill answers.questionId answers.correct completedAt createdAt")
        .sort({ completedAt: -1, createdAt: -1 })
        .limit(20)
        .lean();
      const overview = buildAdaptiveWorkspaceOverview({ sessions, topic });
      const targetLower = normalizeTopic(topic);
      const concepts = overview.skillIntelligence?.weakConcepts || [];
      if (!targetLower) return concepts.map((c) => c.concept);
      const matching = concepts.filter((c) => normalizeTopic(c.topic) === targetLower);
      return (matching.length ? matching : concepts).map((c) => c.concept);
    } catch (_) {
      return [];
    }
  }

  async getWorkspaceOverview({ userId, topic = null, type = null, careerContext = null } = {}) {
    if (!userId) throw new Error("userId is required.");
    let sessions = [];
    let performance = null;
    const isReady = !this.model?.db || this.model.db.readyState === 1;

    if (isReady && typeof this.model?.find === "function") {
      try {
        const filter = { userId, status: "completed" };
        if (type && VALID_PRACTICE_TYPES.has(String(type).toLowerCase())) {
          filter.type = String(type).toLowerCase();
        }
        sessions = await this.model.find(filter)
          .select("sessionId type topic difficulty totalQuestions attemptedQuestions correctAnswers score accuracy questions.questionId questions.topic questions.difficulty questions.concept questions.skill answers.questionId answers.correct status completedAt createdAt")
          .sort({ completedAt: -1, createdAt: -1 })
          .limit(30)
          .lean();
      } catch (_) {
        sessions = [];
      }
    }

    if (isReady && typeof this.performanceService?.analyze === "function") {
      try {
        performance = await this.performanceService.analyze(userId, { type: type || undefined });
      } catch (_) {
        performance = null;
      }
    }

    return buildAdaptiveWorkspaceOverview({
      sessions,
      performance,
      careerContext,
      topic,
      type,
    });
  }
}

module.exports = {
  AdaptivePracticeService,
  adaptivePracticeService: new AdaptivePracticeService(),
  evaluateAdaptiveEvidence,
  evaluateMidSessionAdjustment,
  computeEvidenceConfidence,
  buildAdaptiveWorkspaceOverview,
};
