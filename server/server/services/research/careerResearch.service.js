"use strict";

const dns = require("dns").promises;
const https = require("https");
const http = require("http");
const { URL } = require("url");

class SSRFSecurityError extends Error {
  constructor(message = "Destination address is prohibited by SSRF security policy.") {
    super(message);
    this.name = "SSRFSecurityError";
    this.statusCode = 403;
    this.code = "SSRF_PROHIBITED";
  }
}

/**
 * Check if an IPv4 address is in a private, loopback, link-local, or cloud metadata range.
 */
function isPrivateIPv4(ip) {
  const parts = String(ip || "").split(".").map(Number);
  if (parts.length !== 4 || parts.some((p) => isNaN(p) || p < 0 || p > 255)) {
    return true; // Malformed -> reject
  }

  const [a, b, c, d] = parts;

  // 0.0.0.0/8 (Current network)
  if (a === 0) return true;

  // 10.0.0.0/8 (Private Class A)
  if (a === 10) return true;

  // 127.0.0.0/8 (Loopback)
  if (a === 127) return true;

  // 100.64.0.0/10 (Shared address space / Carrier-grade NAT)
  if (a === 100 && b >= 64 && b <= 127) return true;

  // 169.254.0.0/16 (Link-local & Cloud Metadata: AWS/GCP/Azure 169.254.169.254)
  if (a === 169 && b === 254) return true;

  // 172.16.0.0/12 (Private Class B: 172.16.0.0 - 172.31.255.255)
  if (a === 172 && b >= 16 && b <= 31) return true;

  // 192.0.0.0/24 (IETF Protocol Assignments)
  if (a === 192 && b === 0 && c === 0) return true;

  // 192.0.2.0/24 (TEST-NET-1)
  if (a === 192 && b === 0 && c === 2) return true;

  // 192.168.0.0/16 (Private Class C)
  if (a === 192 && b === 168) return true;

  // 198.18.0.0/15 (Network benchmark tests)
  if (a === 198 && (b === 18 || b === 19)) return true;

  // 198.51.100.0/24 (TEST-NET-2)
  if (a === 198 && b === 51 && c === 100) return true;

  // 203.0.113.0/24 (TEST-NET-3)
  if (a === 203 && b === 0 && c === 113) return true;

  // 224.0.0.0/4 (Multicast: 224.0.0.0 - 239.255.255.255)
  if (a >= 224 && a <= 239) return true;

  // 240.0.0.0/4 (Reserved for future use)
  if (a >= 240) return true;

  // 255.255.255.255 (Broadcast)
  if (a === 255 && b === 255 && c === 255 && d === 255) return true;

  return false;
}

/**
 * Check if an IPv6 address is private, loopback, link-local, or unique-local.
 */
function isPrivateIPv6(ip) {
  const normalized = String(ip || "").toLowerCase().trim();

  // Loopback (::1) & Unspecified (::)
  if (
    normalized === "::1" ||
    normalized === "::" ||
    normalized === "0:0:0:0:0:0:0:1" ||
    normalized === "[::1]" ||
    normalized === "[::]"
  ) {
    return true;
  }

  // IPv4-mapped IPv6 (::ffff:127.0.0.1 or ::ffff:7f00:1)
  if (normalized.startsWith("::ffff:") || normalized.startsWith("[::ffff:")) {
    const clean = normalized.replace(/^\[|\]$/g, "");
    const v4Part = clean.slice(7);
    if (v4Part.includes(".")) {
      return isPrivateIPv4(v4Part);
    }
  }

  // Unique local addresses (fc00::/7 -> fc.. or fd..)
  if (normalized.startsWith("fc") || normalized.startsWith("fd") || normalized.startsWith("[fc") || normalized.startsWith("[fd")) {
    return true;
  }

  // Link-local addresses (fe80::/10)
  if (
    normalized.startsWith("fe8") ||
    normalized.startsWith("fe9") ||
    normalized.startsWith("fea") ||
    normalized.startsWith("feb") ||
    normalized.startsWith("[fe8") ||
    normalized.startsWith("[fe9") ||
    normalized.startsWith("[fea") ||
    normalized.startsWith("[feb")
  ) {
    return true;
  }

  // Multicast (ff00::/8)
  if (normalized.startsWith("ff") || normalized.startsWith("[ff")) {
    return true;
  }

  return false;
}

