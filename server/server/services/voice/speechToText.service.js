"use strict";

const SUPPORTED_AUDIO_MIMES = new Set([
  "audio/webm",
  "audio/wav",
  "audio/wave",
  "audio/x-wav",
  "audio/mpeg",
  "audio/mp3",
  "audio/ogg",
  "audio/opus",
  "audio/m4a",
  "audio/x-m4a",
  "audio/mp4",
  "audio/aac",
  "audio/flac",
]);

const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB

function getAudioExtension(mimetype = "", filename = "") {
  const mime = String(mimetype).toLowerCase().split(";")[0].trim();
  const extFromMime = {
    "audio/webm": "webm",
    "audio/wav": "wav",
    "audio/wave": "wav",
    "audio/x-wav": "wav",
    "audio/mpeg": "mp3",
    "audio/mp3": "mp3",
    "audio/ogg": "ogg",
    "audio/opus": "ogg",
    "audio/m4a": "m4a",
    "audio/x-m4a": "m4a",
    "audio/mp4": "m4a",
    "audio/aac": "aac",
    "audio/flac": "flac",
  }[mime];

  if (extFromMime) return extFromMime;

  if (filename) {
    const parts = filename.toLowerCase().split(".");
    if (parts.length > 1) {
      const ext = parts[parts.length - 1];
      if (["webm", "wav", "mp3", "ogg", "m4a", "aac", "flac", "mp4"].includes(ext)) {
        return ext;
      }
    }
  }

  return "wav";
}

function validateAudioInput(file) {
  if (!file) {
    const err = new Error("Audio file is required.");
    err.statusCode = 400;
    err.code = "MISSING_AUDIO";
    throw err;
  }

  const buffer = file.buffer || (Buffer.isBuffer(file) ? file : null);
  const size = file.size !== undefined ? file.size : buffer?.length || 0;

  if (!buffer || size === 0) {
    const err = new Error("Audio recording is empty or corrupt.");
    err.statusCode = 400;
    err.code = "EMPTY_AUDIO";
    throw err;
  }

  if (size > MAX_AUDIO_BYTES) {
    const err = new Error("Audio file cannot exceed 10 MB.");
    err.statusCode = 400;
    err.code = "FILE_TOO_LARGE";
    throw err;
  }

  const mimetype = String(file.mimetype || "").toLowerCase().split(";")[0].trim();
  const isAudioMime = mimetype.startsWith("audio/") || SUPPORTED_AUDIO_MIMES.has(mimetype);

  if (file.mimetype && !isAudioMime) {
    const err = new Error("Only audio files are allowed (e.g., .webm, .wav, .mp3, .ogg, .m4a).");
    err.statusCode = 400;
    err.code = "INVALID_AUDIO_FORMAT";
    throw err;
  }

  return {
    buffer,
    size,
    mimetype: mimetype || "audio/wav",
    originalname: file.originalname || "recording.wav",
  };
}

class SpeechToTextService {
  constructor({ customProvider = null, defaultTimeoutMs = 20000 } = {}) {
    this.customProvider = customProvider;
    this.defaultTimeoutMs = defaultTimeoutMs;
  }

  /**
   * Set a custom provider for testing or alternative integrations
   */
  setProvider(provider) {
    this.customProvider = provider;
  }

  /**
   * Determine available active provider configuration
   */
  getActiveProviderConfig() {
    if (this.customProvider) {
      return { type: "custom", handler: this.customProvider };
    }

    if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim()) {
      return {
        type: "openai",
        endpoint: "https://api.openai.com/v1/audio/transcriptions",
        apiKey: process.env.OPENAI_API_KEY.trim(),
        model: process.env.OPENAI_WHISPER_MODEL || "whisper-1",
      };
    }

    if (process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.trim()) {
      return {
        type: "groq",
        endpoint: "https://api.groq.com/openai/v1/audio/transcriptions",
        apiKey: process.env.GROQ_API_KEY.trim(),
        model: process.env.GROQ_WHISPER_MODEL || "whisper-large-v3",
      };
    }

