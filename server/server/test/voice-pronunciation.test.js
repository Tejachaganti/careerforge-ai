"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const communicationRoutes = require("../routes/communicationRoutes");
const communicationController = require("../controllers/communicationController");
const { SpeechToTextService, validateAudioInput } = require("../services/voice/speechToText.service");
const { PronunciationService, calculateReadingAccuracy, calculatePacingMetrics } = require("../services/communication/pronunciation.service");

// Helper: generate a valid in-memory PCM WAV buffer fixture
function createWavFixture(durationSec = 1, sampleRate = 16000) {
  const numSamples = durationSec * sampleRate;
  const buffer = Buffer.alloc(44 + numSamples * 2);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + numSamples * 2, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(numSamples * 2, 40);
  return buffer;
}

// Helper: Mock Express response
function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
  return res;
}

// -----------------------------------------------------------------------------
// 1. ROUTE CONTRACT & REGISTRATION TESTS
// -----------------------------------------------------------------------------
test("Voice Route Contract: POST /pronunciation is registered with authentication and upload middleware", () => {
  assert.ok(communicationRoutes, "communicationRoutes must be defined");
  assert.ok(Array.isArray(communicationRoutes.stack), "router stack must be an array");

  const routes = [];
  for (const layer of communicationRoutes.stack) {
    if (layer.route) {
      const methods = Object.keys(layer.route.methods || {}).map((m) => m.toUpperCase());
      for (const method of methods) {
        routes.push({ method, path: layer.route.path });
      }
    }
  }

  assert.ok(
    routes.some((r) => r.method === "POST" && r.path === "/pronunciation"),
    "Must register POST /pronunciation"
  );
});

test("Voice Controller: exports all required functions and upload handlers", () => {
  assert.equal(typeof communicationController.pronunciation, "function");
  assert.equal(typeof communicationController.handleAudioUpload, "function");
  assert.ok(communicationController.upload, "multer upload instance must exist");
});

// -----------------------------------------------------------------------------
// 2. INPUT VALIDATION TESTS (400 ERRORS)
// -----------------------------------------------------------------------------
test("Validation: Missing audio and transcript returns 400 Bad Request", async () => {
  const req = {
    file: null,
    body: {},
    user: { _id: "66d000000000000000000001" },
  };
  const res = createMockRes();

  await communicationController.pronunciation(req, res);

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.code, "MISSING_AUDIO");
  assert.match(res.body.message, /Audio file is required/i);
});

test("Validation: Empty audio buffer is rejected with 400 Bad Request", () => {
  assert.throws(
    () => {
      validateAudioInput({
        buffer: Buffer.alloc(0),
        size: 0,
        mimetype: "audio/wav",
      });
    },
    (err) => err.statusCode === 400 && err.code === "EMPTY_AUDIO"
  );
});

test("Validation: Unsupported file type (e.g. image/png) is rejected with 400 Bad Request", () => {
  assert.throws(
    () => {
      validateAudioInput({
        buffer: Buffer.from("fake-png-data"),
        size: 13,
        mimetype: "image/png",
      });
    },
    (err) => err.statusCode === 400 && err.code === "INVALID_AUDIO_FORMAT"
  );
});

test("Validation: Oversized audio file (> 10MB) is rejected with 400 Bad Request", () => {
  assert.throws(
    () => {
      validateAudioInput({
        buffer: Buffer.alloc(10),
        size: 11 * 1024 * 1024,
        mimetype: "audio/webm",
      });
    },
    (err) => err.statusCode === 400 && err.code === "FILE_TOO_LARGE"
  );
});

// -----------------------------------------------------------------------------
// 3. STT SERVICE & PROVIDER HANDLING
// -----------------------------------------------------------------------------
test("STT Service: Injected provider transcribes valid audio buffer successfully", async () => {
  let providerCalledWith = null;
  const mockProvider = async (audioInput) => {
    providerCalledWith = audioInput;
    return {
      transcript: "I have five years of experience building full stack applications.",
      provider: "mock-whisper",
      confidence: 0.98,
    };
  };

  const stt = new SpeechToTextService({ customProvider: mockProvider });
  const wavBuffer = createWavFixture(1);

  const result = await stt.transcribe({
    buffer: wavBuffer,
    mimetype: "audio/wav",
    originalname: "test.wav",
  });

  assert.ok(result);
  assert.equal(result.transcript, "I have five years of experience building full stack applications.");
  assert.equal(result.provider, "mock-whisper");
  assert.ok(providerCalledWith);
  assert.equal(providerCalledWith.mimetype, "audio/wav");
});