/**
 * Prohibited hostnames including metadata endpoints and localhost.
 */
const PROHIBITED_HOSTNAMES = new Set([
  "localhost",
  "metadata.google.internal",
  "instance-data",
  "metadata.internal",
  "169.254.169.254",
  "0.0.0.0",
  "0",
  "127.0.0.1",
  "::1",
]);

/**
 * Validate a target URL for SSRF vulnerabilities before connecting.
 */
async function validateUrlForSSRF(rawUrl) {
  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl);
  } catch (_) {
    throw new SSRFSecurityError(`Invalid URL format: '${rawUrl}'.`);
  }

  // Enforce http / https protocols only
  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw new SSRFSecurityError(`Prohibited protocol '${parsedUrl.protocol}'. Only http and https are allowed.`);
  }

  // Block credentials in URL (e.g. http://user:pass@host)
  if (parsedUrl.username || parsedUrl.password) {
    throw new SSRFSecurityError("URLs containing user credentials are not permitted.");
  }

  const hostname = parsedUrl.hostname.toLowerCase().trim();

  // Block empty hostname
  if (!hostname) {
    throw new SSRFSecurityError("URL must contain a valid hostname.");
  }

  // Hostname check
  if (
    PROHIBITED_HOSTNAMES.has(hostname) ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".lan") ||
    hostname.endsWith(".corp") ||
    hostname.endsWith(".home") ||
    hostname.endsWith(".invalid") ||
    hostname.endsWith(".test") ||
    hostname.endsWith(".example")
  ) {
    throw new SSRFSecurityError(`Prohibited hostname: '${hostname}'.`);
  }

  // Block single-label hostnames (e.g. "intranet", "devbox")
  if (!hostname.includes(".") || hostname.endsWith(".") || hostname.startsWith(".")) {
    // If not a valid IPv6 literal
    if (!hostname.includes(":")) {
      throw new SSRFSecurityError(`Prohibited single-label or malformed hostname: '${hostname}'.`);
    }
  }

  // Block integer or hex IP representations (e.g. http://2130706433)
  if (/^\d+$/.test(hostname) || /^0x[0-9a-f]+$/i.test(hostname)) {
    throw new SSRFSecurityError(`Prohibited numeric IP format: '${hostname}'.`);
  }

  // If hostname is directly an IPv4 address
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(hostname)) {
    if (isPrivateIPv4(hostname)) {
      throw new SSRFSecurityError(`Prohibited private IP address: '${hostname}'.`);
    }
    return { url: parsedUrl, ip: hostname, family: 4 };
  }

  // If hostname is directly an IPv6 address
  if (hostname.includes(":")) {
    const cleanIpv6 = hostname.replace(/^\[|\]$/g, "");
    if (isPrivateIPv6(cleanIpv6)) {
      throw new SSRFSecurityError(`Prohibited private IPv6 address: '${hostname}'.`);
    }
    return { url: parsedUrl, ip: cleanIpv6, family: 6 };
  }

  // Resolve DNS to verify all returned IPs
  try {
    const addresses = await dns.lookup(hostname, { all: true });
    if (!addresses || addresses.length === 0) {
      throw new SSRFSecurityError(`Could not resolve hostname '${hostname}'.`);
    }

    for (const record of addresses) {
      if (record.family === 4 && isPrivateIPv4(record.address)) {
        throw new SSRFSecurityError(`Resolved to prohibited private IPv4: '${record.address}'.`);
      }
      if (record.family === 6 && isPrivateIPv6(record.address)) {
        throw new SSRFSecurityError(`Resolved to prohibited private IPv6: '${record.address}'.`);
      }
    }

    const first = addresses[0];
    return { url: parsedUrl, ip: first.address, family: first.family };
  } catch (err) {
    if (err instanceof SSRFSecurityError) throw err;
    throw new SSRFSecurityError(`DNS lookup failed for '${hostname}': ${err.message}`);
  }
}

/**
 * Fetch a URL with strict SSRF validation, DNS rebinding protection, and redirect validation.
 */
