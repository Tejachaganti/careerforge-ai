"use strict";

const CONCEPT_REFERENCE = /\b(?:key\s+)?concept\s*(?:number\s*)?#?\s*(\d+)\b/i;
const ORDINAL_REFERENCE = /\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)\s+(?:key\s+)?concept\b/i;
const ORDINALS = Object.freeze({
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5,
  sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10,
});
const TRANSCRIPT_SCRIPTS = Object.freeze([
  ["te", /[\u0C00-\u0C7F]/gu],
  ["hi", /[\u0900-\u097F]/gu],
  ["ta", /[\u0B80-\u0BFF]/gu],
  ["kn", /[\u0C80-\u0CFF]/gu],
  ["ml", /[\u0D00-\u0D7F]/gu],
  ["bn", /[\u0980-\u09FF]/gu],
]);
const STOP_WORDS = new Set([
  "what", "when", "where", "which", "who", "whom", "this", "that", "these", "those",
  "does", "have", "from", "with", "about", "your", "mine", "their", "there", "then",
  "some", "such", "than", "they", "will", "would", "could", "should", "tell", "explain",
  "talk", "video", "tutorial", "please", "answer", "based", "context", "into", "over",
  "simple", "terms", "give", "practical", "example", "examples", "according", "video",
]);

const MULTILINGUAL_SYNONYMS = Object.freeze({
  database: ["డేటాబేస్", "డేటాబేసులు", "డేటాబేస్ల", "డెటాబేస్", "डेटाबेस"],
  databases: ["డేటాబేస్", "డేటాబేసులు", "డేటాబేస్ల", "డెటాబేస్", "डेटाबेस"],
  dbms: ["dbms", "డిబిఎంఎస్", "డేటాబేస్ మేనేజ్మెంట్", "సిస్టమ్", "సిస్టమ్స్", "డిబిఎంఎస్", "डीबीएमएस"],
  sql: ["sql", "ఎస్ql", "ఏస్కేల్", "ఎస్కేల్", "సీక్వెల్", "ఎస్కెల్", "एसक्यूएल"],
  data: ["డేటా", "డేటాని", "డేటాలో", "డేటాతో", "డేటాస్", "डेटा"],
  table: ["టేబుల్", "టేబుల్స్", "టేబుల్లో", "టేబుల్ను", "టేబుల్కి", "टेबल"],
  tables: ["టేబుల్", "టేబుల్స్", "టేబుల్లో", "టేబుల్ను", "టేబుల్కి", "टेबल"],
  column: ["కాలమ్", "కాలమ్స్", "కోలమ్", "कॉलम"],
  columns: ["కాలమ్", "కాలమ్స్", "కోలమ్", "कॉलम"],
  row: ["రో", "రోస్", "రోలలో", "పంక్తి", "पंक्ति"],
  rows: ["రో", "రోస్", "రోలలో", "పంక్తి", "पंक्ति"],
  key: ["కీ", "కీస్", "चाबी"],
  keys: ["కీ", "కీస్", "चाबी"],
  primary: ["ప్రైమరీ", "ప్రైమరి", "ప్రైమరీకీ", "प्राइमरी"],
  foreign: ["ఫారిన్", "ఫారెన్", "ఫారిన్కీ", "फॉरेन"],
  relational: ["రిలేషనల్", "రిలేషన్", "రిలేషనల్ డేటాబేస్", "రిలేషన్స్", "रिलेशनल"],
  query: ["క్వెరీ", "క్వరీ", "క్వైరీస్", "క్వెరీస్", "క్వరీస్", "క్వెరీలు", "క్వెరీని", "క్వెరీల", "क्वेरी"],
  queries: ["క్వెరీ", "క్వరీ", "క్వైరీస్", "క్వెరీస్", "క్వరీస్", "క్వెరీలు", "క్వెరీని", "క్వెరీల", "क्वेरी"],
  select: ["సెలెక్ట్", "సెలెక్టు", "सेलेक्ट"],
  where: ["వేర్", "వేర్ క్లాజ్", "वेयर"],
  insert: ["ఇన్సర్ట్", "ఇన్‌సర్ట్", "ఇన్సర్షన్", "इंसर्ट"],
  update: ["అప్డేట్", "అప్‌డేట్", "అప్డేషన్", "अपडेट"],
  delete: ["డిలీట్", "డిలీషన్", "డిలీట్ చేయండి", "డిలీట్", "डिलीट"],
  create: ["క్రియేట్", "క్రియేషన్", "క్రియేట్ చేయడం", "क्रिएट"],
  drop: ["డ్రాప్", "డ్రాప్ చేయడం", "ड्रॉप"],
  alter: ["ఆల్టర్", "ఆల్టరింగ్", "ऑल्टर"],
  truncate: ["ట్రంకేట్", "ట్రంకేట్ చేయడం", "ट्रंकेट"],
  join: ["జాయిన్", "జాయిన్స్", "జాయినింగ్", "జాయినర్స్", "जॉइन"],
  joins: ["జాయిన్", "జాయిన్స్", "జాయినింగ్", "జాయినర్స్", "जॉइन"],
  group: ["గ్రూప్", "గ్రూప్ బై", "గ్రూపింగ్", "ग्रुप"],
  order: ["ఆర్డర్", "ఆర్డర్ బై", "ఆదరింగ్", "ऑर्डर"],
  mysql: ["mysql", "మైఎస్ql", "మైఎస్కేల్", "మాయెస్కేల్", "మై సీక్వెల్", "मायएसक्यूएल"],
  example: ["ఎగ్జాంపుల్", "ఎగ్జాంపుల్స్", "ఎగ్జాంపుల్ గా", "ఉదాహరణ", "उदाहरण"],
  examples: ["ఎగ్జాంపుల్", "ఎగ్జాంపుల్స్", "ఎగ్జాంపుల్ గా", "ఉదాహరణ", "उदाहरण"],
  install: ["ఇన్స్టాల్", "ఇన్‌స్టాల్", "ఇన్స్టాలేషన్", "సెటప్", "इंस्टॉल"],
  installation: ["ఇన్స్టాల్", "ఇన్‌స్టాల్", "ఇన్స్టాలేషన్", "సెటప్", "इंस्टॉल"],
  workbench: ["వర్క్ బెంచ్", "వర్క్‌బెంచ్", "వర్క్ బెంచ్", "వర్కుబెంచ్", "वर्कबेंच"],
  crud: ["crud", "క్రడ్", "క్రియేట్ రీడ్ అప్డేట్ డిలీట్"],
  gallery: ["గ్యాలరీ", "గేలరీ", "ఫోటోలు", "గ్యాలరీలో"],
  instagram: ["ఇన్‌స్టాగ్రామ్", "ఇన్స్టాగ్రామ్", "ఇన్స్టా", "ఇన్‌స్టా", "ఇగ"],
  restaurant: ["రెస్టారెంట్", "రెస్టారెంట్స్", "హోటల్"],
});

