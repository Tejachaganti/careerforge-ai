import api from "./api";

const jobAlertsService = {
  async list() { return (await api.get("/job-alerts")).data?.data || []; },
  async create(payload) { return (await api.post("/job-alerts", payload)).data?.data; },
  async update(id, payload) { return (await api.put(`/job-alerts/${id}`, payload)).data?.data; },
  async pause(id) { return (await api.patch(`/job-alerts/${id}/pause`)).data?.data; },
  async resume(id) { return (await api.patch(`/job-alerts/${id}/resume`)).data?.data; },
  async remove(id) { return (await api.delete(`/job-alerts/${id}`)).data?.data; },
};

export default jobAlertsService;
