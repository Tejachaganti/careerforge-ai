"use strict";

const {
  learningContentService,
} = require("../services/learning/content/learningContent.service");

const {
  transcriptService,
} = require("../services/learning/content/transcript.service");

const {
  learningSummaryService,
  SUMMARY_CACHE_VERSION,
  fingerprintTranscript,
} = require("../services/learning/content/learningSummary.service");
const tutorGrounding = require("../services/learning/content/youtubeTutorGrounding");


const addYouTubeContent = async (req, res) => {
  try {
    const {
      skill,
      sourceUrl,
      title = "",
      description = "",
      language = null,
      metadata = {},
    } = req.body || {};

    if (!skill) {
      return res.status(400).json({
        success: false,
        message: "skill is required.",
      });
    }

    if (!sourceUrl) {
      return res.status(400).json({
        success: false,
        message: "sourceUrl is required.",
      });
    }

    if (!transcriptService.validateSource(sourceUrl)) {
      return res.status(400).json({
        success: false,
        message: "A valid YouTube URL is required.",
      });
    }

    const requestedVideoId = transcriptService.extractVideoId(sourceUrl);

    /*
     * Create or reuse the LearningContent record.
     */
    const content =
      await learningContentService.createContent({
        userId: req.user._id,
        skill,
        sourceUrl,
        sourceType: "youtube",
        title,
        description,
        metadata,
      });

      /*
     * If transcript and summary already exist, avoid
     * downloading and re-summarizing.
     */
    if (
      content.processingStatus === "completed" &&
      content.transcript &&
      content.metadata?.youtubeTutorIndex?.version === SUMMARY_CACHE_VERSION &&
      content.metadata?.youtubeTutorIndex?.videoId === requestedVideoId &&
      content.metadata?.youtubeTutorIndex?.transcriptFingerprint === fingerprintTranscript({
        videoId: requestedVideoId,
        language: content.transcriptLanguage,
        durationSeconds: content.durationSeconds,
        segments: content.segments,
      })
    ) {
      return res.status(200).json({
        success: true,
        data: {
          _id: content._id,
          contentId: content._id,
          skill: content.skill,
          sourceUrl: content.sourceUrl,
          sourceType: content.sourceType,
          title: content.title,
          processingStatus:
            content.processingStatus,
          transcript:
            content.transcript,
          transcriptLanguage:
            content.transcriptLanguage,
          durationSeconds:
            content.durationSeconds,
          summary:
            content.summary || "",
          structuredSummary:
            content.structuredSummary || null,
          chunkCount:
            content.chunkCount,
          segments: content.segments || [],
          metadata: content.metadata || {},
          cached: true,
        },
      });
    }

    /*
     * Mark content as processing before
     * contacting YouTube.
     */
    await learningContentService.updateProcessingStatus({
      contentId: content._id,
      status: "processing",
    });

    try {
      const transcript =
        await transcriptService.getTranscript({
          url: sourceUrl,
          language,
        });

      if (transcript.videoId !== requestedVideoId) {
        throw new Error("The retrieved transcript does not match the requested YouTube video.");
      }
      const transcriptLanguage = tutorGrounding.detectTranscriptLanguageCode(
        transcript.transcript,
        transcript.language || "auto"
      );

      // Fetch YouTube video metadata (oEmbed title, author, thumbnail) if title was not given
      let resolvedTitle = title ? String(title).trim() : (content.title || "");
      let resolvedAuthor = "";
      let resolvedThumbnail = "";

      try {
        const meta = await transcriptService.fetchMetadata(transcript.videoId);
        if (meta) {
          if (!resolvedTitle && meta.title) {
            resolvedTitle = meta.title;
          }
          resolvedAuthor = meta.author || meta.channel || "";
          resolvedThumbnail = meta.thumbnailUrl || "";
        }
      } catch (_) {}

      if (!resolvedTitle) {
        resolvedTitle = `${skill.charAt(0).toUpperCase() + skill.slice(1)} Tutorial (${transcript.videoId})`;
      }

      let summaryText = "";
      let structuredSummary = null;
      let summarySource = "ai";

      try {
        const summaryResult =
          await learningSummaryService.summarizeVideo({
            videoId: transcript.videoId,
            language: transcriptLanguage,
            durationSeconds: transcript.durationSeconds,
            segments: transcript.segments,
          });

        summaryText = summaryResult?.summary || "";
        if (!summaryText.trim()) {
          throw new Error("AI video summarization returned an empty summary.");
        }
        structuredSummary = parseStructuredSummary(
          summaryText,
          transcript.transcript
        );
      } catch (sumErr) {
        summarySource = "fallback";
        console.warn(
          `[LearningContent] AI video summarization fallback (${sumErr?.code || "ERROR"}):`,
          sumErr.message
        );
        summaryText = generateDeterministicVideoSummary({
          title: resolvedTitle,
          skill,
          transcript: transcript.transcript,
          segments: transcript.segments,
        });
        structuredSummary = parseStructuredSummary(
          summaryText,
          transcript.transcript
        );
      }

      const transcriptFingerprint = fingerprintTranscript({
        videoId: transcript.videoId,
        language: transcriptLanguage,
        durationSeconds: transcript.durationSeconds,
        segments: transcript.segments,
      });
      const tutorIndex = {
        version: SUMMARY_CACHE_VERSION,
        videoId: transcript.videoId,
        transcriptFingerprint,
        source: String(process.env.LEARNING_AI_MODE || "").toLowerCase() === "mock" ? "mock" : summarySource,
        conceptsExtracted: summarySource === "ai" && structuredSummary?.concepts?.length > 0,
      };

      // Persist title, transcript, language, and identity before chunk creation
      // so every chunk and vector receives the correct source metadata.
      const saved = await learningContentService.saveTranscript({
        contentId: content._id,
        transcript: transcript.transcript,
        transcriptLanguage,
        durationSeconds: transcript.durationSeconds,
        summary: summaryText,
        structuredSummary,
        chunkCount: 0,
        segments: transcript.segments,
        title: resolvedTitle,
        metadata: {
          ...(content.metadata || {}),
          author: resolvedAuthor,
          channel: resolvedAuthor,
          thumbnailUrl: resolvedThumbnail,
          youtubeVideoId: transcript.videoId,
          youtubeTutorIndex: tutorIndex,
        },
      });

      // Index chunks into LearningChunk for grounded Q&A with segment-aware timestamps
      let chunkCount = 0;
      let vectorStatus = "FAILED";
      let indexedChunks = 0;
      let requestedChunks = 0;
      try {
        const { learningChunkService } = require("../services/learning/content/learningChunk.service");
        const chunkRes = await learningChunkService.createChunksFromSegments({
          userId: req.user._id,
          contentId: content._id,
          segments: transcript.segments,
          targetChunkCharLength: 1000,
        });
        chunkCount = chunkRes.chunkCount;
        requestedChunks = chunkCount;

        try {
          const { learningRagService } = require("../services/learning/rag/learningRag.service");
          const ragResult = await learningRagService.indexContent({
            userId: req.user._id,
            contentId: content._id,
          });
          vectorStatus = ragResult.vectorStatus || ragResult.status || "FAILED";
          indexedChunks = Number(ragResult.indexedChunks || 0);
          requestedChunks = Number(ragResult.requestedChunks || requestedChunks);
        } catch (ragIdxErr) {
          console.warn(
            "[LearningContent] Vector RAG index warning:",
            ragIdxErr.message
          );
          const partial = ragIdxErr?.partialResult;
          indexedChunks = Number(partial?.indexedChunks || 0);
          requestedChunks = Number(partial?.requestedChunks || requestedChunks);
          vectorStatus = partial?.status || (ragIdxErr?.code === "AI_CREDITS_EXHAUSTED" ? "EMBEDDING_UNAVAILABLE" : "FAILED");
        }
      } catch (chunkErr) {
        vectorStatus = "FAILED";
        console.warn(
          "[LearningContent] Chunk indexing warning:",
          chunkErr.message
        );
      }

      const LearningContent = require("../models/learning/LearningContent");
      await LearningContent.findByIdAndUpdate(content._id, {
        chunkCount,
        $set: {
          "metadata.vectorStatus": vectorStatus,
          "metadata.vectorReason": vectorStatus === "EMBEDDING_UNAVAILABLE" ? "EMBEDDING_UNAVAILABLE" : null,
          "metadata.indexedChunks": indexedChunks,
          "metadata.requestedChunks": requestedChunks,
          "metadata.transcriptStatus": "TRANSCRIPT_READY",
          "metadata.aiStatus": summarySource === "ai" ? "AI_GENERATED" : "AI_UNAVAILABLE",
        },
      });

      return res.status(201).json({
        success: true,
        data: {
          _id: saved._id,
          contentId: saved._id,
          skill: saved.skill,
          sourceUrl: saved.sourceUrl,
          sourceType: saved.sourceType,
          title: saved.title,
          processingStatus:
            saved.processingStatus,
          transcript:
            saved.transcript,
          transcriptLanguage:
            saved.transcriptLanguage,
          durationSeconds:
            saved.durationSeconds,
          summary:
            saved.summary || summaryText,
          structuredSummary:
            saved.structuredSummary || structuredSummary,
          chunkCount:
            chunkCount || saved.chunkCount || 0,
          segments: saved.segments || transcript.segments || [],
          metadata: {
            ...(saved.metadata || {}),
            vectorStatus,
            vectorReason: vectorStatus === "EMBEDDING_UNAVAILABLE" ? "EMBEDDING_UNAVAILABLE" : null,
            indexedChunks,
            requestedChunks,
            transcriptStatus: "TRANSCRIPT_READY",
            aiStatus: summarySource === "ai" ? "AI_GENERATED" : "AI_UNAVAILABLE",
          },
          cached: false,
        },
      });

    } catch (error) {

      await learningContentService.updateProcessingStatus({
        contentId: content._id,
        status: "failed",
        processingError:
          error?.message ||
          "Transcript extraction failed.",
      });

      throw error;
    }

  } catch (error) {

    console.error(
      "LEARNING YOUTUBE CONTENT ERROR:",
      error
    );

    return res.status(400).json({
      success: false,
      message:
        error?.message ||
        "Unable to process YouTube learning content.",
    });
  }
};


