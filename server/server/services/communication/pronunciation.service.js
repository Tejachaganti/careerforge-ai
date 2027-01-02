"use strict";

const { speechToTextService, validateAudioInput } = require("../voice/speechToText.service");
const { communicationService } = require("./communication.service");
const { analyzeFillerWords } = require("./communicationScenarios");

function cleanText(value) {
  return String(value || "")
    .replace(/\u0000/g, "")
    .trim();
}

function normalizeWords(text) {
  return cleanText(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function calculateReadingAccuracy(spokenText, referenceText) {
  const spokenWords = normalizeWords(spokenText);
  const referenceWords = normalizeWords(referenceText);

  if (referenceWords.length === 0) return null;

  const referenceWordCounts = {};
  for (const w of referenceWords) {
    referenceWordCounts[w] = (referenceWordCounts[w] || 0) + 1;
  }

  let matched = 0;
  const missingWords = [];
  const extraWords = [];

  const spokenCounts = {};
  for (const w of spokenWords) {
    spokenCounts[w] = (spokenCounts[w] || 0) + 1;
    if (referenceWordCounts[w] && spokenCounts[w] <= referenceWordCounts[w]) {
      matched += 1;
    } else {
      extraWords.push(w);
    }
  }

  for (const w of referenceWords) {
    if (!spokenCounts[w] || spokenCounts[w] === 0) {
      if (!missingWords.includes(w)) missingWords.push(w);
    }
  }

  const accuracyRate = Math.min(
    Math.max(Math.round((matched / referenceWords.length) * 100), 0),
    100
  );

  return {
    accuracyRate,
    expectedWordCount: referenceWords.length,
    spokenWordCount: spokenWords.length,
    matchedCount: matched,
    missingWords: missingWords.slice(0, 5),
    extraWords: extraWords.slice(0, 5),
  };
}

function calculatePacingMetrics(wordCount, audioSize, durationSeconds = null) {
  let estimatedDurationSec = durationSeconds;

  if (!estimatedDurationSec || estimatedDurationSec <= 0) {
    if (audioSize > 0) {
      const durationFromBytes = Math.round(audioSize / 8000);
      const minDuration = Math.max(1, Math.round(wordCount / 3.5));
      const maxDuration = Math.max(3, Math.round(wordCount / 1.2));
      estimatedDurationSec = Math.min(Math.max(durationFromBytes, minDuration), maxDuration);
    } else {
      estimatedDurationSec = Math.max(2, Math.round(wordCount / 2.3));
    }
  }

  const durationMin = Math.max(estimatedDurationSec / 60, 0.05);
  const wpm = Math.round(wordCount / durationMin);

  let paceScore = 85;
  let paceAssessment = "Moderate, conversational tempo";
  let paceAdvice = "Good speaking tempo; keep conversational cadence steady.";

  if (wpm >= 130 && wpm <= 165) {
    paceScore = 95;
    paceAssessment = "Optimal professional pace";
    paceAdvice = `Cadence at ~${wpm} WPM matches ideal executive and interview delivery.`;
  } else if (wpm > 165 && wpm <= 185) {
    paceScore = 80;
    paceAssessment = "Brisk tempo";
    paceAdvice = `Slightly brisk delivery (~${wpm} WPM); insert deliberate breath pauses between key technical concepts.`;
  } else if (wpm > 185) {
    paceScore = 70;
    paceAssessment = "Rapid tempo";
    paceAdvice = `Fast delivery (~${wpm} WPM); slowing down slightly enhances articulation and listener retention.`;
  } else if (wpm >= 100 && wpm < 130) {
    paceScore = 82;
    paceAssessment = "Measured tempo";
    paceAdvice = `Measured pace (~${wpm} WPM); projects clarity, though picking up tempo slightly can convey more energy.`;
  } else {
    paceScore = 65;
    paceAssessment = "Hesitant tempo";
    paceAdvice = `Slow cadence (~${wpm} WPM); try practicing complete thoughts without pausing between individual words.`;
  }

  return {
    estimatedDurationSeconds: estimatedDurationSec,
    wordsPerMinute: wpm,
    paceScore,
    paceAssessment,
    paceAdvice,
  };
}

class PronunciationService {
  constructor({
    sttService = speechToTextService,
    commService = communicationService,
  } = {}) {
    this.sttService = sttService;
    this.commService = commService;
  }

  async analyze({
    audio,
    transcript = "",
    referenceText = "",
    userId = null,
    sessionId = null,
    mode = "casual",
    durationSeconds = null,
  }) {
    let cleanTranscriptValue = cleanText(transcript);
    let transcriptionSource = "client_provided";
    let transcriptionNotice = null;

    if (audio) {
      try {
        const sttResult = await this.sttService.transcribe(audio);
        if (sttResult?.transcript && sttResult.transcript.trim()) {
          cleanTranscriptValue = cleanText(sttResult.transcript);
          transcriptionSource = `server_stt_${sttResult.provider || "whisper"}`;
        } else if (!cleanTranscriptValue) {
          const err = new Error("No intelligible speech detected in audio recording.");
          err.statusCode = 400;
          err.code = "EMPTY_TRANSCRIPT";
          throw err;
        }
      } catch (sttErr) {
        if (cleanTranscriptValue && cleanTranscriptValue.length > 0) {
          transcriptionSource = "browser_speech_recognition";
          transcriptionNotice =
            "Server STT was unavailable; evaluated speech from browser transcription.";
        } else {
          const err = new Error(sttErr.message || "Speech-to-text processing failed.");
          err.statusCode = sttErr.statusCode || 502;
          err.code = sttErr.code || "STT_FAILURE";
          throw err;
        }
      }
    }

    if (!cleanTranscriptValue) {
      const err = new Error("No intelligible speech detected in audio recording.");
      err.statusCode = 400;
      err.code = "EMPTY_TRANSCRIPT";
      throw err;
    }

    if (cleanTranscriptValue.length > 5000) {
      const err = new Error("Transcript cannot exceed 5000 characters.");
      err.statusCode = 400;
      err.code = "TRANSCRIPT_TOO_LONG";
      throw err;
    }

    const detectedFillers = analyzeFillerWords(cleanTranscriptValue);
    const wordList = normalizeWords(cleanTranscriptValue);
    const wordCount = wordList.length;
    const audioSize = audio?.size || audio?.buffer?.length || 0;
    const pacingMetrics = calculatePacingMetrics(wordCount, audioSize, durationSeconds);

    const readingAccuracy = referenceText
      ? calculateReadingAccuracy(cleanTranscriptValue, referenceText)
      : null;

    let evaluation = null;
    try {
      evaluation = await this.commService.respond({
        userId,
        sessionId,
        message: cleanTranscriptValue,
        mode,
        inputMode: "voice",
      });
    } catch {
      evaluation = this.commService.buildDeterministicFallback({
        text: cleanTranscriptValue,
        mode,
        inputMode: "voice",
      });
    }

    const feedbackList = [pacingMetrics.paceAdvice];

    if (detectedFillers.length > 0) {
      feedbackList.push(
        `Detected filler words: "${detectedFillers.join('", "')}". Reducing fillers improves authority and fluency.`
      );
    } else {
      feedbackList.push(
        "Minimal or zero filler words detected; delivery is direct and articulate."
      );
    }

    if (readingAccuracy) {
      if (readingAccuracy.accuracyRate >= 90) {
        feedbackList.push(
          `Excellent reading accuracy (${readingAccuracy.accuracyRate}%). Clear articulation of prompt vocabulary.`
        );
      } else {
        feedbackList.push(
          `Reading accuracy: ${readingAccuracy.accuracyRate}%. Review missed words: ${readingAccuracy.missingWords.join(", ")}.`
        );
      }
    }

    const clarityScore = evaluation?.clarityScore ?? 82;
    if (clarityScore >= 85) {
      feedbackList.push("Clear syntactic articulation with strong sentence structure.");
    }

    return {
      pronunciationScore: null,
      clarityScore,
      paceScore: pacingMetrics.paceScore,
      pauseScore: null,
      transcript: cleanTranscriptValue,
      fillerWords: detectedFillers,
      pronunciationFeedback: feedbackList,
      status: "completed",
      pronunciation: {
        available: false,
        reason:
          "The configured speech service provides transcription and linguistic evaluation, but not acoustic phoneme-level pronunciation assessment.",
      },
      transcriptionSource,
      ...(transcriptionNotice ? { transcriptionNotice } : {}),
      audioMetrics: {
        wordCount,
        estimatedDurationSeconds: pacingMetrics.estimatedDurationSeconds,
        wordsPerMinute: pacingMetrics.wordsPerMinute,
        paceAssessment: pacingMetrics.paceAssessment,
      },
      ...(readingAccuracy ? { readingAccuracy } : {}),
      evaluation: {
        overallScore: evaluation?.overallScore ?? 80,
        fluencyScore: evaluation?.fluencyScore ?? 80,
        grammarScore: evaluation?.grammarScore ?? 80,
        vocabularyScore: evaluation?.vocabularyScore ?? 80,
        clarityScore,
        relevanceScore: evaluation?.relevanceScore ?? 85,
        confidenceScore: evaluation?.confidenceScore ?? 80,
        grammarFeedback: evaluation?.grammarFeedback || [],
        vocabularyFeedback: evaluation?.vocabularyFeedback || [],
        fluencyFeedback: evaluation?.fluencyFeedback || "",
        improvedAnswer: evaluation?.improvedAnswer || "",
        correctedSentence: evaluation?.correctedSentence || "",
        reply: evaluation?.reply || "",
      },
    };
  }
}

module.exports = {
  PronunciationService,
  pronunciationService: new PronunciationService(),
  calculateReadingAccuracy,
  calculatePacingMetrics,
  validateAudioInput,
};
