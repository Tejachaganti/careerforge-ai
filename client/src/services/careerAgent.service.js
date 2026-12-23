import api from "./api";

const careerAgentService = {
  async getState() {
    const response = await api.get("/career-agent");
    return response.data.data || null;
  },

  async getCommandCenterSnapshot() {
    const response = await api.get("/career-agent/command-center");
    return response.data.data || null;
  },

  /**
   * Plan a new autonomous action (ANALYZE_CAREER, FIND_JOBS, PREPARE_APPLICATION, SUBMIT_APPLICATION)
   */
  async planAction(actionType, input = {}) {
    const response = await api.post("/career-agent/actions", { actionType, input });
    return response.data?.data || response.data;
  },

  /**
   * List autonomous actions
   */
  async listActions(limit = 20) {
    const response = await api.get("/career-agent/actions", { params: { limit } });
    return response.data?.data || [];
  },

  /**
   * Get an action by ID
   */
  async getAction(id) {
    const response = await api.get(`/career-agent/actions/${id}`);
    return response.data?.data || null;
  },

  /**
   * Approve an autonomous action
   */
  async approveAction(id) {
    const response = await api.post(`/career-agent/actions/${id}/approve`);
    return response.data?.data || null;
  },

  /**
   * Reject an autonomous action
   */
  async rejectAction(id, reason = "") {
    const response = await api.post(`/career-agent/actions/${id}/reject`, { reason });
    return response.data?.data || null;
  },

  /**
   * Execute an approved/planned autonomous action
   */
  async executeAction(id) {
    const response = await api.post(`/career-agent/actions/${id}/execute`);
    return response.data?.data || null;
  },

  /**
   * Verify an executed autonomous action
   */
  async verifyAction(id) {
    const response = await api.post(`/career-agent/actions/${id}/verify`);
    return response.data?.data || null;
  },

  /**
   * Get agent settings (autonomyLevel, permissions, limits)
   */
  async getAgentSettings() {
    const response = await api.get("/career-agent/settings");
    return response.data?.data || null;
  },

  /**
   * Update agent settings
   */
  async updateAgentSettings(settings) {
    const response = await api.put("/career-agent/settings", settings);
    return response.data?.data || null;
  },
};

export default careerAgentService;