const getLearningContent = async (req, res) => {
  try {

    const {
      contentId,
    } = req.params;

    const content =
      await learningContentService.getContent({
        userId: req.user._id,
        contentId,
      });

    if (
      content &&
      content.sourceType === "youtube" &&
      content.sourceUrl &&
      (!Array.isArray(content.segments) || content.segments.length === 0)
    ) {
      try {
        const transcriptData = await transcriptService.getTranscript({
          url: content.sourceUrl,
        });
        if (
          transcriptData &&
          Array.isArray(transcriptData.segments) &&
          transcriptData.segments.length > 0
        ) {
          content.segments = transcriptData.segments;
          if (!content.transcript) content.transcript = transcriptData.transcript;
          if (!content.durationSeconds) content.durationSeconds = transcriptData.durationSeconds;
          if (!content.transcriptLanguage) content.transcriptLanguage = transcriptData.transcriptLanguage;
          if (typeof content.save === "function") {
            await content.save();
          }
        }
      } catch (tErr) {
        console.warn("[getLearningContent] Auto-populating transcript warning:", tErr.message);
      }
    }

    return res.status(200).json({
      success: true,
      data: content,
    });

  } catch (error) {

    console.error(
      "GET LEARNING CONTENT ERROR:",
      error
    );

    return res.status(404).json({
      success: false,
      message:
        error?.message ||
        "Learning content not found.",
    });
  }
};


