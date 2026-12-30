import api from "./api";

const interviewService = {
  /**
   * Fetch candidate interview context (resume status, skills, weak/mastered areas, recommended next round).
   */
  async getContext({ targetRole = "", specialization = "", useResume = true } = {}) {
    try {
      const response = await api.get("/interview/context", {
        params: { targetRole, specialization, useResume: String(useResume) },
      });
      return response.data?.data || null;
    } catch {
      return null;
    }
  },

  /**
   * Create an interview session and generate dynamic/adaptive structured questions.
   */
  async createSession({
    type = "technical",
    targetRole = "",
    company = "",
    experienceLevel = "mid",
    specialization = "",
    difficulty = "medium",
    count = 4,
    useResume = true,
    adaptiveEnabled = true,
    questions,
    jobId = "",
  }) {
    const payload = {
      type,
      targetRole,
      company,
      experienceLevel,
      specialization,
      difficulty,
      count,
      useResume,
      adaptiveEnabled,
      jobId,
    };
    if (Array.isArray(questions) && questions.length > 0) {
      payload.questions = questions;
    }
    const response = await api.post("/interview/session", payload);
    return response.data?.data || null;
  },

  /**
   * Get current active / in-progress session if any exists.
   */
  async getActiveSession() {
    try {
      const response = await api.get("/interview/session/active");
      return response.data?.data || null;
    } catch {
      return null;
    }
  },

  /**
   * Start an interview session (marks in progress).
   */
  async startSession(sessionId) {
    const response = await api.post(`/interview/session/${sessionId}/start`);
    return response.data?.data || null;
  },

  /**
   * Turn-by-turn adaptive answer submission: returns structured feedback + adapted next question.
   */
  async submitAnswer(
    sessionId,
    { questionId, answer = "", timeTakenSeconds = null, requestAdaptiveNext = true }
  ) {
    const response = await api.post(`/interview/session/${sessionId}/answer`, {
      questionId,
      answer,
      timeTakenSeconds,
      requestAdaptiveNext,
    });
    return response.data?.data || null;
  },

  /**
   * Request dynamic follow-up question for an answer.
   */
  async generateFollowUp(sessionId, { questionId, answer }) {
    const response = await api.post(`/interview/session/${sessionId}/follow-up`, {
      questionId,
      answer,
    });
    return response.data?.data || null;
  },

  /**
   * Submit intermediate answers.
   */
  async submitTurn(sessionId, answers = []) {
    const response = await api.post(`/interview/session/${sessionId}/submit`, {
      answers,
    });
    return response.data?.data || null;
  },

  /**
   * Finish and evaluate the entire interview session.
   */
  async completeSession(sessionId, answers = []) {
    const response = await api.post(`/interview/session/${sessionId}/complete`, {
      answers,
    });
    return response.data?.data || null;
  },

  /**
   * Get an interview session result / evaluation report.
   */
  async getSession(sessionId) {
    const response = await api.get(`/interview/session/${sessionId}`);
    return response.data?.data || null;
  },

  /**
   * Get interview attempts history.
   */
  async getHistory({ type, targetRole, limit = 20 } = {}) {
    const params = {};
    if (type) params.type = type;
    if (targetRole) params.targetRole = targetRole;
    if (limit) params.limit = limit;
    const response = await api.get("/interview/history", { params });
    return response.data?.data || [];
  },

  /**
   * Get overall interview performance metrics.
   */
  async getPerformance({ type, targetRole } = {}) {
    const params = {};
    if (type) params.type = type;
    if (targetRole) params.targetRole = targetRole;
    const response = await api.get("/interview/performance", { params });
    return response.data?.data || null;
  },
};

export default interviewService;