function conceptReferenceIn(text = "") {
  const numeric = String(text).match(CONCEPT_REFERENCE);
  if (numeric) return Number(numeric[1]);
  const ordinal = String(text).match(ORDINAL_REFERENCE);
  return ordinal ? ORDINALS[ordinal[1].toLowerCase()] : null;
}

function detectTranscriptLanguageCode(text, fallback = "auto") {
  const value = String(text || "");
  let bestCode = null;
  let bestCount = 0;
  for (const [code, range] of TRANSCRIPT_SCRIPTS) {
    const count = [...value.matchAll(range)].length;
    if (count > bestCount) {
      bestCode = code;
      bestCount = count;
    }
  }
  return bestCount >= 12 ? bestCode : fallback;
}

function extractConceptReference(question, history = [], concepts = []) {
  const current = conceptReferenceIn(question);
  if (current) return current;
  if (Array.isArray(history) && history.length > 0) {
    for (const turn of [...history].reverse()) {
      if (turn?.role !== "user") continue;
      const reference = conceptReferenceIn(turn.content);
      if (reference) return reference;
      const previousMatch = matchConceptTitle(turn.content, concepts);
      if (previousMatch) return previousMatch;
    }
  }

  return matchConceptTitle(question, concepts);
}

function matchConceptTitle(question, concepts = []) {
  // Also check if question mentions or asks about a specific concept in concepts list
  if (Array.isArray(concepts) && concepts.length > 0) {
    const qLower = String(question || "").toLowerCase();
    let bestIdx = -1;
    let bestScore = 0;
    concepts.forEach((concept, idx) => {
      const rawText = typeof concept === "string" ? concept : (concept.title || concept.name || concept.text || "");
      const title = rawText.split(/[:–—]/)[0].trim().toLowerCase();
      if (!title) return;

      // Exact substring match
      if (title.length > 4 && qLower.includes(title)) {
        bestIdx = idx + 1;
        bestScore = 100;
        return;
      }

      // Keyword token overlap
      const words = title
        .replace(/[^\p{L}\p{N}\s]/gu, " ")
        .split(/\s+/)
        .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
      if (words.length >= 2) {
        const hits = words.filter((w) => qLower.includes(w)).length;
        const ratio = hits / words.length;
        if (hits >= 2 && ratio >= 0.5 && ratio > bestScore) {
          bestScore = ratio;
          bestIdx = idx + 1;
        }
      }
    });
    if (bestIdx > 0) return bestIdx;
  }
  return null;
}

