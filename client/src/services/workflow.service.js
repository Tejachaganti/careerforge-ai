import api from "./api";

/**
 * Workflow API Service (Phase 17 Engine Integration)
 */
const workflowService = {
  /**
   * Get allowlisted workflow templates catalogue
   */
  async getTemplates() {
    const response = await api.get("/workflows/templates");
    return response.data?.templates || [];
  },

  /**
   * Create and launch a new autonomous workflow
   */
  async createWorkflow(data = {}) {
    const response = await api.post("/workflows", data);
    return response.data?.workflow || response.data;
  },

  /**
   * List workflows with status/type filtering and pagination
   */
  async listWorkflows(params = {}) {
    const response = await api.get("/workflows", { params });
    return response.data || { workflows: [], total: 0 };
  },

  /**
   * Get single workflow details by workflowId
   */
  async getWorkflow(workflowId) {
    const response = await api.get(`/workflows/${workflowId}`);
    return response.data?.workflow || null;
  },

  /**
   * Approve a workflow step awaiting approval
   */
  async approveWorkflow(workflowId, options = {}) {
    const response = await api.post(`/workflows/${workflowId}/approve`, options);
    return response.data?.workflow || null;
  },

  /**
   * Reject a workflow step awaiting approval
   */
  async rejectWorkflow(workflowId, options = {}) {
    const response = await api.post(`/workflows/${workflowId}/reject`, options);
    return response.data?.workflow || null;
  },

  /**
   * Pause an active or queued workflow
   */
  async pauseWorkflow(workflowId) {
    const response = await api.post(`/workflows/${workflowId}/pause`);
    return response.data?.workflow || null;
  },

  /**
   * Resume a paused workflow
   */
  async resumeWorkflow(workflowId) {
    const response = await api.post(`/workflows/${workflowId}/resume`);
    return response.data?.workflow || null;
  },

  /**
   * Cancel an active workflow
   */
  async cancelWorkflow(workflowId, options = {}) {
    const response = await api.post(`/workflows/${workflowId}/cancel`, options);
    return response.data?.workflow || null;
  },

  /**
   * Retry a failed workflow
   */
  async retryWorkflow(workflowId) {
    const response = await api.post(`/workflows/${workflowId}/retry`);
    return response.data?.workflow || null;
  },

  /**
   * Get append-only audit event stream for a workflow
   */
  async getWorkflowEvents(workflowId) {
    const response = await api.get(`/workflows/${workflowId}/events`);
    return response.data?.events || [];
  },

  /**
   * Edit/update an existing workflow
   */
  async updateWorkflow(workflowId, data = {}) {
    const response = await api.patch(`/workflows/${workflowId}`, data);
    return response.data?.workflow || response.data;
  },

  /**
   * Delete an existing workflow and associated resources
   */
  async deleteWorkflow(workflowId) {
    const response = await api.delete(`/workflows/${workflowId}`);
    return response.data;
  },

  /**
   * Enable a disabled/paused workflow
   */
  async enableWorkflow(workflowId) {
    const response = await api.post(`/workflows/${workflowId}/enable`);
    return response.data?.workflow || null;
  },

  /**
   * Disable an active workflow
   */
  async disableWorkflow(workflowId) {
    const response = await api.post(`/workflows/${workflowId}/disable`);
    return response.data?.workflow || null;
  },
};

export default workflowService;

