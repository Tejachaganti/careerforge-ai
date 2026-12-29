import api from "./api";

const practiceService = {
  /**
   * Generate questions and create a practice session.
   */
  async createSession({
    type = "technical",
    topic = "General",
    difficulty = "medium",
    count = 10,
    careerGoal = "",
    skills = [],
    adaptiveMode,
  }) {
    const payload = {
      type,
      topic,
      difficulty,
      count,
      careerGoal,
      skills,
    };
    if (adaptiveMode !== undefined) {
      payload.adaptiveMode = Boolean(adaptiveMode);
    }
    const response = await api.post("/practice/session", payload);
    return response.data;
  },

  /**
   * Evaluate a single answer during an active adaptive session and retrieve next-question adjustment.
   */
  async submitAnswer({ sessionId, questionId, selectedOption, timeTakenSeconds = null }) {
    const response = await api.post(`/practice/session/${sessionId}/answer`, {
      questionId,
      selectedOption,
      timeTakenSeconds,
    });
    return response.data;
  },

  /**
   * Submit answers for evaluation.
   */
  async submitSession({ sessionId, answers = [] }) {
    const response = await api.post(`/practice/session/${sessionId}/submit`, {
      answers,
    });
    return response.data;
  },

  /**
   * Get an existing practice session or result.
   */
  async getSession(sessionId) {
    const response = await api.get(`/practice/session/${sessionId}`);
    return response.data;
  },

  /**
   * Get practice attempts history.
   */
  async getHistory({ type, limit = 20 } = {}) {
    const params = {};
    if (type) params.type = type;
    if (limit) params.limit = limit;
    const response = await api.get("/practice/history", { params });
    return response.data;
  },

  /**
   * Get aggregated practice performance.
   */
  async getPerformance({ type } = {}) {
    const params = type ? { type } : {};
    const response = await api.get("/practice/performance", { params });
    return response.data;
  },

  /**
   * Get adaptive practice workspace intelligence, skill mastery, and next recommendation.
   */
  async getAdaptiveOverview({ topic, type } = {}) {
    const params = {};
    if (topic) params.topic = topic;
    if (type) params.type = type;
    const response = await api.get("/practice/adaptive", { params });
    return response.data;
  },
};

export default practiceService;
