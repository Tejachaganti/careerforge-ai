"use strict";

const { Document } = require("@langchain/core/documents");

const LearningContent = require("../../../models/learning/LearningContent");
const LearningChunk = require("../../../models/learning/LearningChunk");
const VectorDocument = require("../../../models/VectorDocument");

const {
  splitDocuments,
} = require("../../../ai/splitters/textSplitter");

function formatTimestamp(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

class LearningChunkService {
  /**
   * Segment-aware chunking preserving start/end timestamps and formatted time badges.
   */
  async createChunksFromSegments({
    userId,
    contentId,
    segments = [],
    targetChunkCharLength = 1000,
    overlapSegments = 1,
  } = {}) {
    if (!userId) throw new Error("userId is required.");
    if (!contentId) throw new Error("contentId is required.");

    const content = await LearningContent.findOne({ _id: contentId, userId });
    if (!content) throw new Error("Learning content not found.");

    // Remove embeddings for the same owned video before replacing its chunks.
    // Otherwise obsolete vectors remain searchable under this contentId.
    await VectorDocument.deleteMany({
      "metadata.contentId": String(contentId),
      "metadata.userId": String(userId),
    });
    await LearningChunk.deleteMany({ contentId, userId });

    const { transcriptService } = require("./transcript.service");
    let videoId = content.metadata?.youtubeVideoId || null;
    if (!videoId && content.sourceUrl && transcriptService.validateSource(content.sourceUrl)) {
      try {
        videoId = transcriptService.extractVideoId(content.sourceUrl);
      } catch (_) {}
    }

    const cleanSegments = Array.isArray(segments) && segments.length > 0
      ? segments
      : (Array.isArray(content.segments) && content.segments.length > 0 ? content.segments : []);

    const chunks = [];

    if (cleanSegments.length > 0) {
      let i = 0;
      let chunkIdx = 0;
      while (i < cleanSegments.length) {
        let currentText = "";
        let startSec = cleanSegments[i].start ?? 0;
        let endSec = startSec + (cleanSegments[i].duration ?? 0);
        let segmentCount = 0;

        while (i + segmentCount < cleanSegments.length) {
          const seg = cleanSegments[i + segmentCount];
          const segText = String(seg.text || "").trim();
          if (!segText) {
            segmentCount++;
            continue;
          }
          currentText += (currentText ? " " : "") + segText;
          endSec = (seg.start ?? 0) + (seg.duration ?? 0);
          segmentCount++;

          if (currentText.length >= targetChunkCharLength) {
            break;
          }
        }

        if (currentText.trim()) {
          chunks.push({
            contentId: content._id,
            userId,
            skill: content.skill,
            chunkIndex: chunkIdx++,
            text: currentText.trim(),
            metadata: {
              contentId: String(content._id),
              userId: String(userId),
              videoId,
              skill: content.skill,
              sourceUrl: content.sourceUrl || null,
              sourceType: content.sourceType || "youtube",
              title: content.title || "",
              startSeconds: Math.round(startSec),
              endSeconds: Math.round(endSec),
              startTimeFormatted: formatTimestamp(startSec),
              endTimeFormatted: formatTimestamp(endSec),
            },
          });
        }

        const advance = Math.max(1, segmentCount - overlapSegments);
        i += advance;
      }
    } else if (content.transcript) {
      const chunkSize = targetChunkCharLength;
      let chunkIdx = 0;
      for (let pos = 0; pos < content.transcript.length; pos += chunkSize) {
        const textSlice = content.transcript.slice(pos, pos + chunkSize).trim();
        if (textSlice) {
          chunks.push({
            contentId: content._id,
            userId,
            skill: content.skill,
            chunkIndex: chunkIdx++,
            text: textSlice,
            metadata: {
              contentId: String(content._id),
              userId: String(userId),
              videoId,
              skill: content.skill,
              sourceUrl: content.sourceUrl || null,
              sourceType: content.sourceType || "youtube",
              title: content.title || "",
              startSeconds: 0,
              endSeconds: 0,
              startTimeFormatted: "00:00",
              endTimeFormatted: "00:00",
            },
          });
        }
      }
    }

    if (!chunks.length) {
      throw new Error("No chunks were generated.");
    }

    const savedChunks = await LearningChunk.insertMany(chunks);
    await LearningContent.findByIdAndUpdate(contentId, {
      chunkCount: savedChunks.length,
    });

    return {
      contentId: String(contentId),
      skill: content.skill,
      chunkCount: savedChunks.length,
      chunks: savedChunks.map((chunk) => ({
        id: String(chunk._id),
        chunkIndex: chunk.chunkIndex,
        text: chunk.text,
        metadata: chunk.metadata,
      })),
    };
  }

  async createChunks({
    userId,
    contentId,
    chunkSize,
    chunkOverlap,
  } = {}) {
    if (!userId) {
      throw new Error("userId is required.");
    }

    if (!contentId) {
      throw new Error("contentId is required.");
    }

    const content =
      await LearningContent.findOne({
        _id: contentId,
        userId,
      });

    if (!content) {
      throw new Error(
        "Learning content not found."
      );
    }

    // If content has segments, use segment-aware chunking to preserve timestamps
    if (Array.isArray(content.segments) && content.segments.length > 0) {
      return this.createChunksFromSegments({
        userId,
        contentId,
        segments: content.segments,
        targetChunkCharLength: chunkSize || 1000,
      });
    }

    if (!content.transcript) {
      throw new Error(
        "Transcript is required before chunking."
      );
    }

    /*
     * Remove previously generated chunks so
     * re-processing the same content does not
     * create duplicates.
     */
    await LearningChunk.deleteMany({
      contentId,
      userId,
    });

    await VectorDocument.deleteMany({
      "metadata.contentId": String(contentId),
      "metadata.userId": String(userId),
    });

    const document =
      new Document({
        pageContent:
          content.transcript,

        metadata: {
          contentId:
            String(content._id),

          userId:
            String(userId),

          skill:
            content.skill,

          sourceUrl:
            content.sourceUrl,

          sourceType:
            content.sourceType,

          title:
            content.title,
        },
      });

    const documents =
      await splitDocuments(
        [document],
        {
          chunkSize,
          chunkOverlap,
        }
      );

    if (!documents.length) {
      throw new Error(
        "No chunks were generated."
      );
    }

    const chunks =
      documents.map(
        (doc, index) => ({
          contentId:
            content._id,

          userId,

          skill:
            content.skill,

          chunkIndex:
            index,

          text:
            doc.pageContent,

          metadata:
            doc.metadata || {},
        })
      );

    const savedChunks =
      await LearningChunk.insertMany(
        chunks
      );

    await LearningContent.findByIdAndUpdate(
      contentId,
      {
        chunkCount:
          savedChunks.length,
      }
    );

    return {
      contentId:
        String(contentId),

      skill:
        content.skill,

      chunkCount:
        savedChunks.length,

      chunks:
        savedChunks.map(
          (chunk) => ({
            id:
              String(chunk._id),

            chunkIndex:
              chunk.chunkIndex,

            text:
              chunk.text,

            metadata:
              chunk.metadata,
          })
        ),
    };
  }

  async getChunks({
    userId,
    contentId,
  } = {}) {
    if (!userId) {
      throw new Error("userId is required.");
    }

    const query = {
      userId,
    };

    if (contentId) {
      query.contentId =
        contentId;
    }

    return LearningChunk
      .find(query)
      .sort({
        chunkIndex: 1,
      });
  }
}

module.exports = {
  LearningChunkService,

  learningChunkService:
    new LearningChunkService(),

  formatTimestamp,
};