async function ssrfSafeFetch(rawUrl, { maxRedirects = 3, timeoutMs = 8000 } = {}) {
  let currentUrl = rawUrl;
  let redirectsRemaining = maxRedirects;

  while (redirectsRemaining >= 0) {
    const { url, ip: validatedIp, family: validatedFamily } = await validateUrlForSSRF(currentUrl);

    const client = url.protocol === "https:" ? https : http;

    const response = await new Promise((resolve, reject) => {
      let timer = null;
      let finished = false;

      const req = client.get(
        url.href,
        {
          headers: {
            "User-Agent": "CareerForge-ResearchAgent/1.0 (+https://careerforge.ai)",
            Accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
          },
          servername: url.hostname,
          lookup: (hostname, options, callback) => {
            // Pin DNS resolution to the pre-verified IP to eliminate DNS rebinding attacks
            if (typeof options === "function") {
              options(null, validatedIp, validatedFamily);
            } else {
              callback(null, validatedIp, validatedFamily);
            }
          },
        },
        (res) => {
          if (timer) clearTimeout(timer);
          finished = true;
          resolve(res);
        }
      );

      timer = setTimeout(() => {
        if (!finished) {
          req.destroy();
          const err = new Error(`Request timed out after ${timeoutMs}ms.`);
          err.code = "RESEARCH_TIMEOUT";
          reject(err);
        }
      }, timeoutMs);

      req.on("error", (err) => {
        if (timer) clearTimeout(timer);
        if (!finished) {
          reject(err);
        }
      });
    });

    // Check for redirects (301, 302, 303, 307, 308)
    if ([301, 302, 303, 307, 308].includes(response.statusCode) && response.headers.location) {
      redirectsRemaining -= 1;
      if (redirectsRemaining < 0) {
        response.resume();
        throw new SSRFSecurityError("Too many redirects.");
      }
      const nextLocation = new URL(response.headers.location, currentUrl).href;
      response.resume(); // consume response body to free socket
      currentUrl = nextLocation;
      continue;
    }

    if (response.statusCode >= 400) {
      response.resume();
      const err = new Error(`HTTP error ${response.statusCode} from ${url.hostname}`);
      err.statusCode = response.statusCode;
      throw err;
    }

    // Read body with 500 KB ceiling
    const chunks = [];
    let bytesRead = 0;
    const maxBytes = 500 * 1024;

    for await (const chunk of response) {
      bytesRead += chunk.length;
      if (bytesRead > maxBytes) {
        response.destroy();
        break;
      }
      chunks.push(chunk);
    }

    const body = Buffer.concat(chunks).toString("utf8");
    return {
      statusCode: response.statusCode,
      url: currentUrl,
      headers: response.headers,
      body,
    };
  }

  throw new SSRFSecurityError("Too many redirects.");
}

// In-Memory Query Cache with 5-minute TTL for identical public queries
const RESEARCH_CACHE = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 100;

function getCachedResearch(query) {
  const key = String(query || "").toLowerCase().trim();
  const cached = RESEARCH_CACHE.get(key);
  if (!cached) return null;
  if (Date.now() > cached.expiresAt) {
    RESEARCH_CACHE.delete(key);
    return null;
  }
  return cached.data;
}

