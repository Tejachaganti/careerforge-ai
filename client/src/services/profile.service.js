import api from "./api";

/**
 * Profile & Profile Intelligence API Service
 */
const profileService = {
  async getProfile() {
    const response = await api.get("/profile");
    return response.data || null;
  },

  async updateProfile(data) {
    const response = await api.put("/profile", data);
    return response.data || null;
  },

  async getLinkedInAnalysis() {
    try {
      const response = await api.get("/linkedin/latest");
      return response.data?.data || null;
    } catch {
      return null;
    }
  },

  async analyzeLinkedIn(data) {
    const response = await api.post("/linkedin/analyze", data);
    return response.data?.data || null;
  },

  async getGitHubAnalysis() {
    try {
      const response = await api.get("/github/latest");
      return response.data?.data || null;
    } catch {
      return null;
    }
  },

  async analyzeGitHub(data) {
    const response = await api.post("/github/analyze", data);
    return response.data?.data || null;
  },

  async getPortfolioAnalysis() {
    try {
      const response = await api.get("/portfolio/latest");
      return response.data?.data || null;
    } catch {
      return null;
    }
  },

  async analyzePortfolio(data) {
    const response = await api.post("/portfolio/analyze", data);
    return response.data?.data || null;
  },

  async getCareerEvidence() {
    try {
      const response = await api.get("/profile/evidence");
      return response.data?.data || null;
    } catch {
      return null;
    }
  },

  async compareCareerEvidence(jobRequirements) {
    const response = await api.post("/profile/evidence/compare", { jobRequirements });
    return response.data?.data || null;
  },
};

export default profileService;