const getUserLearningContent = async (req, res) => {
  try {

    const {
      skill,
    } = req.query;

    const content =
      await learningContentService.getUserContent({
        userId: req.user._id,
        skill,
      });

    return res.status(200).json({
      success: true,
      data: content,
    });

  } catch (error) {

    console.error(
      "GET USER LEARNING CONTENT ERROR:",
      error
    );

    return res.status(400).json({
      success: false,
      message:
        error?.message ||
        "Unable to retrieve learning content.",
    });
  }
};


const askContentQuestion = async (req, res) => {
  try {
    const { contentId } = req.params;
    const { question, conversationHistory = [], preferredLanguage, language } = req.body || {};

    if (!question || typeof question !== "string" || !question.trim()) {
      return res.status(400).json({
        success: false,
        message: "A valid question is required.",
      });
    }

    const content = await learningContentService.getContent({
      userId: req.user._id,
      contentId,
    });

    if (!content) {
      return res.status(404).json({
        success: false,
        message: "Learning content not found.",
      });
    }

    let videoId;
    try {
      videoId = transcriptService.extractVideoId(content.sourceUrl);
    } catch (_) {
      return res.status(409).json({ success: false, message: "This saved learning item has no verifiable YouTube video identity." });
    }
    if (content.metadata?.youtubeVideoId && content.metadata.youtubeVideoId !== videoId) {
      return res.status(409).json({ success: false, message: "The saved transcript identity does not match the selected video. Reprocess this video before asking grounded questions." });
    }

    const transcriptFingerprint = fingerprintTranscript({
      videoId,
      language: content.transcriptLanguage,
      durationSeconds: content.durationSeconds,
      segments: content.segments,
    });
    const concepts = content.structuredSummary?.concepts || [];
    const verifiedIndex = tutorGrounding.isVideoSummaryVerified(content, videoId, transcriptFingerprint);
    const explicitConceptNumber = tutorGrounding.extractConceptReference(question, [], concepts);
    const conceptNumber = explicitConceptNumber || (verifiedIndex
      ? tutorGrounding.extractConceptReference(question, conversationHistory, concepts)
      : null);
    let requestedConcept = null;
    if (conceptNumber) {
      if (!verifiedIndex) {
        return res.status(200).json({ success: true, data: {
          contentId: content._id,
          question: question.trim(),
          answer: "This video does not have a verified, transcript-grounded concept list yet. Its saved analysis used a generic fallback, so I can’t reliably identify Key Concept " + conceptNumber + ". Reprocess the video to extract its concepts, then ask again.",
          citations: [],
          isGrounded: false,
        } });
      }
      requestedConcept = tutorGrounding.resolveConcept(concepts, conceptNumber);
      if (!requestedConcept) {
        return res.status(200).json({ success: true, data: {
          contentId: content._id,
          question: question.trim(),
          answer: `This video has ${concepts.length} verified concepts. Key Concept ${conceptNumber} was not extracted, so I can’t explain it reliably.`,
          citations: [],
          isGrounded: false,
        } });
      }
    }

    // Augmented search query if question is short or refers to previous conversation context
    let searchQuery = requestedConcept
      ? `${requestedConcept.text} ${question.trim()}`
      : question.trim();
    if (Array.isArray(conversationHistory) && conversationHistory.length > 0) {
      const lastUser = [...conversationHistory].reverse().find((m) => m.role === "user");
      if (lastUser && (searchQuery.length < 25 || /\b(that|this|it|they|them|more|why|how|example|explain|continue|previous|disadvantage|advantage|benefit|difference|else|further|detail|step)\b/i.test(searchQuery))) {
        searchQuery = `${lastUser.content} ${searchQuery}`;
      }
    }

    // Keep transcript chunks as the only answer evidence. A summary is not a
    // substitute for a matched, timestamped passage.
    let candidateChunks = [];

    const mongoose = require("mongoose");
    const LearningChunk = require("../models/learning/LearningChunk");
    const canQueryChunks = mongoose.connection.readyState === 1 || LearningChunk.find !== mongoose.Model.find;

    // If question specifies a timestamp (e.g. "around 20 minutes" or "at 15:30"),
    // retrieve the timestamped chunk directly to ground time-specific questions.
    const targetSeconds = tutorGrounding.extractTimestampReferenceSeconds(question);
    if (Number.isFinite(targetSeconds) && targetSeconds >= 0 && canQueryChunks) {
      try {
        const mapChunk = (c) => ({
          text: c.text,
          metadata: {
            ...(c.metadata || {}),
            userId: c.metadata?.userId || c.userId || req.user._id,
            contentId: c.metadata?.contentId || c.contentId || content._id,
            videoId: c.metadata?.videoId || videoId,
            startSeconds: c.metadata?.startSeconds ?? c.startSeconds,
            endSeconds: c.metadata?.endSeconds ?? c.endSeconds,
            startTimeFormatted: c.metadata?.startTimeFormatted || c.startTimeFormatted,
            endTimeFormatted: c.metadata?.endTimeFormatted || c.endTimeFormatted,
          },
        });
        const timeChunks = await LearningChunk.find({
          contentId: content._id,
          userId: req.user._id,
          $or: [
            {
              "metadata.startSeconds": { $lte: targetSeconds + 30 },
              "metadata.endSeconds": { $gte: Math.max(0, targetSeconds - 30) },
            },
            {
              startSeconds: { $lte: targetSeconds + 30 },
              endSeconds: { $gte: Math.max(0, targetSeconds - 30) },
            },
          ],
        }).limit(2);
        if (timeChunks && timeChunks.length > 0) {
          candidateChunks.push(...timeChunks.map(mapChunk));
        } else {
          const allChunks = await LearningChunk.find({
            contentId: content._id,
            userId: req.user._id,
          }).sort({ "metadata.startSeconds": 1 }).limit(500);
          if (allChunks && allChunks.length > 0) {
            let best = allChunks[0];
            let bestDist = Math.abs(((best.metadata?.startSeconds ?? best.startSeconds) ?? 0) - targetSeconds);
            for (const c of allChunks) {
              const sec = (c.metadata?.startSeconds ?? c.startSeconds) ?? 0;
              const dist = Math.abs(sec - targetSeconds);
              if (dist < bestDist) {
                best = c;
                bestDist = dist;
              }
            }
            candidateChunks.push(mapChunk(best));
          }
        }
      } catch (_) {}
    }

    try {
      const { learningRagService } = require("../services/learning/rag/learningRag.service");
      const retrieved = await learningRagService.retrieve({
        query: searchQuery,
        userId: req.user._id,
        contentId: content._id,
        skill: content.skill,
        k: 4,
      });

      const validRag = (Array.isArray(retrieved) ? retrieved : [])
        .filter((r) => r.score == null || r.score >= 0.25)
        .map((r) => ({ text: r.text, metadata: r.metadata }));
      candidateChunks.push(...validRag);
    } catch (_) {
      // Vector store lookup failed or offline; will use raw chunks below
    }

    // If semantic retrieval is unavailable or yielded no results, use lexical matching
    // against chunks from this exact user and content record across the full video.
    if (candidateChunks.length === 0) {
      try {
        let chunks = null;
        if (typeof learningContentService.getChunks === "function") {
          chunks = await learningContentService.getChunks({
            contentId: content._id,
            userId: req.user._id,
          });
        }
        if ((!chunks || chunks.length === 0) && canQueryChunks) {
          chunks = await LearningChunk.find({
            contentId: content._id,
            userId: req.user._id,
          })
            .sort({ chunkIndex: 1 })
            .limit(500);
        }

        if (chunks && chunks.length > 0) {
          const scored = chunks
            .map((c) => {
              return { chunk: c, score: tutorGrounding.lexicalScore(c.text, searchQuery) };
            })
            .sort((a, b) => b.score - a.score);

          const matching = scored.filter((s) => s.score >= (requestedConcept ? 2 : 1));
          if (matching.length > 0) {
            const topChunks = matching.slice(0, 3);
            candidateChunks = topChunks.map((item) => ({
              text: item.chunk.text,
              metadata: {
                ...(item.chunk.metadata || {}),
                userId: item.chunk.metadata?.userId || item.chunk.userId || req.user._id,
                contentId: item.chunk.metadata?.contentId || item.chunk.contentId || content._id,
                videoId: item.chunk.metadata?.videoId || videoId,
                startSeconds: item.chunk.metadata?.startSeconds ?? item.chunk.startSeconds,
                endSeconds: item.chunk.metadata?.endSeconds ?? item.chunk.endSeconds,
                startTimeFormatted: item.chunk.metadata?.startTimeFormatted || item.chunk.startTimeFormatted,
                endTimeFormatted: item.chunk.metadata?.endTimeFormatted || item.chunk.endTimeFormatted,
              },
            }));
          }
        }
      } catch (__) {}
    }

    if (candidateChunks.length === 0 && Array.isArray(content.segments) && content.segments.length > 0) {
      const { formatTimestamp } = require("../services/learning/content/learningChunk.service");
      const scoredSegments = content.segments.map((seg, idx) => {
        const startSec = Math.round(Number(seg.start || 0));
        const endSec = Math.round(startSec + Number(seg.duration || 10));
        const score = tutorGrounding.lexicalScore(seg.text || "", searchQuery);
        return { seg, idx, startSec, endSec, score };
      });

      let matchingCenters = scoredSegments.filter((s) => s.score > 0).sort((a, b) => b.score - a.score);

      if (Number.isFinite(targetSeconds) && targetSeconds >= 0) {
        const closest = [...scoredSegments].sort(
          (a, b) => Math.abs(a.startSec - targetSeconds) - Math.abs(b.startSec - targetSeconds)
        )[0];
        if (closest) {
          matchingCenters = [closest];
        }
      } else if (matchingCenters.length === 0 && requestedConcept) {
        // If concept is known, locate by concept number or timeline anchor
        const timeline = content.structuredSummary?.timeline || [];
        const conceptIdx = Number(requestedConcept.number || 1) - 1;
        const anchor = timeline[conceptIdx] || timeline[0];
        if (anchor && anchor.time) {
          const anchorSec = tutorGrounding.extractTimestampReferenceSeconds(anchor.time);
          if (Number.isFinite(anchorSec)) {
            const anchorCenter = [...scoredSegments].sort(
              (a, b) => Math.abs(a.startSec - anchorSec) - Math.abs(b.startSec - anchorSec)
            )[0];
            if (anchorCenter) matchingCenters = [anchorCenter];
          }
        }
      }

      if (matchingCenters.length > 0) {
        // Construct up to 3 coherent narrative windows around top matches (spanning ~30-60s each)
        const chosenWindows = [];
        for (const center of matchingCenters) {
          const centerSec = center.startSec;
          // Check if already covered by an existing window within 45s
          const tooClose = chosenWindows.some((w) => Math.abs(w.startSec - centerSec) < 45);
          if (tooClose) continue;

          const windowStartIdx = Math.max(0, center.idx - 6);
          const windowEndIdx = Math.min(content.segments.length - 1, center.idx + 10);
          const slice = content.segments.slice(windowStartIdx, windowEndIdx + 1);
          if (!slice.length) continue;

          const winStart = Math.round(Number(slice[0].start || 0));
          const lastSeg = slice[slice.length - 1];
          const winEnd = Math.round(Number(lastSeg.start || 0) + Number(lastSeg.duration || 10));
          const winText = slice.map((s) => String(s.text || "").trim()).filter(Boolean).join(" ");

          chosenWindows.push({
            startSec: winStart,
            endSec: winEnd,
            text: winText,
          });
          if (chosenWindows.length >= 3) break;
        }

        candidateChunks = chosenWindows.map((w) => ({
          text: w.text,
          metadata: {
            userId: req.user._id,
            contentId: content._id,
            videoId,
            startSeconds: w.startSec,
            endSeconds: w.endSec,
            startTimeFormatted: formatTimestamp(w.startSec),
            endTimeFormatted: formatTimestamp(w.endSec),
          },
        }));
      }
    }

    const scopedChunks = tutorGrounding.timestampedEvidence(candidateChunks, {
      userId: req.user._id,
      contentId: content._id,
      videoId,
      durationSeconds: content.durationSeconds,
    });
    const evidence = tutorGrounding.makeEvidenceContext(scopedChunks);
    if (evidence.length === 0) {
      return res.status(200).json({
        success: true,
        data: {
          contentId: content._id,
          question: question.trim(),
          answer: "I cannot find supporting transcript passages in this video for a reliable answer to this question.",
          citations: [],
          isGrounded: false,
        },
      });
    }

    const trimmedQuestion = question.trim();
    const qLower = trimmedQuestion.toLowerCase();
    const langInput = String(preferredLanguage || language || "").trim().toLowerCase();
    const explicitTelugu = qLower.includes("in telugu") || qLower.includes("తెలుగు") || langInput === "te" || langInput === "telugu";
    const explicitHindi = qLower.includes("in hindi") || qLower.includes("हिन्दी") || langInput === "hi" || langInput === "hindi";
    const requestedLanguage = explicitTelugu ? "Telugu" : explicitHindi ? "Hindi" : "English";
    const requestedEnglish = requestedLanguage === "English";

    let answer = "";
    try {
      const AI = require("../ai");
      const generateTutorAnswer = req.app?.locals?.learningTutorGenerate || AI.generate;
      let historyContext = "";
      if (Array.isArray(conversationHistory) && conversationHistory.length > 0) {
        const recentTurns = conversationHistory.slice(-4);
        historyContext = "Recent conversation context (for resolving follow-up references only):\n" + recentTurns
          .filter((m) => m && typeof m.content === "string")
          .map((m) => `${m.role === "assistant" || m.role === "tutor" ? "Tutor" : "Learner"}: ${m.content.slice(0, 600)}`)
          .join("\n") + "\n\n";
      }

      const evidenceText = evidence
        .map((item) => `[Evidence ${item.id} | ${item.timestamp} | ${item.startSeconds}-${item.endSeconds}s]\n${String(item.text || "").slice(0, 750)}`)
        .join("\n\n");
      const conceptInstruction = requestedConcept
        ? `The user refers to verified Key Concept ${requestedConcept.number}: ${requestedConcept.text}. Treat this text as an index label only; use transcript evidence below to explain it.`
        : "Answer the user's question using transcript evidence below.";

      const languageInstruction = requestedEnglish
        ? "The transcript may be Telugu or another language. The user requested an English explanation: translate only relevant evidence internally and answer in clear English. Never copy raw transcript text, internal labels, or prompt instructions into the answer."
        : `The user requested an explanation in ${requestedLanguage}. Explain in clear, natural ${requestedLanguage}. Preserve standard technical terms such as SELECT, JOIN, Primary Key, Foreign Key, WHERE, API, and React. Never translate technical terms unnecessarily or copy raw prompt labels into the answer.`;

      const prompt = `You are the CareerForge AI Learning Tutor. The selected video is ${content.title || "an educational video"} (YouTube ID ${videoId}).
${conceptInstruction}
${languageInstruction}
Use only the timestamped transcript passages below for factual claims. If they do not support the requested concept, say that the available transcript evidence is insufficient. Do not replace a specific concept question with an overall video summary.
If the instructor demonstrates or mentions a practical real-life example in the transcript passages (such as phone gallery, Instagram, restaurant, items, etc.), explain that video-derived example and cite the supporting evidence. If no specific example is in the video passages, provide a clear illustrative example and explicitly label it as an illustrative example not shown in the video.
Add an inline citation marker such as [Evidence 1] after each factual explanation that the cited passage supports. At least one inline citation marker must be included. Do not cite evidence that does not support the claim.

Timestamped transcript evidence:
${evidenceText}

${historyContext}Candidate Question:
${trimmedQuestion}

Grounded Tutor Answer:`;

      answer = await generateTutorAnswer(prompt, {
        systemPrompt:
          "You are a concise, factual technical learning tutor. Only make claims supported by supplied transcript passages. Respect requested answer language, preserve technical terminology, and include inline citations [Evidence N].",
        temperature: 0.1,
        maxPromptTokens: 8000,
        maxTokens: 2800,
        modelKwargs: { reasoning: { effort: "low" } },
      });
    } catch (error) {
      console.warn("[LearningTutor] Grounded answer generation failed:", error?.message || error);
      return res.status(200).json({ success: true, data: {
        contentId: content._id,
        question: question.trim(),
        answer: "I found relevant transcript passages but couldn’t generate a reliable explanation just now. Please retry the question.",
        citations: [],
        isGrounded: false,
      } });
    }

    const responseCitations = tutorGrounding.citationsUsedInAnswer(answer, evidence);
    let normalizedAnswer = String(answer || "").trim();
    const hasInvalidLanguage = requestedEnglish && tutorGrounding.containsIndicTranscriptText(normalizedAnswer);

    // Normalize timestamp citations into standard CareerForge [Evidence N] markers
    if (responseCitations.length > 0) {
      for (const item of responseCitations) {
        if (item.timestamp && !normalizedAnswer.includes(`[Evidence ${item.id}]`)) {
          const escapedTimestamp = item.timestamp.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          const timeRegex = new RegExp("(?:\\[|\\()?\\s*" + escapedTimestamp + "\\s*(?:\\]|\\))?", "g");
          if (timeRegex.test(normalizedAnswer)) {
            normalizedAnswer = normalizedAnswer.replace(timeRegex, `[Evidence ${item.id}]`);
          }
        }
      }
    }

    if (!normalizedAnswer || hasInvalidLanguage || responseCitations.length === 0) {
      return res.status(200).json({ success: true, data: {
        contentId: content._id,
        question: question.trim(),
        answer: requestedEnglish
          ? "I couldn’t produce an English explanation with verifiable transcript citations. Please retry or ask about a different passage."
          : "I couldn’t produce a grounded explanation with verifiable transcript citations. Please retry or ask about a different passage.",
        citations: [],
        isGrounded: false,
      } });
    }

    return res.status(200).json({
      success: true,
      data: {
        contentId: content._id,
        question: question.trim(),
        answer: normalizedAnswer,
        citations: responseCitations,
        isGrounded: true,
      },
    });
  } catch (error) {
    console.error("ASK CONTENT QUESTION ERROR:", error);
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to process question.",
    });
  }
};