function setCachedResearch(query, data) {
  const key = String(query || "").toLowerCase().trim();
  if (RESEARCH_CACHE.size >= MAX_CACHE_ENTRIES) {
    const firstKey = RESEARCH_CACHE.keys().next().value;
    if (firstKey) RESEARCH_CACHE.delete(firstKey);
  }
  RESEARCH_CACHE.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

function clearResearchCache() {
  RESEARCH_CACHE.clear();
}

class CareerResearchService {
  /**
   * Search the web via Tavily Search API.
   */
  async _searchTavily(query, apiKey, maxResults = 5) {
    const payload = JSON.stringify({
      api_key: apiKey,
      query,
      search_depth: "basic",
      max_results: Math.min(Number(maxResults) || 5, 10),
      include_answer: false,
    });

    const res = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        req.destroy();
        const err = new Error("Tavily request timed out after 8000ms.");
        err.code = "RESEARCH_TIMEOUT";
        reject(err);
      }, 8000);

      const req = https.request(
        "https://api.tavily.com/search",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Content-Length": Buffer.byteLength(payload),
          },
        },
        (response) => {
          let data = "";
          response.on("data", (c) => (data += c));
          response.on("end", () => {
            clearTimeout(timer);
            resolve({ statusCode: response.statusCode, data });
          });
        }
      );

      req.on("error", (err) => {
        clearTimeout(timer);
        reject(err);
      });

      req.write(payload);
      req.end();
    });

    if (res.statusCode >= 400) {
      const err = new Error(`Tavily API responded with HTTP ${res.statusCode}: ${res.data}`);
      err.statusCode = res.statusCode;
      err.code = "RESEARCH_PROVIDER_ERROR";
      throw err;
    }

    let parsed;
    try {
      parsed = JSON.parse(res.data);
    } catch (_) {
      const err = new Error("Malformed JSON received from Tavily API.");
      err.code = "RESEARCH_PROVIDER_ERROR";
      throw err;
    }

    const rawResults = Array.isArray(parsed.results) ? parsed.results : [];
    return rawResults.map((r) => {
      let source = "web";
      try {
        if (r.url) source = new URL(r.url).hostname.replace(/^www\./, "");
      } catch (_) {}

      const snippet = String(r.content || "").slice(0, 500);
      return {
        title: String(r.title || "Search Result").trim(),
        url: r.url,
        snippet,
        content: snippet,
        source,
        publishedAt: r.published_date || null,
        relevanceScore: typeof r.score === "number" ? Math.round(r.score * 100) / 100 : 0.9,
      };
    });
  }

  /**
   * Search the web via SerpApi Google Search API.
   */
  async _searchSerpApi(query, apiKey, maxResults = 5) {
    const num = Math.min(Number(maxResults) || 5, 10);
    const targetUrl = `https://serpapi.com/search.json?engine=google&api_key=${encodeURIComponent(apiKey)}&q=${encodeURIComponent(query)}&num=${num}`;

    const res = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        req.destroy();
        const err = new Error("SerpApi request timed out after 8000ms.");
        err.code = "RESEARCH_TIMEOUT";
        reject(err);
      }, 8000);

      const req = https.get(
        targetUrl,
        {
          headers: {
            Accept: "application/json",
            "User-Agent": "CareerForge-ResearchAgent/1.0",
          },
        },
        (response) => {
          let data = "";
          response.on("data", (c) => (data += c));
          response.on("end", () => {
            clearTimeout(timer);
            resolve({ statusCode: response.statusCode, data });
          });
        }
      );

      req.on("error", (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });

    if (res.statusCode >= 400) {
      const err = new Error(`SerpApi responded with HTTP ${res.statusCode}: ${res.data}`);
      err.statusCode = res.statusCode;
      err.code = "RESEARCH_PROVIDER_ERROR";
      throw err;
    }

    let parsed;
    try {
      parsed = JSON.parse(res.data);
    } catch (_) {
      const err = new Error("Malformed JSON received from SerpApi.");
      err.code = "RESEARCH_PROVIDER_ERROR";
      throw err;
    }

    const organic = Array.isArray(parsed.organic_results) ? parsed.organic_results : [];
    return organic.map((r, idx) => {
      let source = r.displayed_link || "web";
      try {
        if (r.link) source = new URL(r.link).hostname.replace(/^www\./, "");
      } catch (_) {}

      const snippet = String(r.snippet || "").slice(0, 500);
      return {
        title: String(r.title || "Search Result").trim(),
        url: r.link,
        snippet,
        content: snippet,
        source,
        publishedAt: r.date || null,
        relevanceScore: Math.max(0.5, Math.round((1 - idx * 0.08) * 100) / 100),
      };
    });
  }

  /**
   * Search the web for career, role, or company insights.
   * Deterministic priority:
   * 1. Tavily (primary)
   * 2. SerpApi (fallback)
   * If neither configured, returns honest RESEARCH_PROVIDER_NOT_CONFIGURED.
   */
  async searchWeb(query, { maxResults = 5, bypassCache = false } = {}) {
    const cleanQuery = String(query || "").trim();
    if (!cleanQuery) {
      throw new Error("Search query must be a non-empty string.");
    }

    if (!bypassCache) {
      const cached = getCachedResearch(cleanQuery);
      if (cached) {
        return cached;
      }
    }

    const tavilyKey = process.env.TAVILY_API_KEY;
    const serpApiKey = process.env.SERPAPI_API_KEY;

    if (!tavilyKey && !serpApiKey) {
      return {
        available: false,
        code: "RESEARCH_PROVIDER_NOT_CONFIGURED",
        provider: "none",
        message: "Live web search requires an external provider key (TAVILY_API_KEY or SERPAPI_API_KEY). No simulated or fake web results are generated. Structured Adzuna job search remains active.",
        query: cleanQuery,
        results: [],
        sources: [],
      };
    }

    let results = [];
    let usedProvider = null;
    let primaryError = null;

    // 1. Try Primary: Tavily
    if (tavilyKey) {
      try {
        results = await this._searchTavily(cleanQuery, tavilyKey, maxResults);
        usedProvider = "tavily";
      } catch (err) {
        primaryError = err;
      }
    }

    // 2. Fallback to SerpApi if Tavily unconfigured or failed
    if ((!usedProvider || results.length === 0) && serpApiKey) {
      try {
        results = await this._searchSerpApi(cleanQuery, serpApiKey, maxResults);
        usedProvider = "serpapi";
      } catch (fallbackErr) {
        if (!primaryError) primaryError = fallbackErr;
      }
    }

    if (!usedProvider && primaryError) {
      const isTimeout = primaryError.code === "RESEARCH_TIMEOUT" || /timeout/i.test(primaryError.message);
      return {
        available: false,
        code: isTimeout ? "RESEARCH_TIMEOUT" : "RESEARCH_PROVIDER_ERROR",
        provider: tavilyKey ? "tavily" : "serpapi",
        message: `Web research failed: ${primaryError.message}`,
        query: cleanQuery,
        results: [],
        sources: [],
      };
    }

    if (results.length === 0) {
      return {
        available: true,
        code: "NO_RESEARCH_RESULTS",
        provider: usedProvider,
        message: `No public research results found for "${cleanQuery}".`,
        query: cleanQuery,
        results: [],
        sources: [],
      };
    }

    const response = {
      available: true,
      provider: usedProvider,
      query: cleanQuery,
      results,
      sources: results.map((r) => ({
        title: r.title,
        url: r.url,
        source: r.source,
        publishedAt: r.publishedAt,
      })),
    };

    setCachedResearch(cleanQuery, response);
    return response;
  }

  /**
   * Research a specific company's tech stack, culture, or interview trends.
   * Prioritizes official career portals and reputable engineering sources.
   */
  async researchCompany(companyName) {
    const cleanName = String(companyName || "").trim();
    if (!cleanName) {
      throw new Error("Company name must be a non-empty string.");
    }

    return await this.searchWeb(
      `${cleanName} engineering tech stack culture interview questions careers`,
      { maxResults: 5 }
    );
  }

  /**
   * Research company careers page / requirements.
   */
  async researchCompanyCareers(companyName, role = "") {
    const cleanName = String(companyName || "").trim();
    const cleanRole = String(role || "").trim();
    const query = cleanRole
      ? `${cleanName} ${cleanRole} careers official jobs requirements`
      : `${cleanName} careers jobs portal openings`;

    return await this.searchWeb(query, { maxResults: 5 });
  }

  /**
   * Fetch and synthesize public job requirements from a verified career page URL.
   * Enforces strict SSRF defense.
   */
  async researchCareerPage(url) {
    if (!url) {
      throw new Error("URL is required to research career page.");
    }

    // SSRF validation and safe fetch with DNS rebinding defense
    const page = await ssrfSafeFetch(url, { timeoutMs: 8000 });

    // Sanitize HTML into clean readable text
    const cleanText = page.body
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, " ")
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 4000);

    return {
      available: true,
      url: page.url,
      snippet: cleanText.slice(0, 600),
      textLength: cleanText.length,
      extractedContent: cleanText,
    };
  }
}

const careerResearchService = new CareerResearchService();

module.exports = {
  isPrivateIPv4,
  isPrivateIPv6,
  validateUrlForSSRF,
  ssrfSafeFetch,
  SSRFSecurityError,
  CareerResearchService,
  careerResearchService,
  clearResearchCache,
};
