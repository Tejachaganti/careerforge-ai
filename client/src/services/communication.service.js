import api from "./api";

export const SUPPORTED_LANGUAGES = [
  { code: "en", name: "English", nativeName: "English", speechCode: "en-US" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు", speechCode: "te-IN" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी", speechCode: "hi-IN" },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்", speechCode: "ta-IN" },
  { code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ", speechCode: "kn-IN" },
  { code: "ml", name: "Malayalam", nativeName: "മലയാളം", speechCode: "ml-IN" },
  { code: "bn", name: "Bengali", nativeName: "বাংলা", speechCode: "bn-IN" },
  { code: "mr", name: "Marathi", nativeName: "मराठी", speechCode: "mr-IN" },
];

export const CONVERSATION_SCENARIOS = [
  {
    id: "daily",
    label: "Daily Conversation",
    mode: "casual",
    category: "Everyday",
    defaultPrompt: "Hey! Great to connect with you today. What did you do yesterday?",
  },
  {
    id: "job_interview",
    label: "Job Interview",
    mode: "interview",
    category: "Interview",
    defaultPrompt: "Welcome to today's interview! Could you please introduce yourself and tell me a bit about your professional background?",
  },
  {
    id: "software_developer",
    label: "Software Developer",
    mode: "workplace",
    category: "Technical",
    defaultPrompt: "Hi there! Let's talk about your recent technical project. What technologies did you build it with, and what architectural decisions did you make?",
  },
  {
    id: "hr_conversation",
    label: "HR Conversation",
    mode: "interview",
    category: "HR & Culture",
    defaultPrompt: "Hello! To help us understand your career aspirations, what kind of work environment and culture do you thrive in?",
  },
  {
    id: "workplace",
    label: "Workplace English",
    mode: "workplace",
    category: "Professional",
    defaultPrompt: "Good morning! Can you give me a concise status update on your current milestone and let me know if there are any blockers?",
  },
  {
    id: "phone_conversation",
    label: "Phone Conversation",
    mode: "casual",
    category: "Everyday",
    defaultPrompt: "Hi there! Thanks for taking my call. Do you have a couple of minutes to discuss our upcoming project schedule?",
  },
  {
    id: "travel",
    label: "Travel",
    mode: "casual",
    category: "Travel",
    defaultPrompt: "Hello! Welcome to our travel assistance desk. Where are you planning your next journey, and how can I help you?",
  },
  {
    id: "shopping",
    label: "Shopping",
    mode: "casual",
    category: "Customer Service",
    defaultPrompt: "Hello, welcome to our store! Are you looking for anything specific today, or would you like some recommendations?",
  },
  {
    id: "college",
    label: "College",
    mode: "casual",
    category: "Academics",
    defaultPrompt: "Hey! How are your college classes going this semester? What projects are you working on right now?",
  },
  {
    id: "free",
    label: "Free Conversation",
    mode: "casual",
    category: "Open",
    defaultPrompt: "Hi! We can talk about anything you'd like today. What would you like to discuss?",
  },
];

// Fast dictionary for common educational & QA phrases
const TRANSLATION_MAP = {
  "నాకు ఉద్యోగం కావాలి": "I am looking for a job.",
  "నాకు ఉద్యోగం కావాలి.": "I am looking for a job.",
  "నాకు ఇంటర్వ్యూకి సిద్ధం కావాలి": "I need to prepare for an interview.",
  "నాకు ఇంటర్వ్యూకి సిద్ధం కావాలి.": "I need to prepare for an interview.",
  "I am looking for a software job.": "నేను సాఫ్ట్వేర్ ఉద్యోగం కోసం చూస్తున్నాను.",
  "I am looking for a job.": "నాకు ఉద్యోగం కావాలి.",
  "I need to prepare for an interview.": "నాకు ఇంటర్వ్యూకి సిద్ధం కావాలి.",
};

const communicationService = {
  /**
   * Detect language script of a given text.
   */
  detectLanguage(text = "") {
    if (!text || typeof text !== "string") return "en";
    const trimmed = text.trim();
    if (/[\u0C00-\u0C7F]/.test(trimmed)) return "te"; // Telugu
    if (/[\u0B80-\u0BFF]/.test(trimmed)) return "ta"; // Tamil
    if (/[\u0C80-\u0CFF]/.test(trimmed)) return "kn"; // Kannada
    if (/[\u0D00-\u0D7F]/.test(trimmed)) return "ml"; // Malayalam
    if (/[\u0980-\u09FF]/.test(trimmed)) return "bn"; // Bengali
    if (/[\u0900-\u097F]/.test(trimmed)) return "hi"; // Hindi / Marathi (Devanagari)
    return "en";
  },

  /**
   * Translate text between practice and support languages.
   */
  async translateText({ text, toLanguage = "en", fromLanguage = "auto" }) {
    if (!text || !text.trim()) return "";
    const clean = text.trim();

    // Check fast cache map
    if (TRANSLATION_MAP[clean]) {
      return TRANSLATION_MAP[clean];
    }

    const targetLangObj =
      SUPPORTED_LANGUAGES.find((l) => l.code === toLanguage) ||
      SUPPORTED_LANGUAGES[0];
    const sourceLangObj = SUPPORTED_LANGUAGES.find((language) => language.code === fromLanguage);
    const sourceLanguageHint = sourceLangObj
      ? `The source text is in ${sourceLangObj.name}.`
      : "Detect the source language from the text.";

    try {
      const prompt = `${sourceLanguageHint} Translate the following text naturally into ${targetLangObj.name} (${targetLangObj.nativeName}).
Preserve conversational context, tone, and natural phrasing. Do NOT use word-by-word literal translation.
Return ONLY the translated text without commentary or markdown quotes.

Text:
"${clean}"`;

      const response = await api.post("/ai/ask", { prompt });
      const raw =
        response.data?.answer ||
        response.data?.reply ||
        (typeof response.data?.message === "string" ? response.data.message : null) ||
        response.data?.session?.messages?.slice(-1)[0]?.content ||
        (typeof response.data === "string" ? response.data : "");

      const result = String(raw || "").replace(/^```[a-z]*\s*/i, "").replace(/\s*```$/i, "").trim();
      return result || clean;
    } catch (err) {
      console.warn("Translation fallback:", err.message);
      return TRANSLATION_MAP[clean] || clean;
    }
  },

  /**
   * Create a new communication session personalized to candidate's target role.
   */
  async createSession({ mode = "casual", targetRole = "" } = {}) {
    const response = await api.post("/communication/session", {
      mode,
      targetRole,
    });
    return response.data?.data || response.data;
  },

  /**
   * Get current user's active in-progress communication session.
   */
  async getActiveSession() {
    const response = await api.get("/communication/session/active");
    return response.data?.data || response.data?.session || response.data;
  },

  /**
   * Submit a conversational turn to a session.
   */
  async sendTurn(sessionId, { message, mode, conversation = [] } = {}) {
    const response = await api.post(`/communication/session/${sessionId}/turn`, {
      message,
      mode,
      conversation,
    });
    return response.data?.data || response.data;
  },

  /**
   * Complete the communication session and obtain comprehensive session summary.
   */
  async completeSession(sessionId) {
    const response = await api.post(`/communication/session/${sessionId}/complete`);
    return response.data?.data || response.data;
  },

  /**
   * Retrieve a communication session by id.
   */
  async getSession(sessionId) {
    const response = await api.get(`/communication/session/${sessionId}`);
    return response.data?.data || response.data;
  },

  /**
   * Get communication session history.
   */
  async getHistory({ mode, limit = 20 } = {}) {
    const params = {};
    if (mode) params.mode = mode;
    if (limit) params.limit = limit;
    const response = await api.get("/communication/history", { params });
    return response.data?.data || response.data;
  },

  /**
   * Get longitudinal performance metrics and trends.
   */
  async getPerformance() {
    const response = await api.get("/communication/performance");
    return response.data?.data || response.data?.performance || response.data;
  },

  /**
   * Send a conversational message (backwards-compatible).
   */
  async sendMessage({ message, conversation = [], mode = "casual", sessionId }) {
    const response = await api.post("/communication/conversation", {
      message,
      conversation,
      mode,
      sessionId,
    });
    return response.data?.data || response.data;
  },

  /**
   * Upload recorded audio blob for pronunciation, reading accuracy, and speaking analysis.
   */
  async analyzePronunciation({ audioBlob, transcript = "", referenceText = "", mode = "casual", durationSeconds = null } = {}) {
    const formData = new FormData();
    if (audioBlob) {
      formData.append("audio", audioBlob, "recording.webm");
    }
    if (transcript) {
      formData.append("transcript", transcript);
    }
    if (referenceText) {
      formData.append("referenceText", referenceText);
    }
    if (mode) {
      formData.append("mode", mode);
    }
    if (durationSeconds != null) {
      formData.append("durationSeconds", String(durationSeconds));
    }

    const response = await api.post("/communication/pronunciation", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  },
};

export const detectLanguage = (text) => communicationService.detectLanguage(text);
export const translateText = (params) => communicationService.translateText(params);

export default communicationService;
