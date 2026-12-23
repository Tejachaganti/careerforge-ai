"use strict";

const axios = require("axios");
const cheerio = require("cheerio");
const dns = require("dns").promises;
const net = require("net");

const DEFAULT_MAX_HTML_BYTES = 512 * 1024;
const MAX_TAG_OPENINGS = 25000;
const HTML_CONTENT_TYPE_PATTERN = /^(text\/html|application\/xhtml\+xml)(?:\s*;.*)?$/i;

/**
 * Validates that a response Content-Type header represents HTML or XHTML.
 */
function isSupportedHtmlContentType(contentType) {
  if (typeof contentType !== "string") return false;
  return HTML_CONTENT_TYPE_PATTERN.test(contentType.trim());
}

/**
 * Linear O(n) pre-parse structural guard counting raw '<' characters.
 * Separate from byte-size limits; does not distinguish text '<' from tag '<',
 * using a generous ceiling to reject extreme tag-bomb payloads without regex/extra parsers.
 */
function countTagOpenings(html, limit = MAX_TAG_OPENINGS) {
  if (typeof html !== "string") return 0;
  let count = 0;
  for (let i = 0; i < html.length; i += 1) {
    if (html.charCodeAt(i) === 60) {
      count += 1;
      if (count > limit) {
        return count;
      }
    }
  }
  return count;
}

/**
 * Checks whether an IPv4 address falls within private, loopback, or link-local ranges.
 */
function isPrivateIPv4(ip) {
  if (typeof ip !== "string") return true;
  const parts = ip.trim().split(".").map(Number);
  if (parts.length !== 4 || parts.some((p) => isNaN(p) || p < 0 || p > 255)) {
    return true;
  }

  const [b0, b1] = parts;
  // 0.0.0.0/8 (Current network)
  if (b0 === 0) return true;
  // 10.0.0.0/8 (Private)
  if (b0 === 10) return true;
  // 127.0.0.0/8 (Loopback)
  if (b0 === 127) return true;
  // 169.254.0.0/16 (Link-Local & Cloud Metadata e.g. AWS 169.254.169.254)
  if (b0 === 169 && b1 === 254) return true;
  // 172.16.0.0/12 (Private 172.16.0.0 - 172.31.255.255)
  if (b0 === 172 && b1 >= 16 && b1 <= 31) return true;
  // 192.168.0.0/16 (Private)
  if (b0 === 192 && b1 === 168) return true;
  // 100.64.0.0/10 (Carrier-Grade NAT)
  if (b0 === 100 && b1 >= 64 && b1 <= 127) return true;
  // 224.0.0.0/4 (Multicast) & 240.0.0.0/4 (Reserved)
  if (b0 >= 224) return true;

  return false;
}

/**
 * Checks whether an IPv6 address falls within private, loopback, or link-local ranges.
 */
function isPrivateIPv6(ip) {
  if (typeof ip !== "string") return true;
  const clean = ip.trim().toLowerCase();

  // Loopback ::1
  if (clean === "::1" || clean === "0:0:0:0:0:0:0:1") return true;
  // Unspecified ::
  if (clean === "::" || clean === "0:0:0:0:0:0:0:0") return true;
  // Unique Local Address fc00::/7 (fc00:: - fdff::)
  if (clean.startsWith("fc") || clean.startsWith("fd")) return true;
  // Link-Local fe80::/10 (fe80:: - febf::)
  if (clean.startsWith("fe8") || clean.startsWith("fe9") || clean.startsWith("fea") || clean.startsWith("feb")) return true;
  // IPv4-mapped IPv6 ::ffff:127.0.0.1
  if (clean.startsWith("::ffff:")) {
    const v4 = clean.replace("::ffff:", "");
    return isPrivateIPv4(v4);
  }

  return false;
}

/**
 * Strict host validation: inspects host string and resolves DNS to verify
 * all associated IP records are public, neutralizing DNS rebinding attacks.
 */