function resolveConcept(concepts, number) {
  if (!Number.isInteger(number) || number < 1 || !Array.isArray(concepts)) return null;
  const concept = concepts[number - 1];
  if (typeof concept === "string" && concept.trim()) {
    return { number, text: concept.trim() };
  }
  if (concept && typeof concept === "object") {
    const text = [concept.title, concept.name, concept.text, concept.explanation]
      .filter((part) => typeof part === "string" && part.trim())
      .join(": ");
    if (text) return { number, text };
  }
  return null;
}

function isVideoSummaryVerified(content, videoId, fingerprint) {
  const index = content?.metadata?.youtubeTutorIndex;
  return Boolean(
    index &&
    index.version === 2 &&
    index.source === "ai" &&
    index.videoId === videoId &&
    index.transcriptFingerprint === fingerprint &&
    index.conceptsExtracted === true
  );
}

function lexicalScore(text, query) {
  const normalized = String(text || "").toLowerCase();
  const rawTerms = [...new Set(
    String(query || "")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}_+#.\s-]/gu, " ")
      .split(/\s+/)
      .filter((term) => term.length > 2 && !STOP_WORDS.has(term))
  )];
  if (rawTerms.length === 0) return 0;

  let totalHits = 0;
  for (const term of rawTerms) {
    if (normalized.includes(term)) {
      totalHits += 1;
      continue;
    }
    const synonyms = MULTILINGUAL_SYNONYMS[term];
    if (synonyms && synonyms.length > 0) {
      if (synonyms.some((syn) => normalized.includes(syn))) {
        totalHits += 1;
      }
    }
  }
  if (rawTerms.includes("fundamentals") && /\b(?:dbms|sql|database)\b/i.test(normalized)) totalHits += 1;
  return totalHits;
}

function timestampedEvidence(items, { userId, contentId, videoId, durationSeconds } = {}) {
  const duration = Number(durationSeconds) || Number.POSITIVE_INFINITY;
  return (Array.isArray(items) ? items : [])
    .filter((item) => {
      const metadata = item?.metadata || {};
      const start = Number(metadata.startSeconds);
      const end = Number(metadata.endSeconds);
      return String(metadata.userId || "") === String(userId) &&
        String(metadata.contentId || "") === String(contentId) &&
        (!metadata.videoId || String(metadata.videoId) === String(videoId)) &&
        Number.isFinite(start) && Number.isFinite(end) && start >= 0 && end >= start && end <= duration + 2 &&
        String(item?.text || "").trim().length > 0;
    });
}

function makeEvidenceContext(items) {
  return items.map((item, index) => ({
    id: index + 1,
    text: String(item.text).trim(),
    timestamp: item.metadata.startTimeFormatted,
    startSeconds: Number(item.metadata.startSeconds),
    endSeconds: Number(item.metadata.endSeconds),
    source: item.metadata.title || "Selected video",
  }));
}

