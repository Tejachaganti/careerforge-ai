"use strict";

const { RESOURCE_CATALOG } = require("../learning/learningResource.service");
const { careerResearchService } = require("../research/careerResearch.service");
const { normalizeCanonicalSkill } = require("../../utils/canonicalSkill");
const { validateSafeHttpUrl, sanitizePromptInput } = require("./learningSafety");

const CURATED_EXTRA_RESOURCES = {
  rag: [
    {
      type: "documentation",
      title: "Retrieval-Augmented Generation (RAG) Survey & Concepts — Hugging Face",
      url: "https://huggingface.co/docs/transformers/model_doc/rag",
      provider: "Hugging Face",
      description: "Official overview of retrieval-augmented generation architecture combining dense retrieval and seq2seq generation.",
      sourceKind: "curated_official",
    },
    {
      type: "github",
      title: "LangChain JS Documentation & RAG Tutorials",
      url: "https://js.langchain.com/docs/tutorials/rag/",
      provider: "LangChain",
      description: "Practical indexing, chunking, vector retrieval, and grounded answering patterns.",
      sourceKind: "curated_official",
    },
  ],
  "system design": [
    {
      type: "github",
      title: "System Design Primer (GitHub)",
      url: "https://github.com/donnemartin/system-design-primer",
      provider: "GitHub Open Source",
      description: "Community reference on scalability, caching, replication, sharding, and distributed architecture trade-offs.",
      sourceKind: "curated_official",
    },
    {
      type: "documentation",
      title: "AWS Builders' Library — Distributed Systems Architecture",
      url: "https://aws.amazon.com/builders-library/",
      provider: "AWS Architecture",
      description: "Engineering articles covering timeouts, retries, caching, load shedding, and consistency.",
      sourceKind: "curated_official",
    },
  ],
  python: [
    {
      type: "documentation",
      title: "Official Python Tutorial & Documentation",
      url: "https://docs.python.org/3/tutorial/",
      provider: "Python.org",
      description: "Official interactive Python tutorial covering data structures, functions, modules, and standard library.",
      sourceKind: "curated_official",
    },
  ],
  "node.js": [
    {
      type: "documentation",
      title: "Official Node.js Guides & API Documentation",
      url: "https://nodejs.org/en/learn/getting-started/introduction-to-nodejs",
      provider: "Node.js",
      description: "Official runtime guides covering asynchronous programming, HTTP servers, streams, and production practices.",
      sourceKind: "curated_official",
    },
  ],
  sql: [
    {
      type: "documentation",
      title: "PostgreSQL Official Documentation — Indexes & Performance",
      url: "https://www.postgresql.org/docs/current/indexes.html",
      provider: "PostgreSQL",
      description: "Authoritative guide to B-Tree, GIN, Hash, and composite indexing internals.",
      sourceKind: "curated_official",
    },
  ],
  transformers: [
    {
      type: "article",
      title: "The Illustrated Transformer — Jay Alammar",
      url: "https://jalammar.github.io/illustrated-transformer/",
      provider: "Technical Blog",
      description: "Step-by-step visual walkthrough of self-attention, multi-head attention, and encoder-decoder blocks.",
      sourceKind: "curated_official",
    },
  ],
};

function classifyResourceType(url = "", rawType = "") {
  const lowerUrl = String(url || "").toLowerCase();
  const explicit = String(rawType || "").toLowerCase();
  if (lowerUrl.includes("youtube.com") || lowerUrl.includes("youtu.be") || explicit === "youtube") {
    return "youtube";
  }
  if (lowerUrl.includes("github.com") || explicit === "github") {
    return "github";
  }
  if (lowerUrl.endsWith(".pdf") || explicit === "pdf") {
    return "pdf";
  }
  if (
    lowerUrl.includes("docs.") ||
    lowerUrl.includes("developer.mozilla.org") ||
    lowerUrl.includes("react.dev") ||
    lowerUrl.includes("nodejs.org") ||
    lowerUrl.includes("postgresql.org") ||
    explicit === "documentation"
  ) {
    return "documentation";
  }
  if (explicit === "practice" || explicit === "interactive") {
    return "interactive";
  }
  return "article";
}

function getCuratedMatches(topicOrQuery = "") {
  const clean = String(topicOrQuery || "").toLowerCase().trim();
  const canonical = normalizeCanonicalSkill(clean);
  const candidates = [];

  const matchedKeys = new Set([clean, canonical.key].filter(Boolean));
  if (/rag|retrieval|vector/i.test(clean)) matchedKeys.add("rag");
  if (/system design|scalab|distribut|architect/i.test(clean)) matchedKeys.add("system design");
  if (/transformer|attention|llm/i.test(clean)) matchedKeys.add("transformers");
  if (/node|express/i.test(clean)) matchedKeys.add("node.js");
  if (/sql|database|index|postgres|mongo/i.test(clean)) matchedKeys.add("sql");
  if (/python/i.test(clean)) matchedKeys.add("python");
  if (/react|hook/i.test(clean)) matchedKeys.add("react");
  if (/javascript|js\b/i.test(clean)) matchedKeys.add("javascript");
  if (/git\b/i.test(clean)) matchedKeys.add("git");

  for (const key of matchedKeys) {
    const extra = CURATED_EXTRA_RESOURCES[key] || [];
    for (const item of extra) {
      candidates.push(item);
    }
    const catalogItems = RESOURCE_CATALOG[key] || [];
    for (const item of catalogItems) {
      if (item.url) {
        candidates.push({
          ...item,
          sourceKind: "curated_official",
        });
      }
    }
  }

  return candidates;
}

