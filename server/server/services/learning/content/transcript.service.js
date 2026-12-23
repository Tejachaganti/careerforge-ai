"use strict";

const {
  fetchTranscript,
} = require("youtube-transcript");


/**
 * Extract YouTube video ID from supported URLs.
 *
 * Supported:
 * - https://www.youtube.com/watch?v=VIDEO_ID
 * - https://youtu.be/VIDEO_ID
 * - https://www.youtube.com/shorts/VIDEO_ID
 * - https://www.youtube.com/embed/VIDEO_ID
 * - https://m.youtube.com/watch?v=VIDEO_ID
 */
function extractYouTubeVideoId(url) {
  if (!url) {
    throw new Error("YouTube URL is required.");
  }

  const value = String(url).trim();

  let parsed;

  try {
    parsed = new URL(value);
  } catch {
    throw new Error("Invalid YouTube URL.");
  }

  const hostname =
    parsed.hostname.toLowerCase();

  /*
   * Standard YouTube URLs
   */
  if (
    hostname === "youtube.com" ||
    hostname === "www.youtube.com" ||
    hostname === "m.youtube.com" ||
    hostname.endsWith(".youtube.com")
  ) {
    /*
     * https://www.youtube.com/watch?v=VIDEO_ID
     */
    const videoId =
      parsed.searchParams.get("v");

    if (videoId) {
      return videoId;
    }

    /*
     * https://www.youtube.com/shorts/VIDEO_ID
     */
    const shortsMatch =
      parsed.pathname.match(
        /^\/shorts\/([^/?]+)/
      );

    if (shortsMatch) {
      return shortsMatch[1];
    }

    /*
     * https://www.youtube.com/embed/VIDEO_ID
     */
    const embedMatch =
      parsed.pathname.match(
        /^\/embed\/([^/?]+)/
      );

    if (embedMatch) {
      return embedMatch[1];
    }

    /*
     * https://www.youtube.com/live/VIDEO_ID
     */
    const liveMatch =
      parsed.pathname.match(
        /^\/live\/([^/?]+)/
      );

    if (liveMatch) {
      return liveMatch[1];
    }

    /*
     * https://www.youtube.com/v/VIDEO_ID
     */
    const vMatch =
      parsed.pathname.match(
        /^\/v\/([^/?]+)/
      );

    if (vMatch) {
      return vMatch[1];
    }
  }

  /*
   * Short YouTube URL
   *
   * https://youtu.be/VIDEO_ID
   */
  if (hostname === "youtu.be" || hostname.endsWith(".youtu.be")) {
    const videoId =
      parsed.pathname
        .split("/")
        .filter(Boolean)[0];

    if (videoId) {
      return videoId;
    }
  }

  throw new Error(
    "Unsupported YouTube URL."
  );
}


/**
 * Validate YouTube URL.
 */
function isYouTubeUrl(url) {
  try {
    extractYouTubeVideoId(url);

    return true;
  } catch {
    return false;
  }
}


/**
 * Clean transcript text.
 *
 * This is intentionally conservative.
 * We do not aggressively modify the transcript because
 * the complete original content is important for RAG.
 */
function cleanTranscriptText(text) {
  if (!text) {
    return "";
  }

  return String(text)
    /*
     * Normalize common musical markers.
     */
    .replace(/\[♪+.*?\]/g, " ")

    /*
     * Remove repeated musical-note characters.
     */
    .replace(/♪+/g, " ")

    /*
     * Normalize line breaks.
     */
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")

    /*
     * Remove excessive whitespace.
     */
    .replace(/[ \t]+/g, " ")

    /*
     * Remove excessive blank lines.
     */
    .replace(/\n{3,}/g, "\n\n")

    .trim();
}


/**
 * Calculate transcript duration in seconds.
 */
function calculateDurationSeconds(transcript) {
  if (
    !Array.isArray(transcript) ||
    transcript.length === 0
  ) {
    return 0;
  }

  const isMs = transcript.slice(0, 10).some((item) =>
    item?.offset !== undefined || Number(item?.duration || 0) > 1000
  );

  const maxTimestamp =
    transcript.reduce(
      (max, item) => {
        const start =
          Number(item.start ?? item.offset ?? 0);

        const itemDuration =
          Number(item.duration || 0);

        return Math.max(
          max,
          start + itemDuration
        );
      },
      0
    );

  const durationInSeconds = isMs ? maxTimestamp / 1000 : maxTimestamp;
  return Math.round(durationInSeconds);
}


/**
 * Convert raw transcript items into
 * normalized transcript segments in seconds.
 */
function normalizeSegments(transcript) {
  if (!Array.isArray(transcript)) {
    return [];
  }

  const isMs = transcript.slice(0, 10).some((item) =>
    item?.offset !== undefined || Number(item?.duration || 0) > 1000
  );

  return transcript
    .map((item) => {
      const text =
        cleanTranscriptText(
          item?.text || ""
        );

      const rawStart = Number(item?.start ?? item?.offset ?? 0);
      const rawDuration = Number(item?.duration || 0);

      const start = isMs && rawStart > 0
        ? Number((rawStart / 1000).toFixed(2))
        : Number(rawStart.toFixed(2));

      const duration = isMs && rawDuration > 0
        ? Number((rawDuration / 1000).toFixed(2))
        : Number(rawDuration.toFixed(2));

      return {
        text,
        start,
        duration,
      };
    })
    .filter(
      (segment) =>
        Boolean(segment.text)
    );
}


class TranscriptService {

  /**
   * Extract video ID.
   */
  extractVideoId(url) {
    return extractYouTubeVideoId(url);
  }


  /**
   * Validate source URL.
   */
  validateSource(url) {
    return isYouTubeUrl(url);
  }


