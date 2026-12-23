import api, { getApiError } from "./api";

export const navigationService = {
  async getPreferences() {
    try {
      const { data } = await api.get("/navigation/preferences");
      return data;
    } catch (err) {
      console.warn("Could not load navigation preferences:", getApiError(err));
      return {
        hiddenItems: [],
        orderedItems: [],
        version: 1,
        isCustomized: false,
      };
    }
  },

  async updatePreferences({ hiddenItems, orderedItems }) {
    const { data } = await api.put("/navigation/preferences", {
      hiddenItems,
      orderedItems,
    });
    window.dispatchEvent(
      new CustomEvent("careerforge:nav-updated", { detail: data })
    );
    return data;
  },

  async resetPreferences() {
    const { data } = await api.post("/navigation/preferences/reset");
    window.dispatchEvent(
      new CustomEvent("careerforge:nav-updated", { detail: data })
    );
    return data;
  },
};

export default navigationService;