const TIMESTAMP_MINUTES_REGEX = /\b(?:around|at|about|near|from|in)?\s*(\d{1,3})\s*(?:minutes?|mins?|m)\b/i;
const TIMESTAMP_COLON_REGEX = /\b(?:around|at|about|near|from|in)?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?\b/i;
const TIMESTAMP_HOURS_MINS_REGEX = /\b(?:around|at|about|near|from|in)?\s*(\d{1,2})\s*(?:hours?|hrs?|h)\s*(?:and\s*)?(\d{1,2})?\s*(?:minutes?|mins?|m)?\b/i;

function extractTimestampReferenceSeconds(text = "") {
  if (!text || typeof text !== "string") return null;
  const str = text.trim();

  // 1. Colon format: HH:MM:SS or MM:SS (e.g. 15:30 or 01:20:00)
  const colonMatch = str.match(TIMESTAMP_COLON_REGEX);
  if (colonMatch) {
    if (colonMatch[3] !== undefined) {
      const hrs = Number(colonMatch[1]);
      const mins = Number(colonMatch[2]);
      const secs = Number(colonMatch[3]);
      return hrs * 3600 + mins * 60 + secs;
    } else {
      const mins = Number(colonMatch[1]);
      const secs = Number(colonMatch[2]);
      return mins * 60 + secs;
    }
  }

  // 2. Hours and minutes (e.g. "around 1 hour 20 minutes" or "1 hour")
  const hrMatch = str.match(TIMESTAMP_HOURS_MINS_REGEX);
  if (hrMatch && (str.toLowerCase().includes("hour") || str.toLowerCase().includes("hr"))) {
    const hrs = Number(hrMatch[1] || 0);
    const mins = Number(hrMatch[2] || 0);
    return hrs * 3600 + mins * 60;
  }

  // 3. Minutes format (e.g. "around 20 minutes", "at 15 mins", "45 min")
  const minMatch = str.match(TIMESTAMP_MINUTES_REGEX);
  if (minMatch) {
    const mins = Number(minMatch[1]);
    return mins * 60;
  }

  return null;
}

function citationsUsedInAnswer(answer, evidence) {
  if (!answer || !Array.isArray(evidence) || evidence.length === 0) return [];
  const text = String(answer);
  const matched = new Set();

  // 1. Direct evidence number matches: [Evidence 1], (Evidence 1), [1], (1), Evidence 1, Source 1, Passage 1
  const numMatches = [
    ...text.matchAll(/(?:\[|\()(?:evidence|source|passage)?\s*(\d+)(?:\]|\))/gi),
    ...text.matchAll(/\b(?:evidence|source|passage)\s+(\d+)\b/gi),
  ];
  for (const m of numMatches) {
    const id = Number(m[1]);
    const found = evidence.find((e) => e.id === id);
    if (found) matched.add(found);
  }

  // 2. Timestamp format matches: [07:00], (07:00), at 07:00, [7:00], [07:00 - 08:00]
  const timeMatches = [
    ...text.matchAll(/(?:\[|\()?\b(\d{1,2}:\d{2}(?::\d{2})?)\b(?:\]|\))?/gi),
  ];
  for (const m of timeMatches) {
    const timeStr = m[1];
    const timeSec = extractTimestampReferenceSeconds(timeStr);
    if (Number.isFinite(timeSec)) {
      const found = evidence.find((e) => {
        if (e.timestamp && (e.timestamp === timeStr || e.timestamp.endsWith(timeStr) || timeStr.endsWith(e.timestamp))) return true;
        return Number.isFinite(e.startSeconds) && Number.isFinite(e.endSeconds) &&
          (Number(e.startSeconds) <= timeSec + 20 && Number(e.endSeconds) >= timeSec - 20);
      });
      if (found) matched.add(found);
    }
  }

  // Preserve canonical evidence array order
  return evidence.filter((item) => matched.has(item));
}

function containsIndicTranscriptText(answer) {
  return /[\u0900-\u097F\u0980-\u09FF\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F]/u.test(String(answer || ""));
}

module.exports = {
  conceptReferenceIn,
  detectTranscriptLanguageCode,
  extractConceptReference,
  extractTimestampReferenceSeconds,
  resolveConcept,
  isVideoSummaryVerified,
  lexicalScore,
  timestampedEvidence,
  makeEvidenceContext,
  citationsUsedInAnswer,
  containsIndicTranscriptText,
  MULTILINGUAL_SYNONYMS,
};