function parseStructuredSummary(summaryText, rawTranscript = "") {
  if (!summaryText || typeof summaryText !== "string") {
    return {
      overview: "",
      keyPoints: [],
      concepts: [],
      takeaways: [],
      topics: [],
    };
  }

  const sanitizedText = summaryText
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/<thought>[\s\S]*?<\/thought>/gi, "")
    .replace(/\[thinking\][\s\S]*?\[\/thinking\]/gi, "")
    .replace(/\[thought\][\s\S]*?\[\/thought\]/gi, "")
    .replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, "")
    .trim();

  const lines = sanitizedText.split("\n");
  const keyPoints = [];
  const concepts = [];
  const takeaways = [];
  const topics = [];
  let overview = "";
  let currentSection = "overview";

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const lower = trimmed.toLowerCase();
    const heading = lower
      .replace(/^#+\s*/, "")
      .replace(/^\*\*|\*\*:?$/g, "")
      .replace(/:$/, "")
      .trim();
    if (
      lower.startsWith("# overview") ||
      lower.startsWith("# summary") ||
      lower.startsWith("### overview") ||
      heading === "overview" || heading === "video overview" || heading === "summary"
    ) {
      currentSection = "overview";
      continue;
    } else if (
      lower.startsWith("# key concepts") ||
      lower.startsWith("## key concepts") ||
      lower.startsWith("# concepts") ||
      heading === "key concepts" || heading === "concepts"
    ) {
      currentSection = "concepts";
      continue;
    } else if (
      lower.startsWith("# practical knowledge") ||
      lower.startsWith("# key points") ||
      lower.startsWith("## key points") ||
      lower.startsWith("# quick revision") ||
      heading === "practical knowledge" || heading === "key points" || heading === "quick revision" ||
      heading === "important examples" || heading === "examples" || heading === "important timestamps" ||
      heading === "step-by-step explanations" || heading === "complete explanation" || heading === "what you will learn"
    ) {
      currentSection = "keyPoints";
      continue;
    } else if (
      lower.startsWith("# final takeaway") ||
      lower.startsWith("# takeaway") ||
      lower.startsWith("## takeaways") ||
      heading === "final takeaway" || heading === "takeaway" || heading === "takeaways"
    ) {
      currentSection = "takeaways";
      continue;
    } else if (
      lower.startsWith("# topics") ||
      lower.startsWith("## topics") ||
      lower.startsWith("# logical chapters") ||
      lower.startsWith("# chapters") ||
      lower.startsWith("## chapters") ||
      heading === "topics" || heading === "chapters" || heading === "logical chapters & timeline"
    ) {
      currentSection = "topics";
      continue;
    }

    if (
      trimmed.startsWith("- ") ||
      trimmed.startsWith("* ") ||
      /^\d+\.\s/.test(trimmed)
    ) {
      const itemText = trimmed.replace(/^[-*]\s+|\d+\.\s+/, "").trim();
      if (currentSection === "concepts") {
        concepts.push(itemText);
      } else if (currentSection === "takeaways") {
        takeaways.push(itemText);
      } else if (currentSection === "topics") {
        topics.push(itemText);
      } else {
        keyPoints.push(itemText);
      }
    } else if (trimmed.startsWith("## ")) {
      const conceptHeading = trimmed.replace(/^#+\s+/, "").replace(/^\d+[.)]\s*/, "").trim();
      if (currentSection === "concepts") {
        concepts.push(conceptHeading);
      } else {
        keyPoints.push(conceptHeading);
      }
    } else if (currentSection === "concepts") {
      if (concepts.length > 0) concepts[concepts.length - 1] = `${concepts[concepts.length - 1]}: ${trimmed}`;
      else concepts.push(trimmed);
    } else if (currentSection === "takeaways" && !trimmed.startsWith("#")) {
      takeaways.push(trimmed);
    } else if (currentSection === "overview" && !overview) {
      overview = trimmed;
    }
  }

  if (!overview) {
    for (const line of lines) {
      const t = line.trim();
      if (t && !t.startsWith("#") && !t.startsWith("-") && !t.startsWith("*")) {
        overview = t;
        break;
      }
    }
  }

  return {
    overview: overview || summaryText.slice(0, 300),
    keyPoints: keyPoints.slice(0, 8),
    concepts: concepts.slice(0, 8),
    takeaways: takeaways.slice(0, 6),
    topics: topics.slice(0, 6),
  };
}