    if (process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_API_KEY.trim()) {
      return {
        type: "openrouter",
        endpoint: "https://openrouter.ai/api/v1/audio/transcriptions",
        apiKey: process.env.OPENROUTER_API_KEY.trim(),
        model: process.env.OPENROUTER_WHISPER_MODEL || "openai/whisper-large-v3",
      };
    }

    return null;
  }

  /**
   * Transcribe an audio recording buffer to text
   * @param {Object} audioFile - Express/Multer file object or { buffer, mimetype, originalname }
   * @param {Object} options - Optional parameters { language, prompt }
   * @returns {Promise<{ transcript: string, provider: string, durationSeconds?: number }>}
   */
  async transcribe(audioFile, options = {}) {
    const validated = validateAudioInput(audioFile);
    const providerConfig = this.getActiveProviderConfig();

    if (!providerConfig) {
      const err = new Error("No speech-to-text provider configured on the server.");
      err.statusCode = 503;
      err.code = "PROVIDER_NOT_CONFIGURED";
      throw err;
    }

    if (providerConfig.type === "custom") {
      try {
        const customResult = await providerConfig.handler(validated, options);
        if (typeof customResult === "string") {
          return {
            transcript: customResult.trim(),
            provider: "custom",
          };
        }
        return {
          transcript: String(customResult?.transcript || "").trim(),
          provider: customResult?.provider || "custom",
          confidence: customResult?.confidence ?? null,
        };
      } catch (customErr) {
        const err = new Error(`STT custom provider error: ${customErr.message}`);
        err.statusCode = customErr.statusCode || 502;
        err.code = "STT_PROVIDER_FAILURE";
        throw err;
      }
    }

    const format = getAudioExtension(validated.mimetype, validated.originalname);
    const filename = `recording.${format}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.defaultTimeoutMs);

    try {
      let response;
      if (providerConfig.type === "openrouter") {
        response = await fetch(providerConfig.endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${providerConfig.apiKey}`,
          },
          body: JSON.stringify({
            model: providerConfig.model,
            input_audio: {
              data: validated.buffer.toString("base64"),
              format,
            },
          }),
          signal: controller.signal,
        });
      } else {
        const formData = new FormData();
        const fileBlob = new Blob([validated.buffer], { type: validated.mimetype });
        formData.append("file", fileBlob, filename);
        formData.append("model", providerConfig.model);
        if (options.language) {
          formData.append("language", options.language);
        }
        if (options.prompt) {
          formData.append("prompt", options.prompt.slice(0, 1000));
        }

        response = await fetch(providerConfig.endpoint, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${providerConfig.apiKey}`,
          },
          body: formData,
          signal: controller.signal,
        });
      }

      clearTimeout(timeout);

      if (!response.ok) {
        let errorData = null;
        try {
          errorData = await response.json();
        } catch {
          errorData = null;
        }

        const status = response.status;
        const errMsg = errorData?.error?.message || errorData?.message || `Provider responded with status ${status}`;

        const err = new Error(`Speech-to-text service error: ${errMsg}`);
        err.statusCode = status === 401 || status === 403 ? 503 : 502;
        err.code = status === 402 ? "INSUFFICIENT_CREDITS" : "STT_PROVIDER_FAILURE";
        throw err;
      }

      const result = await response.json();
      const rawText = result?.text || result?.transcript || "";
      const cleanText = String(rawText).trim();

      return {
        transcript: cleanText,
        provider: providerConfig.type,
        model: providerConfig.model,
      };
    } catch (fetchErr) {
      clearTimeout(timeout);

      if (fetchErr.name === "AbortError") {
        const err = new Error("Speech-to-text request timed out after 20 seconds.");
        err.statusCode = 504;
        err.code = "STT_TIMEOUT";
        throw err;
      }

      if (fetchErr.statusCode) {
        throw fetchErr;
      }

      const err = new Error(`Speech-to-text network failure: ${fetchErr.message}`);
      err.statusCode = 502;
      err.code = "STT_NETWORK_FAILURE";
      throw err;
    }
  }
}

const speechToTextService = new SpeechToTextService();

module.exports = {
  SpeechToTextService,
  speechToTextService,
  validateAudioInput,
  getAudioExtension,
};
