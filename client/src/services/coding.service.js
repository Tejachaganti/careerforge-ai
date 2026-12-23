import api from "./api";

const codingService = {
  async createSubmission({
    problemId,
    language,
    sourceCode,
    executionMode = "submit",
  }) {
    const response = await api.post(
      "/coding/submissions",
      {
        problemId,
        language,
        sourceCode,
        executionMode,
      }
    );

    return response.data;
  },

  /*
   * Get coding problems with filters.
   *
   * Supported:
   * level
   * topic
   * subTopic
   * difficulty
   * language
   */
  async getProblems({
    level,
    topic,
    subTopic,
    difficulty,
    language,
  } = {}) {
    const response = await api.get(
      "/coding/problems",
      {
        params: {
          ...(level && { level }),
          ...(topic && { topic }),
          ...(subTopic && { subTopic }),
          ...(difficulty && { difficulty }),
          ...(language && { language }),
        },
      }
    );

    return response.data.data || [];
  },

  async getProblem(problemId) {
    const response = await api.get(
      `/coding/problems/${problemId}`
    );

    return response.data.data || null;
  },

  async getRandomProblem({
    level,
    difficulty,
    topic,
    subTopic,
    language,
    excludeProblemIds = [],
  } = {}) {
    const response = await api.get(
      "/coding/problems/random",
      {
        params: {
          ...(level && { level }),
          ...(difficulty && { difficulty }),
          ...(topic && { topic }),
          ...(subTopic && { subTopic }),
          ...(language && { language }),

          ...(excludeProblemIds.length && {
            excludeProblemIds:
              excludeProblemIds.join(","),
          }),
        },
      }
    );

    return response.data.data || null;
  },

  async getInterviewProblems({
    level = "junior",
    language,
    count = 5,
    excludeProblemIds = [],
  } = {}) {
    const response = await api.get(
      "/coding/problems/interview",
      {
        params: {
          level,
          ...(language && { language }),
          count,

          ...(excludeProblemIds.length && {
            excludeProblemIds:
              excludeProblemIds.join(","),
          }),
        },
      }
    );

    return response.data.data || [];
  },

  async getStats() {
    const response = await api.get(
      "/coding/problems/stats"
    );

    return response.data.data || [];
  },

  async executeSubmission(submissionId) {
    const response = await api.post(
      `/coding/submissions/${submissionId}/execute`
    );

    return response.data;
  },

  async getSubmission(submissionId) {
    const response = await api.get(
      `/coding/submissions/${submissionId}`
    );

    return response.data;
  },

  async getHistory() {
    const response = await api.get(
      "/coding/submissions"
    );

    return response.data;
  },

  async getAdaptiveProblem({ language, targetRole, excludeProblemIds = [] } = {}) {
    const response = await api.get(
      "/coding/problems/adaptive",
      {
        params: {
          ...(language && { language }),
          ...(targetRole && { targetRole }),
          ...(excludeProblemIds.length && {
            excludeProblemIds: excludeProblemIds.join(","),
          }),
        },
      }
    );

    return response.data.data || null;
  },

  async getCapability() {
    const response = await api.get(
      "/coding/capability"
    );

    return response.data.data || null;
  },

  async createCustomProblem(problemData) {
    const response = await api.post(
      "/coding/problems",
      problemData
    );

    return response.data;
  },
};

export default codingService;