async function verifySafeHost(hostname) {
  if (!hostname || typeof hostname !== "string") {
    throw new Error("Invalid host.");
  }

  const host = hostname.trim().toLowerCase();

  // Block obvious localhost / internal hostnames
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host === "0.0.0.0" ||
    host === "[::1]" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".lan") ||
    host.endsWith(".corp") ||
    host.endsWith(".home")
  ) {
    throw new Error(`Access to internal or local host "${host}" is blocked for security.`);
  }

  // Direct IP literal check: direct IP addresses (v4 or v6) are blocked; portfolios must use public domain names
  if (net.isIP(host) !== 0) {
    throw new Error(`Direct IP address "${host}" is blocked for security.`);
  }

  // Domain name must contain at least one dot
  if (!host.includes(".")) {
    throw new Error(`Invalid host "${host}": Must be a fully qualified public domain.`);
  }

  // DNS resolution rebinding defense
  let records;
  try {
    records = await dns.lookup(host, { all: true });
  } catch (err) {
    throw new Error(`Unable to resolve host "${host}": ${err.message}`);
  }

  if (!records || records.length === 0) {
    throw new Error(`No DNS records found for host "${host}".`);
  }

  for (const record of records) {
    if (record.family === 4 && isPrivateIPv4(record.address)) {
      throw new Error(`Host "${host}" resolves to private/loopback IPv4 address "${record.address}", which is blocked.`);
    }
    if (record.family === 6 && isPrivateIPv6(record.address)) {
      throw new Error(`Host "${host}" resolves to private/loopback IPv6 address "${record.address}", which is blocked.`);
    }
  }

  return true;
}

/**
 * Common technical taxonomy to match against extracted portfolio text.
 */
const TECH_TAXONOMY = [
  "React", "Vue", "Angular", "Svelte", "Next.js", "Nuxt.js", "Remix", "Gatsby",
  "Node.js", "Express", "NestJS", "FastAPI", "Django", "Flask", "Spring Boot",
  "TypeScript", "JavaScript", "Python", "Java", "C++", "C#", "Go", "Rust", "PHP", "Ruby",
  "PostgreSQL", "MySQL", "MongoDB", "Redis", "SQLite", "DynamoDB", "Firebase", "Supabase",
  "Docker", "Kubernetes", "AWS", "Google Cloud", "GCP", "Azure", "Terraform", "CI/CD",
  "GraphQL", "REST", "gRPC", "WebSockets", "Tailwind CSS", "Bootstrap", "HTML", "CSS",
  "Git", "GitHub", "Linux", "Webpack", "Vite", "Kafka", "RabbitMQ", "Microservices"
];

/**
 * Fetches a public webpage safely enforcing SSRF filters, redirects limit, size, and timeout.
 */
async function fetchSafePage(initialUrl, { maxRedirects = 3, timeoutMs = 10000, maxSizeBytes = DEFAULT_MAX_HTML_BYTES } = {}) {
  let currentUrl = initialUrl;
  let redirectsCount = 0;

  while (redirectsCount <= maxRedirects) {
    let parsed;
    try {
      parsed = new URL(currentUrl);
    } catch {
      throw new Error(`Invalid URL format: "${currentUrl}"`);
    }

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error(`Protocol "${parsed.protocol}" is not supported. Use http or https.`);
    }

    // SSRF verification on hostname
    await verifySafeHost(parsed.hostname);

    const response = await axios.get(currentUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36 CareerForgeAI/2.0",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.5",
      },
      maxRedirects: 0, // Manual redirect validation
      validateStatus: (status) => (status >= 200 && status < 400),
      timeout: timeoutMs,
      maxContentLength: maxSizeBytes,
      responseType: "text",
    });

    // Check for redirect status
    if (response.status >= 300 && response.status < 400 && response.headers.location) {
      redirectsCount += 1;
      if (redirectsCount > maxRedirects) {
        throw new Error(`Exceeded maximum redirect limit of ${maxRedirects}.`);
      }
      const redirectTarget = new URL(response.headers.location, currentUrl).href;
      currentUrl = redirectTarget;
      continue;
    }

    const contentType = String(response.headers["content-type"] || "").trim();
    if (!isSupportedHtmlContentType(contentType)) {
      throw new Error(`Unsupported Content-Type "${contentType || "missing"}": expected text/html or application/xhtml+xml.`);
    }

    const html = typeof response.data === "string" ? response.data : String(response.data || "");
    if (html.length > maxSizeBytes || Buffer.byteLength(html, "utf8") > maxSizeBytes) {
      throw new Error(`Portfolio HTML exceeds maximum allowed size of ${maxSizeBytes} bytes.`);
    }

    return {
      html,
      finalUrl: currentUrl,
      statusCode: response.status,
      contentType,
    };
  }

  throw new Error("Failed to retrieve portfolio: Redirect loop detected.");
}