function generateDeterministicVideoSummary({ title, skill, transcript, segments } = {}) {
  const safeTitle = title && typeof title === "string" ? title.trim() : "This video";
  const durationSec = Array.isArray(segments) && segments.length > 0
    ? Math.round(Number(segments[segments.length - 1]?.start || 0) + Number(segments[segments.length - 1]?.duration || 0))
    : 0;
  const durationText = durationSec > 0 ? ` (${Math.round(durationSec / 60)} minutes)` : "";

  return `# OVERVIEW
An automatic summary could not be generated for this video. Its original transcript has been saved for "${safeTitle}"${durationText}, but video-specific concepts are unavailable until analysis succeeds.

# KEY CONCEPTS

# FINAL TAKEAWAY
Retry video analysis to create a transcript-grounded summary and concept list, or use grounded Q&A with direct transcript timestamps.`;
}

const reindexContent = async (req, res) => {
  try {
    const { contentId } = req.params;
    if (!contentId) {
      return res.status(400).json({ success: false, message: "contentId is required." });
    }

    const LearningContent = require("../models/learning/LearningContent");
    const content = await LearningContent.findOne({ _id: contentId, userId: req.user._id });
    if (!content) {
      return res.status(404).json({ success: false, message: "Learning content not found." });
    }

    const { learningRagService } = require("../services/learning/rag/learningRag.service");
    let vectorStatus = "EMBEDDING_UNAVAILABLE";
    let indexedChunks = 0;
    let requestedChunks = content.chunkCount || 0;

    try {
      const ragResult = await learningRagService.indexContent({
        userId: req.user._id,
        contentId: content._id,
        force: true,
      });
      vectorStatus = ragResult.vectorStatus || ragResult.status || "FAILED";
      indexedChunks = ragResult.indexedChunks || 0;
      requestedChunks = ragResult.requestedChunks || requestedChunks;
    } catch (ragErr) {
      const partial = ragErr?.partialResult;
      indexedChunks = partial?.indexedChunks || 0;
      vectorStatus = partial?.status || (ragErr?.code === "AI_CREDITS_EXHAUSTED" ? "EMBEDDING_UNAVAILABLE" : "FAILED");
    }

    await LearningContent.findByIdAndUpdate(
      content._id,
      {
        $set: {
          "metadata.vectorStatus": vectorStatus,
          "metadata.vectorReason": vectorStatus === "EMBEDDING_UNAVAILABLE" ? "EMBEDDING_UNAVAILABLE" : null,
          "metadata.indexedChunks": indexedChunks,
          "metadata.requestedChunks": requestedChunks,
        },
      }
    );

    return res.status(200).json({
      success: true,
      data: {
        contentId: content._id,
        vectorStatus,
        indexedChunks,
        requestedChunks,
        status: vectorStatus,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to reindex content.",
    });
  }
};

module.exports = {
  addYouTubeContent,
  getLearningContent,
  getUserLearningContent,
  askContentQuestion,
  reindexContent,
  parseStructuredSummary,
  generateDeterministicVideoSummary,
};
