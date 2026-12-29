import api from "./api";

const learningHubService = {
  async getOverview() {
    const response = await api.get("/learning-hub/overview");
    return response.data?.data || null;
  },

  async askStudio({
    sessionId = null,
    message,
    topic = "",
    level = "auto",
    mode = "auto",
    includeResources = true,
  }) {
    const response = await api.post("/learning-hub/studio/ask", {
      sessionId,
      message,
      topic,
      level,
      mode,
      includeResources,
    });
    return response.data?.data || null;
  },

  async generateVisual({ topic, diagramType = "concept_map", level = "beginner", context = "" }) {
    const response = await api.post("/learning-hub/studio/visual", {
      topic,
      diagramType,
      level,
      context,
    });
    return response.data?.data || null;
  },

  async generateActivity({ sessionId = null, activityType = "quiz", topic, level = "beginner" }) {
    const response = await api.post("/learning-hub/studio/activity/generate", {
      sessionId,
      activityType,
      topic,
      level,
    });
    return response.data?.data || null;
  },

  async submitActivity({
    sessionId = null,
    activityType = "quiz",
    topic = "",
    answers = [],
    responseText = "",
  }) {
    const response = await api.post("/learning-hub/studio/activity/submit", {
      sessionId,
      activityType,
      topic,
      answers,
      responseText,
    });
    return response.data?.data || null;
  },

  async discoverResources({ query, topic = "", maxResults = 6, liveWeb = true }) {
    const response = await api.post("/learning-hub/discover", {
      query,
      topic,
      maxResults,
      liveWeb,
    });
    return response.data?.data || null;
  },

  async listLibrary(params = {}) {
    const response = await api.get("/learning-hub/library", { params });
    return response.data?.data || [];
  },

  async getLibraryItem(resourceId) {
    const response = await api.get(`/learning-hub/library/${encodeURIComponent(resourceId)}`);
    return response.data?.data || null;
  },

  async saveToLibrary(payload) {
    const response = await api.post("/learning-hub/library", payload);
    return response.data?.data || null;
  },

  async updateLibraryItem(resourceId, payload) {
    const response = await api.patch(`/learning-hub/library/${encodeURIComponent(resourceId)}`, payload);
    return response.data?.data || null;
  },

  async deleteLibraryItem(resourceId) {
    const response = await api.delete(`/learning-hub/library/${encodeURIComponent(resourceId)}`);
    return response.data?.data || null;
  },

  async listCollections() {
    const response = await api.get("/learning-hub/collections");
    return response.data?.data || [];
  },

  async createCollection(payload) {
    const response = await api.post("/learning-hub/collections", payload);
    return response.data?.data || null;
  },

  async deleteCollection(collectionId) {
    const response = await api.delete(`/learning-hub/collections/${encodeURIComponent(collectionId)}`);
    return response.data?.data || null;
  },
};

export default learningHubService;