/**
 * Parses portfolio HTML using Cheerio to extract metadata, headings, sections,
 * projects, technologies, and external links.
 */
function parsePortfolioHtml(html, pageUrl, { maxSizeBytes = DEFAULT_MAX_HTML_BYTES, maxTagOpenings = MAX_TAG_OPENINGS } = {}) {
  if (!html || typeof html !== "string") {
    return {
      title: null,
      metaDescription: null,
      headings: [],
      sections: { about: false, projects: false, skills: false, contact: false, resume: false },
      projects: [],
      technologies: [],
      links: [],
      isJavaScriptOnly: true,
      textLength: 0,
    };
  }

  if (html.length > maxSizeBytes) {
    throw new Error(`Portfolio HTML exceeds maximum allowed size of ${maxSizeBytes} bytes.`);
  }

  if (countTagOpenings(html, maxTagOpenings) > maxTagOpenings) {
    throw new Error(`Portfolio HTML exceeds maximum tag-opening limit of ${maxTagOpenings}.`);
  }

  const $ = cheerio.load(html);

  // Remove scripts, styles, and SVG paths from text extraction
  $("script, style, noscript, svg").remove();

  // 1. Title & Meta Description
  const title =
    $("title").text().trim() ||
    $('meta[property="og:title"]').attr("content") ||
    $('meta[name="twitter:title"]').attr("content") ||
    null;

  const metaDescription =
    $('meta[name="description"]').attr("content") ||
    $('meta[property="og:description"]').attr("content") ||
    $('meta[name="twitter:description"]').attr("content") ||
    null;

  // 2. Headings (h1 - h3)
  const headings = [];
  $("h1, h2, h3").each((_, el) => {
    const text = $(el).text().replace(/\s+/g, " ").trim();
    if (text && text.length > 2 && text.length < 120 && !headings.includes(text)) {
      headings.push(text);
    }
  });

  const fullBodyText = $("body").text().replace(/\s+/g, " ").trim();
  const lowerBodyText = fullBodyText.toLowerCase();

  // 3. Sections Detection
  const hasHeadingOrText = (keywords) => {
    const regex = new RegExp(`\\b(?:${keywords.join("|")})\\b`, "i");
    return headings.some((h) => regex.test(h)) || regex.test(lowerBodyText);
  };

  const sections = {
    about: hasHeadingOrText(["about", "about me", "bio", "who i am", "background", "story"]),
    projects: hasHeadingOrText(["projects", "portfolio", "work", "showcase", "case studies", "applications"]),
    skills: hasHeadingOrText(["skills", "tech stack", "technologies", "tools", "competencies", "experience with"]),
    contact: hasHeadingOrText(["contact", "get in touch", "reach out", "email me", "say hello"]),
    resume: hasHeadingOrText(["resume", "cv", "curriculum vitae", "view resume", "download cv"]),
  };

  // 4. Links & Contacts Extraction
  const links = [];
  const linkSet = new Set();
  let contactEmail = null;

  $("a[href]").each((_, el) => {
    const rawHref = $(el).attr("href");
    const linkText = $(el).text().replace(/\s+/g, " ").trim();
    if (!rawHref) return;

    if (rawHref.startsWith("mailto:")) {
      const email = rawHref.replace("mailto:", "").split("?")[0].trim();
      if (email && !contactEmail) contactEmail = email;
      return;
    }

    let absoluteUrl;
    try {
      absoluteUrl = new URL(rawHref, pageUrl).href;
    } catch {
      return;
    }

    if (linkSet.has(absoluteUrl)) return;
    linkSet.add(absoluteUrl);

    const lowerHref = absoluteUrl.toLowerCase();
    if (lowerHref.includes("github.com/")) {
      links.push({ type: "github", url: absoluteUrl, label: linkText || "GitHub" });
    } else if (lowerHref.includes("linkedin.com/in/")) {
      links.push({ type: "linkedin", url: absoluteUrl, label: linkText || "LinkedIn" });
    } else if (lowerHref.includes("resume") || lowerHref.includes("cv") || lowerHref.endsWith(".pdf")) {
      links.push({ type: "resume", url: absoluteUrl, label: linkText || "Resume PDF" });
      sections.resume = true;
    } else if (!absoluteUrl.startsWith(pageUrl)) {
      links.push({ type: "external", url: absoluteUrl, label: linkText || "External Link" });
    }
  });

  // Check email in body text if not found in mailto
  if (!contactEmail) {
    const emailMatch = fullBodyText.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,7}\b/);
    if (emailMatch) contactEmail = emailMatch[0];
  }
  if (contactEmail) {
    sections.contact = true;
  }

  // 5. Projects Extraction
  const projects = [];
  const projectCards = $("article, [class*='project'], [class*='work-card'], [id*='project']");

  projectCards.each((_, el) => {
    const tagName = (el.tagName || "").toLowerCase();
    if (tagName === "section" || tagName === "main" || $(el).find("[class*='project']").length > 0) {
      return;
    }
    const cardTitle = $(el).find("h2, h3, h4, [class*='title']").first().text().replace(/\s+/g, " ").trim();
    const cardDesc = $(el).find("p").first().text().replace(/\s+/g, " ").trim();
    let cardGithub = $(el).find("a[href*='github.com']").first().attr("href") || null;
    let cardLive =
      $(el).find("a[href^='http']:not([href*='github.com'])").first().attr("href") ||
      null;

    if (cardTitle && cardTitle.length > 2 && cardTitle.length < 80) {
      if (!projects.some((p) => p.name.toLowerCase() === cardTitle.toLowerCase())) {
        projects.push({
          name: cardTitle,
          description: cardDesc || null,
          technologies: [],
          liveUrl: cardLive,
          githubUrl: cardGithub,
        });
      }
    }
  });

  // Fallback: If no structured cards found, collect GitHub repo links as projects
  if (projects.length === 0) {
    links
      .filter((l) => l.type === "github" && l.url.split("/").filter(Boolean).length >= 4)
      .slice(0, 6)
      .forEach((ghLink) => {
        const parts = ghLink.url.split("/").filter(Boolean);
        const repoName = parts[parts.length - 1];
        if (repoName && repoName !== "profile" && !projects.some((p) => p.name === repoName)) {
          projects.push({
            name: repoName,
            description: ghLink.label && ghLink.label !== "GitHub" ? ghLink.label : `Project repository on GitHub: ${repoName}`,
            technologies: [],
            liveUrl: null,
            githubUrl: ghLink.url,
          });
        }
      });
  }

  // 6. Technologies Identification
  const searchableText = `${title || ""} ${metaDescription || ""} ${fullBodyText}`;
  const detectedTech = [];
  for (const tech of TECH_TAXONOMY) {
    const escaped = tech.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "i");
    if (regex.test(searchableText)) {
      detectedTech.push(tech);
    }
  }

  // 7. Check if page appears to be a client-rendered SPA with negligible static text
  const isJavaScriptOnly = fullBodyText.length < 250 && projects.length === 0 && detectedTech.length === 0;

  return {
    title,
    metaDescription,
    headings: headings.slice(0, 15),
    sections,
    projects: projects.slice(0, 12),
    technologies: detectedTech,
    links,
    contactEmail,
    isJavaScriptOnly,
    textLength: fullBodyText.length,
  };
}

module.exports = {
  isPrivateIPv4,
  isPrivateIPv6,
  verifySafeHost,
  fetchSafePage,
  parsePortfolioHtml,
  TECH_TAXONOMY,
  DEFAULT_MAX_HTML_BYTES,
  MAX_TAG_OPENINGS,
  isSupportedHtmlContentType,
  countTagOpenings,
};