  /**
   * Fetch YouTube transcript.
   *
   * IMPORTANT:
   *
   * If language is supplied:
   *     use that exact language.
   *
   * If language is NOT supplied:
   *     let youtube-transcript select the
   *     first available transcript.
   *
   * This allows videos such as:
   *
   *     Available languages: te
   *
   * to work instead of incorrectly forcing:
   *
   *     en
   */
  async getTranscript(options = {}) {
    const opts = typeof options === "string" ? { url: options } : (options || {});
    const { url, language = null } = opts;

    const videoId =
      extractYouTubeVideoId(url);

    try {

      let transcript;

      let usedLanguage =
        language || null;


      /*
       * --------------------------------------------------
       * CASE 1: User explicitly requested a language
       * --------------------------------------------------
       */
      if (language) {

        console.log(
          `[YouTubeTranscript] Fetching ${language} transcript for ${videoId}`
        );

        transcript =
          await fetchTranscript(
            videoId,
            {
              lang: language,
            }
          );

        usedLanguage =
          language;
      }


      /*
       * --------------------------------------------------
       * CASE 2: No language requested
       * --------------------------------------------------
       *
       * Do NOT force English.
       *
       * youtube-transcript will choose the
       * available transcript.
       *
       * Example:
       *
       * Video:
       *     XEqTRwT9cW4
       *
       * Available:
       *     te
       *
       * Result:
       *     Telugu transcript is returned.
       */
      else {

        console.log(
          `[YouTubeTranscript] Detecting available transcript for ${videoId}`
        );

        transcript =
          await fetchTranscript(
            videoId
          );

        /*
         * youtube-transcript@1.3.1 transcript
         * items generally contain text/start/duration.
         *
         * The selected language may not always be
         * included on every transcript item, so
         * we mark it as "auto" when it cannot
         * be determined from the returned items.
         */
        usedLanguage =
          "auto";
      }


      /*
       * --------------------------------------------------
       * Validate transcript
       * --------------------------------------------------
       */
      if (
        !Array.isArray(transcript) ||
        transcript.length === 0
      ) {
        throw new Error(
          "Transcript is not available for this video."
        );
      }


      /*
       * --------------------------------------------------
       * Normalize segments
       * --------------------------------------------------
       */
      const segments =
        normalizeSegments(
          transcript
        );


      if (
        !segments.length
      ) {
        throw new Error(
          "YouTube transcript contains no usable text."
        );
      }


      /*
       * --------------------------------------------------
       * Build complete transcript
       * --------------------------------------------------
       *
       * IMPORTANT:
       *
       * We keep the COMPLETE transcript.
       *
       * This is critical for CareerForge because
       * the YouTube Learning Agent must understand
       * the entire long video.
       */
      const text =
        segments
          .map(
            (segment) =>
              segment.text
          )
          .join(" ");


      if (!text.trim()) {
        throw new Error(
          "YouTube transcript contains no usable text."
        );
      }


      /*
       * --------------------------------------------------
       * Duration
       * --------------------------------------------------
       */
      const durationSeconds =
        calculateDurationSeconds(
          transcript
        );


      /*
       * --------------------------------------------------
       * Result
       * --------------------------------------------------
       */
      return {

        videoId,

        language:
          usedLanguage,

        transcript:
          text,

        segments,

        durationSeconds,

        status:
          "completed",
      };


    } catch (error) {

      console.error(
        "YOUTUBE TRANSCRIPT ERROR:",
        error
      );

      /*
       * Clean, user-facing error message without internal library emojis or noise.
       */
      throw new Error(
        formatTranscriptError(error?.message)
      );
    }
  }

  /**
   * Fetch video metadata (title, author/channel, thumbnail) via YouTube oEmbed.
   */
  async fetchMetadata(urlOrVideoId) {
    let videoId = urlOrVideoId;
    if (isYouTubeUrl(urlOrVideoId)) {
      videoId = extractYouTubeVideoId(urlOrVideoId);
    }
    return fetchVideoMetadata(videoId);
  }
}

/**
 * Format raw transcript error into clear user-facing guidance.
 */
function formatTranscriptError(rawMessage) {
  const msg = String(rawMessage || "");
  if (/transcript is disabled/i.test(msg) || /disabled/i.test(msg)) {
    return "Transcripts or captions are disabled or unavailable for this video on YouTube.";
  }
  if (/video.*unavailable/i.test(msg) || /could not be found/i.test(msg)) {
    return "This YouTube video is unavailable, private, or could not be found.";
  }
  if (/no transcript/i.test(msg)) {
    return "No captions or transcript could be found for this video.";
  }
  if (/rate limit|too many requests/i.test(msg)) {
    return "YouTube transcript request was rate-limited. Please try again in a few moments.";
  }
  const sanitized = msg.replace(/^\[.*?\]\s*[^\w\s]*\s*/i, "").trim();
  return sanitized || "Unable to retrieve YouTube transcript.";
}

/**
 * Fetch video metadata from YouTube's public oEmbed service.
 * Returns title, author (channel), and thumbnail_url.
 */
async function fetchVideoMetadata(videoId) {
  if (!videoId) return null;
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
    const response = await fetch(oembedUrl, {
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return null;
    const data = await response.json();
    return {
      title: data.title || "",
      author: data.author_name || "",
      channel: data.author_name || "",
      thumbnailUrl: data.thumbnail_url || "",
    };
  } catch {
    return null;
  }
}

module.exports = {

  TranscriptService,

  transcriptService:
    new TranscriptService(),

  extractYouTubeVideoId,

  isYouTubeUrl,

  fetchVideoMetadata,

  formatTranscriptError,

};