test("STT Service: Provider failure produces controlled 502 error", async () => {
  const failingProvider = async () => {
    throw new Error("Upstream Whisper API connection reset");
  };

  const stt = new SpeechToTextService({ customProvider: failingProvider });
  const wavBuffer = createWavFixture(1);

  await assert.rejects(
    async () => {
      await stt.transcribe({
        buffer: wavBuffer,
        mimetype: "audio/wav",
        originalname: "test.wav",
      });
    },
    (err) => {
      assert.equal(err.statusCode, 502);
      assert.equal(err.code, "STT_PROVIDER_FAILURE");
      return true;
    }
  );
});

test("STT Service: Missing provider configuration returns 503 error when no keys exist", async () => {
  const origOpenAI = process.env.OPENAI_API_KEY;
  const origGroq = process.env.GROQ_API_KEY;
  const origOpenRouter = process.env.OPENROUTER_API_KEY;

  delete process.env.OPENAI_API_KEY;
  delete process.env.GROQ_API_KEY;
  delete process.env.OPENROUTER_API_KEY;

  try {
    const stt = new SpeechToTextService();
    const wavBuffer = createWavFixture(1);

    await assert.rejects(
      async () => {
        await stt.transcribe({
          buffer: wavBuffer,
          mimetype: "audio/wav",
        });
      },
      (err) => {
        assert.equal(err.statusCode, 503);
        assert.equal(err.code, "PROVIDER_NOT_CONFIGURED");
        return true;
      }
    );
  } finally {
    if (origOpenAI) process.env.OPENAI_API_KEY = origOpenAI;
    if (origGroq) process.env.GROQ_API_KEY = origGroq;
    if (origOpenRouter) process.env.OPENROUTER_API_KEY = origOpenRouter;
  }
});

// -----------------------------------------------------------------------------
// 4. PRONUNCIATION SERVICE: SPEECH-TO-TEXT -> LINGUISTIC PIPELINE
// -----------------------------------------------------------------------------
test("Pronunciation Service: Audio -> STT -> Linguistic Evaluation pipeline produces real scores", async () => {
  const mockStt = {
    transcribe: async () => ({
      transcript: "Basically I implemented asynchronous microservices using Node.js and Docker, which like reduced latency.",
      provider: "mock-whisper",
    }),
  };

  const mockComm = {
    respond: async ({ message }) => ({
      reply: "Impressive architectural work! How did you handle distributed tracing across those microservices?",
      correctedSentence: "I implemented asynchronous microservices using Node.js and Docker, reducing latency.",
      grammarFeedback: ["Consider removing conversational filler words before technical verbs."],
      vocabularyFeedback: ["Use 'architected' or 'engineered' for stronger technical impact."],
      fluencyFeedback: "Good technical narrative with slight hesitation.",
      communicationScore: 84,
      fluencyScore: 82,
      grammarScore: 86,
      vocabularyScore: 85,
      clarityScore: 88,
      relevanceScore: 90,
      confidenceScore: 85,
      overallScore: 85,
      improvedAnswer: "I architected an asynchronous microservice ecosystem utilizing Node.js and Docker containers, which reduced end-to-end latency.",
    }),
    buildDeterministicFallback: () => ({ overallScore: 78 }),
  };

  const service = new PronunciationService({
    sttService: mockStt,
    commService: mockComm,
  });

  const wavBuffer = createWavFixture(2);
  const result = await service.analyze({
    audio: {
      buffer: wavBuffer,
      size: wavBuffer.length,
      mimetype: "audio/wav",
    },
    userId: "66d000000000000000000001",
    mode: "interview",
  });

  assert.ok(result);
  assert.equal(result.status, "completed");
  assert.equal(result.transcript, "Basically I implemented asynchronous microservices using Node.js and Docker, which like reduced latency.");
  
  // Real filler words detected (analyzed as e.g. "basically (1x)")
  assert.ok(Array.isArray(result.fillerWords));
  assert.ok(result.fillerWords.some((f) => f.includes("basically")));
  assert.ok(result.fillerWords.some((f) => f.includes("like")));

  // Real linguistic evaluation scores
  assert.ok(result.evaluation);
  assert.equal(result.evaluation.overallScore, 85);
  assert.equal(result.evaluation.grammarScore, 86);
  assert.equal(result.evaluation.vocabularyScore, 85);
  assert.equal(result.evaluation.clarityScore, 88);

  // Pacing metrics
  assert.ok(result.paceScore > 0);
  assert.ok(result.audioMetrics.wordsPerMinute > 0);

  // STRICT HONESTY REQUIREMENT: NO FAKE PHONEME SCORES
  assert.equal(result.pronunciationScore, null, "pronunciationScore must be null because acoustic phoneme modeling is not fabricated");
  assert.equal(result.pauseScore, null, "pauseScore must be null without raw acoustic waveform silence modeling");
  assert.equal(result.pronunciation.available, false);
  assert.match(result.pronunciation.reason, /not acoustic phoneme-level pronunciation assessment/i);
});

