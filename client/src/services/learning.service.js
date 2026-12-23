import api from "./api";

const learningService = {
  async generateDynamicTopic({ topic, level, goal = "" }) {
    const response = await api.post("/learning-agent/topic/generate", { topic, level, goal });
    return response.data?.data || null;
  },

  async recordDynamicProgress({ sessionId, answers }) {
    const response = await api.post("/learning-agent/topic/progress", { sessionId, answers });
    return response.data?.data || null;
  },

  /**
   * Fetch complete learning context for authenticated user.
   */
  async getContext() {
    const response = await api.get("/learning-agent/context");
    return response.data?.data || null;
  },

  /**
   * Fetch unified skill progress & mastery for authenticated user.
   */
  async getSkillProgress() {
    const response = await api.get("/skills/progress");
    return response.data?.data || null;
  },

  /**
   * Start a structured learning session.
   */
  async startSession({ skill, level = "beginner", goal = "" }) {
    const response = await api.post("/learning-agent/session/start", {
      skill,
      level,
      goal,
    });
    return response.data?.data || null;
  },

  /**
   * Evaluate a completed learning session.
   */
  async evaluateSession({ sessionId, answers = [] }) {
    const response = await api.post("/learning-agent/session/evaluate", {
      sessionId,
      answers,
    });
    return response.data?.data || null;
  },

  /**
   * Start a learning practice quiz session.
   */
  async startPractice({ skill, level = "medium", count = 5 }) {
    const response = await api.post("/learning-agent/practice/start", {
      skill,
      level,
      count,
    });
    return response.data?.data || null;
  },

  /**
   * Submit learning practice quiz answers.
   */
  async submitPractice({ sessionId, skill, answers = [] }) {
    const response = await api.post("/learning-agent/practice/submit", {
      sessionId,
      skill,
      answers,
    });
    return response.data?.data || null;
  },

  /**
   * Execute next learning action recommended by the AI.
   */
  async executeNextAction({ skill, level = "beginner", goal = "", action }) {
    const response = await api.post("/learning-agent/next-action/execute", {
      skill,
      level,
      goal,
      action,
    });
    return response.data?.data || null;
  },

  /**
   * Ingest and extract transcripts from a YouTube video.
   */
  async addYouTubeContent({ skill, sourceUrl, title = "", description = "" }) {
    const response = await api.post("/learning-agent/content/youtube", {
      skill,
      sourceUrl,
      title,
      description,
    });
    return response.data?.data || null;
  },

  /**
   * Fetch saved learning content (YouTube transcripts/notes).
   */
  async getUserContent(skill) {
    const params = skill ? { skill } : {};
    const response = await api.get("/learning-agent/content", { params });
    return response.data?.data || [];
  },

  /**
   * Fetch a single learning content by ID.
   */
  async getContent(contentId) {
    const response = await api.get(`/learning-agent/content/${contentId}`);
    return response.data?.data || null;
  },

  /**
   * Ask a grounded question about a specific learning content item.
   */
  async askContentQuestion({ contentId, question, conversationHistory, preferredLanguage }) {
    const payload = { question };
    if (preferredLanguage) {
      payload.preferredLanguage = preferredLanguage;
    }
    if (Array.isArray(conversationHistory) && conversationHistory.length > 0) {
      payload.conversationHistory = conversationHistory;
    }
    const response = await api.post(`/learning-agent/content/${contentId}/question`, payload);
    return response.data?.data || null;
  },
};

export default learningService;