const DISCOVERY_STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "how",
  "what",
  "why",
  "teach",
  "explain",
  "learn",
  "from",
  "into",
  "about",
  "using",
  "guide",
  "tutorial",
  "docs",
  "documentation",
  "official",
]);

function extractQueryKeywords(query = "") {
  return String(query || "")
    .toLowerCase()
    .split(/[^a-z0-9.+#_-]+/i)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !DISCOVERY_STOPWORDS.has(t));
}

function isRelevantSearchResult(result = {}, keywords = []) {
  if (!keywords || keywords.length === 0) return true;
  const hay = `${result.title || ""} ${result.url || ""} ${result.snippet || ""} ${result.content || ""}`.toLowerCase();
  return keywords.some((kw) => hay.includes(kw));
}

class ResourceDiscoveryService {
  constructor({ researchService = careerResearchService, urlValidator = validateSafeHttpUrl } = {}) {
    this.researchService = researchService;
    this.urlValidator = urlValidator;
  }

  async discover({ query, topic = "", maxResults = 6, liveWeb = true } = {}) {
    const safeQuery = sanitizePromptInput(query || topic, 240);
    if (!safeQuery) {
      throw new Error("Search query or topic is required.");
    }

    const boundedMax = Math.max(1, Math.min(Number(maxResults) || 6, 10));
    const seenUrls = new Set();
    const curatedResources = [];
    const liveResources = [];

    // 1. Authoritative Curated Official Catalog FIRST (official docs never pushed out by noisy blog posts)
    const curated = getCuratedMatches(`${safeQuery} ${topic}`);
    for (const item of curated) {
      if (curatedResources.length >= boundedMax) break;
      if (!item?.url || seenUrls.has(item.url)) continue;
      const check = await this.urlValidator(item.url, { skipDnsLookup: true });
      if (!check.valid) continue;
      seenUrls.add(check.url);
      curatedResources.push({
        title: item.title,
        url: check.url,
        type: classifyResourceType(check.url, item.type),
        provider: item.provider || check.hostname,
        description: item.description || "",
        sourceKind: "curated_official",
        verified: true,
      });
    }

    // 2. Live Web Search via CareerResearchService (Tavily / SerpApi when configured)
    let liveStatus = {
      attempted: false,
      available: false,
      provider: "none",
      message: "",
    };

    if (liveWeb && this.researchService && typeof this.researchService.searchWeb === "function") {
      liveStatus.attempted = true;
      const queryKeywords = extractQueryKeywords(`${safeQuery} ${topic}`);
      try {
        const searchQuery =
          queryKeywords.length > 0 && queryKeywords.length <= 4
            ? `${safeQuery} documentation`
            : safeQuery;
        const webRes = await this.researchService.searchWeb(searchQuery, { maxResults: boundedMax });
        liveStatus.available = Boolean(webRes?.available);
        liveStatus.provider = webRes?.provider || "none";
        liveStatus.message = webRes?.message || "";

        for (const r of webRes?.results || []) {
          if (!r?.url || seenUrls.has(r.url)) continue;
          if (!isRelevantSearchResult(r, queryKeywords)) continue;
          const check = await this.urlValidator(r.url, { skipDnsLookup: true });
          if (!check.valid) continue;
          seenUrls.add(check.url);
          liveResources.push({
            title: sanitizePromptInput(r.title || check.hostname, 200),
            url: check.url,
            type: classifyResourceType(check.url),
            provider: sanitizePromptInput(r.source || check.hostname, 80),
            description: sanitizePromptInput(r.snippet || r.content || "", 320),
            sourceKind: "external_live",
            verified: true,
          });
        }
      } catch (err) {
        liveStatus.available = false;
        liveStatus.message = err?.message || "Live external discovery unavailable.";
      }
    }

    // Interleave curated official refs up front (at least 2 slots when available) + relevant live web refs
    const prioritized = [...curatedResources.slice(0, 2), ...liveResources, ...curatedResources.slice(2)].slice(
      0,
      boundedMax
    );

    return {
      query: safeQuery,
      resources: prioritized,
      count: prioritized.length,
      liveSearch: liveStatus,
      disclaimer:
        prioritized.length > 0
          ? "External links are separated from AI-generated explanations and validated against safe public URL policies."
          : "No verified external resources found for this specific query; no unverified links were fabricated.",
    };
  }
}

module.exports = {
  ResourceDiscoveryService,
  resourceDiscoveryService: new ResourceDiscoveryService(),
  classifyResourceType,
  getCuratedMatches,
};