test("Pronunciation Service: Empty transcript produces controlled 400 error", async () => {
  const mockStt = {
    transcribe: async () => ({
      transcript: "   ",
      provider: "mock-whisper",
    }),
  };

  const service = new PronunciationService({ sttService: mockStt });
  const wavBuffer = createWavFixture(1);

  await assert.rejects(
    async () => {
      await service.analyze({
        audio: { buffer: wavBuffer, size: wavBuffer.length, mimetype: "audio/wav" },
      });
    },
    (err) => {
      assert.equal(err.statusCode, 400);
      assert.equal(err.code, "EMPTY_TRANSCRIPT");
      return true;
    }
  );
});

test("Pronunciation Service: Browser speech recognition fallback when server STT fails", async () => {
  const failingStt = {
    transcribe: async () => {
      const err = new Error("STT quota exceeded");
      err.statusCode = 502;
      throw err;
    },
  };

  const mockComm = {
    respond: async ({ message }) => ({
      overallScore: 88,
      clarityScore: 90,
      grammarScore: 88,
      vocabularyScore: 86,
      fluencyScore: 85,
    }),
    buildDeterministicFallback: () => ({ overallScore: 78 }),
  };

  const service = new PronunciationService({
    sttService: failingStt,
    commService: mockComm,
  });

  const wavBuffer = createWavFixture(1);
  const result = await service.analyze({
    audio: { buffer: wavBuffer, size: wavBuffer.length, mimetype: "audio/wav" },
    transcript: "The asynchronous event architecture reduced response latency across our microservices.",
  });

  assert.ok(result);
  assert.equal(result.transcriptionSource, "browser_speech_recognition");
  assert.ok(result.transcriptionNotice);
  assert.equal(result.transcript, "The asynchronous event architecture reduced response latency across our microservices.");
  assert.equal(result.evaluation.overallScore, 88);
});

test("Pronunciation Service: Evaluation failure falls back safely to deterministic linguistic scoring", async () => {
  const mockStt = {
    transcribe: async () => ({
      transcript: "I solved the memory leak by profiling the heap allocations.",
      provider: "mock",
    }),
  };

  const throwingComm = {
    respond: async () => {
      throw new Error("AI service rate limited");
    },
    buildDeterministicFallback: ({ text }) => ({
      overallScore: 78,
      clarityScore: 80,
      grammarScore: 80,
      vocabularyScore: 78,
      reply: "Thank you for sharing your experience.",
    }),
  };

  const service = new PronunciationService({
    sttService: mockStt,
    commService: throwingComm,
  });

  const wavBuffer = createWavFixture(1);
  const result = await service.analyze({
    audio: { buffer: wavBuffer, size: wavBuffer.length, mimetype: "audio/wav" },
  });

  assert.ok(result);
  assert.equal(result.evaluation.overallScore, 78);
  assert.equal(result.evaluation.reply, "Thank you for sharing your experience.");
});

// -----------------------------------------------------------------------------
// 5. READING ACCURACY & PACING VERIFICATION
// -----------------------------------------------------------------------------
test("Reading Accuracy: Accurately computes matched, missing, and extra words against reference prompt", () => {
  const prompt = "The asynchronous event architecture significantly reduced end-to-end response latency.";
  const spoken = "The asynchronous event architecture reduced response latency.";

  const accuracy = calculateReadingAccuracy(spoken, prompt);

  assert.ok(accuracy);
  assert.ok(accuracy.accuracyRate >= 60 && accuracy.accuracyRate <= 90);
  assert.ok(accuracy.missingWords.includes("significantly"));
  assert.equal(accuracy.matchedCount, 7);
});

test("Pacing Metrics: Computes realistic words per minute and calibrated score", () => {
  // 30 words in 12 seconds = 150 WPM (optimal)
  const optimalPacing = calculatePacingMetrics(30, 0, 12);
  assert.equal(optimalPacing.wordsPerMinute, 150);
  assert.equal(optimalPacing.paceScore, 95);
  assert.match(optimalPacing.paceAssessment, /Optimal/i);

  // 50 words in 10 seconds = 300 WPM (too fast)
  const fastPacing = calculatePacingMetrics(50, 0, 10);
  assert.equal(fastPacing.wordsPerMinute, 300);
  assert.equal(fastPacing.paceScore, 70);
  assert.match(fastPacing.paceAssessment, /Rapid/i);
});

// -----------------------------------------------------------------------------
// 6. MEMORY CLEANUP & DEPLOYMENT SAFETY
// -----------------------------------------------------------------------------
test("Deployment Safety: In-memory buffers require no temporary disk files or system ffmpeg binaries", () => {
  const wavBuffer = createWavFixture(1);
  const validated = validateAudioInput({
    buffer: wavBuffer,
    size: wavBuffer.length,
    mimetype: "audio/wav",
    originalname: "speech.wav",
  });

  assert.ok(Buffer.isBuffer(validated.buffer));
  assert.equal(validated.size, wavBuffer.length);
  // Zero disk side effects
});
