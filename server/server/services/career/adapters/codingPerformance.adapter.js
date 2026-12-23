"use strict";

function scoreLevel(score, attempts) {
  if (!attempts) return "insufficient_evidence";
  if (score >= 80 && attempts >= 2) return "strong";
  if (score >= 50) return "developing";
  return "weak";
}

function summarizeGroup(items, key, label) {
  const groups = new Map();

  for (const item of items) {
    const value = String(key === "language" ? item.language : item.problem?.[key] || "").trim();
    if (!value) continue;
    const group = groups.get(value) || { [label]: value, attempts: 0, solved: 0 };
    group.attempts += 1;
    if (item.status === "accepted") group.solved += 1;
    groups.set(value, group);
  }

  return [...groups.values()].map((group) => {
    const score = Math.round((group.solved / group.attempts) * 100);
    return { ...group, score, level: scoreLevel(score, group.attempts) };
  }).sort((a, b) => a.score - b.score);
}

function buildCodingPerformance(submissions = []) {
  const completed = submissions.filter((submission) => submission.completedAt && submission.executionMode !== "run");
  const attempts = completed.length;
  const solved = completed.filter((submission) => submission.status === "accepted").length;
  const score = attempts ? Math.round((solved / attempts) * 100) : null;
  const topics = summarizeGroup(completed, "topic", "topic");
  const languages = summarizeGroup(completed, "language", "language");

  return {
    available: attempts > 0,
    score,
    attempts,
    solved,
    recentAttempts: completed.slice(0, 10).map((submission) => ({
      submissionId: String(submission._id),
      problemId: String(submission.problemId),
      problem: submission.problem?.title || null,
      topic: submission.problem?.topic || null,
      subTopic: submission.problem?.subTopic || null,
      difficulty: submission.problem?.difficulty || null,
      interviewLevel: submission.problem?.interviewLevel || null,
      language: submission.language,
      status: submission.status,
      score: submission.score,
      submittedAt: submission.submittedAt,
      completedAt: submission.completedAt,
    })),
    languages,
    topics,
    strengths: topics.filter((item) => item.level === "strong").map((item) => ({ area: item.topic, score: item.score, source: "coding_submissions" })),
    weaknesses: topics.filter((item) => item.level === "weak").map((item) => ({ area: item.topic, score: item.score, source: "coding_submissions" })),
    level: scoreLevel(score || 0, attempts),
    evidence: { source: "CodingSubmission + CodingProblem", completedSubmissions: attempts },
  };
}

module.exports = { buildCodingPerformance };
