"use strict";

const { validateUrlForSSRF } = require("../research/careerResearch.service");

const INTERNAL_LEAK_PATTERNS = [
  /General Career Assistant/i,
  /No domain-specific trigger matched/i,
  /routing safely to general career assistant/i,
  /Target Role:\s*(?:Not specified|None)/i,
  /Verified Skills:\s*(?:None recorded|None)/i,
  /Executed request across authorized domain tools/i,
];

function isModelReady(model) {
  if (!model) return false;
  if (!model.db) return true;
  return model.db.readyState === 1;
}

function containsInternalLeak(text) {
  if (typeof text !== "string" || !text.trim()) return false;
  return INTERNAL_LEAK_PATTERNS.some((pattern) => pattern.test(text));
}

function sanitizeOutputText(text, fallback = "") {
  if (typeof text !== "string") return fallback;
  const cleaned = text.replace(/\u0000/g, "").trim();
  if (!cleaned || containsInternalLeak(cleaned)) return fallback;
  return cleaned;
}

function sanitizePromptInput(text, maxLength = 4000) {
  if (typeof text !== "string") return "";
  return text
    .replace(/\u0000/g, "")
    .replace(/<\|(?:im_start|im_end|system|assistant|user)\|>/gi, "")
    .replace(/^\s*(?:system|developer)\s*:\s*/gim, "")
    .replace(/ignore (?:all )?(?:previous|prior|above) instructions/gi, "[filtered-instruction]")
    .trim()
    .slice(0, maxLength);
}

function tryParseJson(str) {
  try {
    return JSON.parse(str);
  } catch {
    const withoutTrailingCommas = str.replace(/,\s*([}\]])/g, "$1");
    return JSON.parse(withoutTrailingCommas);
  }
}

function extractJsonObject(raw) {
  const withoutThinking = String(raw || "")
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/<thought>[\s\S]*?<\/thought>/gi, "")
    .replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, "")
    .trim();

  const fenceMatch = withoutThinking.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const cleaned = (fenceMatch ? fenceMatch[1] : withoutThinking)
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return tryParseJson(cleaned);
  } catch {
    const text = withoutThinking;
    const start = text.indexOf("{");
    if (start === -1) {
      throw new Error("No structured JSON object found.");
    }
    let depth = 0;
    let inString = false;
    let escape = false;
    for (let i = start; i < text.length; i++) {
      const ch = text[i];
      if (escape) {
        escape = false;
        continue;
      }
      if (ch === "\\" && inString) {
        escape = true;
        continue;
      }
      if (ch === "\"") {
        inString = !inString;
        continue;
      }
      if (!inString) {
        if (ch === "{") depth += 1;
        else if (ch === "}") {
          depth -= 1;
          if (depth === 0) {
            return tryParseJson(text.slice(start, i + 1));
          }
        }
      }
    }
    throw new Error("Malformed JSON payload in AI response.");
  }
}

function isPrivateOrReservedIpHost(rawHostname = "") {
  const host = String(rawHostname || "")
    .replace(/^\[|\]$/g, "")
    .toLowerCase()
    .trim();
  if (!host) return true;

  if (
    host === "localhost" ||
    host === "localhost." ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost")
  ) {
    return true;
  }

  // IPv6 checks (including IPv4-mapped ::ffff:a.b.c.d and ::ffff:7f00:1)
  if (host.includes(":")) {
    if (
      host === "::1" ||
      host === "::" ||
      host.startsWith("fe80:") ||
      host.startsWith("fc") ||
      host.startsWith("fd") ||
      host.startsWith("::ffff:127.") ||
      host.startsWith("::ffff:10.") ||
      host.startsWith("::ffff:192.168.") ||
      host.startsWith("::ffff:169.254.") ||
      host.startsWith("::ffff:0.") ||
      host.startsWith("::ffff:7f")
    ) {
      return true;
    }
    const mapped172 = host.match(/^::ffff:172\.(\d+)\./);
    if (mapped172 && Number(mapped172[1]) >= 16 && Number(mapped172[1]) <= 31) {
      return true;
    }
  }

  // Standard dotted IPv4 checks
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, a, b, c, d] = ipv4Match.map(Number);
    if ([a, b, c, d].some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }

  // Reject single-integer / hex / octal IP notations such as http://2130706433 or http://0x7f000001
  if (/^(?:0x[0-9a-f]+|0[0-7]+|\d+)$/i.test(host)) {
    return true;
  }

  return false;
}

async function validateSafeHttpUrl(rawUrl, { skipDnsLookup = false } = {}) {
  const value = String(rawUrl || "").trim();
  if (!value) {
    return { valid: false, reason: "URL cannot be empty." };
  }

  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return { valid: false, reason: "Invalid URL format." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { valid: false, reason: "Only http:// and https:// URLs are supported." };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, reason: "URLs containing embedded credentials are not allowed." };
  }

  if (!parsed.hostname || parsed.hostname.length > 255) {
    return { valid: false, reason: "Invalid hostname." };
  }

  if (isPrivateOrReservedIpHost(parsed.hostname)) {
    return { valid: false, reason: "Private or local network URLs are prohibited." };
  }

  if (skipDnsLookup) {
    return { valid: true, url: parsed.toString(), hostname: parsed.hostname };
  }

  try {
    await validateUrlForSSRF(parsed.toString());
    return { valid: true, url: parsed.toString(), hostname: parsed.hostname };
  } catch (err) {
    return { valid: false, reason: err?.message || "Blocked unsafe URL." };
  }
}

module.exports = {
  isModelReady,
  containsInternalLeak,
  sanitizeOutputText,
  sanitizePromptInput,
  extractJsonObject,
  validateSafeHttpUrl,
  isPrivateOrReservedIpHost,
};
