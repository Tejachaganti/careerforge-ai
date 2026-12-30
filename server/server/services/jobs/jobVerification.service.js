"use strict";

const net = require("node:net");
const { URL } = require("node:url");
const axios = require("axios");
const {
  isPrivateIPv4,
  isPrivateIPv6,
  PROHIBITED_HOSTNAMES: IMPORTED_PROHIBITED_HOSTS,
  validateUrlForSSRF,
} = require("../research/careerResearch.service");

const PROHIBITED_HOSTNAMES = IMPORTED_PROHIBITED_HOSTS || new Set([
  "localhost",
  "localhost.",
  "metadata.google.internal",
  "instance-data",
  "metadata.internal",
  "169.254.169.254",
  "0.0.0.0",
  "0",
  "127.0.0.1",
  "::1",
]);
const {
  findRegistryEmployerByBoard,
  findRegistryEmployerByCompany,
  normalizeCompanyName,
} = require("./providers/officialEmployerRegistry");

const TRACKING_QUERY_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "ref",
  "referrer",
  "fbclid",
  "gclid",
  "mc_cid",
  "mc_eid",
  "gh_src",
  "lever-source",
]);

const CLOSED_LISTING_PATTERNS = [
  /no longer accepting applications/i,
  /this job has expired/i,
  /position has been filled/i,
  /job posting (?:has )?closed/i,
  /sorry,\s*we couldn'?t find that job/i,
  /the job you are looking for is no longer available/i,
  /this role has been closed/i,
];

const OPEN_LISTING_PATTERNS = [
  /apply for this job/i,
  /apply now/i,
  /submit application/i,
  /application_form/i,
  /<form[^>]+(?:apply|application|candidate|greenhouse|lever|ashby)/i,
  /data-qa=["']btn-apply["']/i,
  /ashby-job-posting/i,
  /lever-apply/i,
];

function isGenericCareersIndex(pathname = "", search = "", originalPathname = "") {
  const clean = String(pathname || "/").replace(/\/+$/, "").toLowerCase() || "/";
  if (search && /gh_jid=|jobid=|postingid=/i.test(search)) return false;
  if (clean === "/" || clean === "/careers" || clean === "/jobs" || clean === "/open-roles" || clean === "/about/careers") {
    return true;
  }
  const origSegs = String(originalPathname || "").split("/").filter(Boolean).length;
  const finalSegs = clean.split("/").filter(Boolean).length;
  if (origSegs >= 2 && finalSegs <= 1) {
    return true;
  }
  return false;
}

function isBlockedHostnameOrIp(rawHost = "") {
  const host = String(rawHost || "")
    .replace(/^\[|\]$/g, "")
    .toLowerCase()
    .trim();
  if (!host) return true;
  if (PROHIBITED_HOSTNAMES.has(host)) return true;
  if (host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".localhost")) {
    return true;
  }
  if (net.isIPv4(host)) return isPrivateIPv4(host);
  if (net.isIPv6(host)) return isPrivateIPv6(host);
  if (/^(?:0x[0-9a-f]+|0[0-7]+|\d+)$/i.test(host)) return true;
  return false;
}

function canonicalizeJobUrl(rawUrl) {
  const value = String(rawUrl || "").trim();
  if (!value) {
    return { valid: false, canonicalUrl: "", hostname: "", reason: "Empty job URL." };
  }

  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return { valid: false, canonicalUrl: "", hostname: "", reason: "Invalid URL format." };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { valid: false, canonicalUrl: "", hostname: "", reason: "Only http/https job URLs are permitted." };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, canonicalUrl: "", hostname: "", reason: "Credentials inside job URL are prohibited." };
  }

  if (isBlockedHostnameOrIp(parsed.hostname)) {
    return { valid: false, canonicalUrl: "", hostname: "", reason: "Private, loopback, or internal job URLs are blocked." };
  }

  const nextParams = new URLSearchParams();
  for (const [k, v] of parsed.searchParams.entries()) {
    if (!TRACKING_QUERY_PARAMS.has(k.toLowerCase())) {
      nextParams.append(k, v);
    }
  }
  const qs = nextParams.toString();
  const cleanPathname = parsed.pathname.replace(/\/+$/, "") || "/";
  const canonicalUrl = `${parsed.protocol}//${parsed.hostname.toLowerCase()}${
    parsed.port ? `:${parsed.port}` : ""
  }${cleanPathname}${qs ? `?${qs}` : ""}`;

  return {
    valid: true,
    canonicalUrl,
    hostname: parsed.hostname.toLowerCase(),
    pathname: cleanPathname,
  };
}

function verifyAtsOwnership(hostname = "", pathname = "", job = {}) {
  const host = String(hostname || "").toLowerCase();
  const pathLower = String(pathname || "").toLowerCase();
  const boardEntry = findRegistryEmployerByBoard(job.sourceProvider || job.source, job.boardToken);
  const companyEntry = findRegistryEmployerByCompany(job.company);

  // Guard against board/company spoofing: if both are present they must agree
  if (boardEntry && companyEntry && boardEntry.employerId !== companyEntry.employerId) {
    return {
      verified: false,
      status: "Ownership Mismatch",
      reason: `Claimed employer "${job.company}" does not match ATS board owner "${boardEntry.company}".`,
      registryEntry: null,
    };
  }
  if (boardEntry && job.company && !companyEntry) {
    return {
      verified: false,
      status: "Ownership Mismatch",
      reason: `Claimed employer "${job.company}" does not match registered ATS board "${boardEntry.company}".`,
      registryEntry: null,
    };
  }

  const registryEntry = companyEntry || boardEntry;
  const isGreenhouse =
    host === "boards.greenhouse.io" ||
    host === "job-boards.greenhouse.io" ||
    host === "job-boards.eu.greenhouse.io";
  const isLever = host === "jobs.lever.co";
  const isAshby = host === "jobs.ashbyhq.com";
  const isSmartRecruiters = host === "jobs.smartrecruiters.com" || host === "careers.smartrecruiters.com";
  const isWorkday = host.endsWith(".myworkdayjobs.com");

  if (registryEntry) {
    const allowedHosts = Array.isArray(registryEntry.allowedJobHosts) ? registryEntry.allowedJobHosts : [];
    const domainMatch =
      host === registryEntry.officialDomain ||
      host.endsWith(`.${registryEntry.officialDomain}`) ||
      allowedHosts.includes(host);

    if (!domainMatch) {
      return {
        verified: false,
        status: "Ownership Mismatch",
        reason: `Host "${host}" is not authorized for registered employer "${registryEntry.company}".`,
        registryEntry,
      };
    }

    if ((isGreenhouse || isLever || isAshby || isSmartRecruiters) && registryEntry.boardToken) {
      const expectedSlug = `/${String(registryEntry.boardToken).toLowerCase()}`;
      if (!pathLower.startsWith(expectedSlug)) {
        return {
          verified: false,
          status: "Ownership Mismatch",
          reason: `ATS path "${pathLower}" does not match registered employer board "${registryEntry.boardToken}".`,
          registryEntry,
        };
      }
    }

    if (isWorkday) {
      const expectedHost = `${String(registryEntry.workdayTenant || "").toLowerCase()}.${String(
        registryEntry.workdayDatacenter || ""
      ).toLowerCase()}.myworkdayjobs.com`;
      const expectedSite = `/${String(registryEntry.boardToken || "").toLowerCase()}`;
      if (host !== expectedHost || !pathLower.includes(expectedSite)) {
        return {
          verified: false,
          status: "Ownership Mismatch",
          reason: `Workday host/path does not match registered portal for "${registryEntry.company}".`,
          registryEntry,
        };
      }
    }

    return {
      verified: true,
      status: "Official Source Verified",
      reason: `Verified against registered employer ${registryEntry.company} (${registryEntry.officialDomain}).`,
      registryEntry,
    };
  }

  // Independent corporate domain ownership (explicitly provided official domain without relying on shared ATS host)
  const expectedDomain = String(job.employerDomain || "").toLowerCase().trim();
  const isSharedAtsHost = isGreenhouse || isLever || isAshby || isSmartRecruiters || isWorkday;
  if (expectedDomain && !isSharedAtsHost && (host === expectedDomain || host.endsWith(`.${expectedDomain}`))) {
    return {
      verified: true,
      status: "Official Source Verified",
      reason: `URL hosted directly on employer's verified corporate domain "${expectedDomain}".`,
      registryEntry: null,
    };
  }

  return {
    verified: false,
    status: isSharedAtsHost ? "Unverified ATS Board" : "Unverified External Source",
    reason: `Employer-to-domain ownership on "${host}" could not be independently verified; ATS domain alone is insufficient.`,
    registryEntry: null,
  };
}

class JobVerificationService {
  constructor({ httpClient = axios, ssrfValidator = validateUrlForSSRF } = {}) {
    this.httpClient = httpClient;
    this.ssrfValidator = ssrfValidator;
  }

  verifyStatic(job = {}) {
    const checkedAt = job.lastVerifiedAt || new Date().toISOString();
    const urlCheck = canonicalizeJobUrl(job.url || job.redirectUrl || job.canonicalUrl);
    if (!urlCheck.valid) {
      return {
        ...job,
        canonicalUrl: "",
        sourceVerificationStatus: "Verification Unavailable",
        applicationAvailabilityStatus: "Status Unconfirmed",
        lastVerifiedAt: checkedAt,
        verificationHistory: [
          ...(Array.isArray(job.verificationHistory) ? job.verificationHistory : []),
          {
            checkedAt,
            status: "Verification Unavailable",
            availabilityStatus: "Status Unconfirmed",
            method: "url_validation",
            note: urlCheck.reason,
          },
        ],
      };
    }

    const ownership = verifyAtsOwnership(urlCheck.hostname, urlCheck.pathname, job);
    let sourceStatus = ownership.status;
    if (job.sourceType === "authorized_api_feed" && !ownership.verified) {
      sourceStatus = "API Feed (Third-Party Verified Link)";
    }

    const availability =
      !ownership.verified
        ? "Status Unconfirmed"
        : job.applicationAvailabilityStatus ||
          (job.sourceType === "official_ats" ? "Accepting Applications" : "Status Unconfirmed");

    return {
      ...job,
      url: job.url || urlCheck.canonicalUrl,
      canonicalUrl: urlCheck.canonicalUrl,
      employerDomain: job.employerDomain || ownership.registryEntry?.officialDomain || urlCheck.hostname,
      sourceVerificationStatus: job.sourceVerificationStatus || sourceStatus,
      applicationAvailabilityStatus: availability,
      lastVerifiedAt: checkedAt,
      verificationHistory: Array.isArray(job.verificationHistory) && job.verificationHistory.length > 0
        ? job.verificationHistory
        : [
            {
              checkedAt,
              status: sourceStatus,
              availabilityStatus: availability,
              method: job.sourceType === "official_ats" ? "official_ats_api" : "url_validation",
              note: ownership.reason,
            },
          ],
    };
  }

  /**
   * Perform an actual bounded HTTP verification of a job URL.
   * Never marks a listing "Open" solely on HTTP 200 without confirming open signals.
   */
  async verifyLive(job = {}, { skipDnsLookup = false } = {}) {
    const checkedAt = new Date().toISOString();
    const urlCheck = canonicalizeJobUrl(job.canonicalUrl || job.url || job.redirectUrl);
    if (!urlCheck.valid) {
      return {
        ...job,
        isExpired: false,
        sourceVerificationStatus: "Verification Unavailable",
        applicationAvailabilityStatus: "Status Unconfirmed",
        lastVerifiedAt: checkedAt,
        verificationHistory: [
          ...(Array.isArray(job.verificationHistory) ? job.verificationHistory : []),
          {
            checkedAt,
            status: "Verification Unavailable",
            availabilityStatus: "Status Unconfirmed",
            method: "live_http_check",
            note: urlCheck.reason,
          },
        ],
      };
    }

    try {
      const maxHops = 3;
      let currentUrl = urlCheck.canonicalUrl;
      let response = null;

      for (let hop = 0; hop <= maxHops; hop++) {
        const hopCheck = canonicalizeJobUrl(currentUrl);
        if (!hopCheck.valid) {
          return {
            ...job,
            canonicalUrl: urlCheck.canonicalUrl,
            isExpired: false,
            sourceVerificationStatus: "Verification Unavailable",
            applicationAvailabilityStatus: "Status Unconfirmed",
            lastVerifiedAt: checkedAt,
            verificationHistory: [
              ...(Array.isArray(job.verificationHistory) ? job.verificationHistory : []),
              {
                checkedAt,
                status: "Verification Unavailable",
                availabilityStatus: "Status Unconfirmed",
                method: "live_http_check",
                note: `Blocked unsafe redirect hop: ${hopCheck.reason}`,
              },
            ].slice(-10),
          };
        }

        if (!skipDnsLookup) {
          await this.ssrfValidator(hopCheck.canonicalUrl);
        }

        response = await this.httpClient.get(hopCheck.canonicalUrl, {
          timeout: 7000,
          maxRedirects: 0,
          validateStatus: () => true,
          maxContentLength: 512 * 1024,
          headers: {
            "User-Agent": "CareerForgeAI-JobVerifier/1.0 (+official-vacancy-check)",
            Accept: "text/html,application/json;q=0.9,*/*;q=0.8",
          },
        });

        const hopStatus = Number(response?.status || 0);
        const locationHeader = response?.headers?.location || response?.headers?.Location;
        if (hopStatus >= 300 && hopStatus < 400 && locationHeader) {
          if (hop >= maxHops) {
            return {
              ...job,
              canonicalUrl: urlCheck.canonicalUrl,
              isExpired: false,
              sourceVerificationStatus: "Verification Unavailable",
              applicationAvailabilityStatus: "Status Unconfirmed",
              lastVerifiedAt: checkedAt,
              verificationHistory: [
                ...(Array.isArray(job.verificationHistory) ? job.verificationHistory : []),
                {
                  checkedAt,
                  status: "Redirect Limit Exceeded",
                  availabilityStatus: "Status Unconfirmed",
                  httpStatus: hopStatus,
                  method: "live_http_check",
                  note: `Exceeded maximum of ${maxHops} redirect hops.`,
                },
              ].slice(-10),
            };
          }
          let resolvedNext = "";
          try {
            resolvedNext = new URL(String(locationHeader), hopCheck.canonicalUrl).toString();
          } catch {
            resolvedNext = "";
          }
          currentUrl = resolvedNext;
          continue;
        }
        break;
      }

      const httpStatus = Number(response?.status || 0);
      const bodyStr =
        typeof response?.data === "string"
          ? response.data.slice(0, 120000)
          : JSON.stringify(response?.data || "").slice(0, 120000);

      if (httpStatus === 404 || httpStatus === 410 || CLOSED_LISTING_PATTERNS.some((p) => p.test(bodyStr))) {
        return {
          ...job,
          canonicalUrl: urlCheck.canonicalUrl,
          isExpired: true,
          sourceVerificationStatus: "Expired/Withdrawn",
          applicationAvailabilityStatus: "Expired/Withdrawn",
          lastVerifiedAt: checkedAt,
          verificationHistory: [
            ...(Array.isArray(job.verificationHistory) ? job.verificationHistory : []),
            {
              checkedAt,
              status: "Expired/Withdrawn",
              availabilityStatus: "Expired/Withdrawn",
              httpStatus,
              method: "live_http_check",
              note: `Listing returned HTTP ${httpStatus} or closed/withdrawn notice.`,
            },
          ].slice(-10),
        };
      }

      if (httpStatus >= 200 && httpStatus < 300) {
        const redirectedUrl = response?.request?.res?.responseUrl || currentUrl || urlCheck.canonicalUrl;
        const redirectCheck = canonicalizeJobUrl(redirectedUrl);
        if (!redirectCheck.valid) {
          return {
            ...job,
            canonicalUrl: urlCheck.canonicalUrl,
            isExpired: false,
            sourceVerificationStatus: "Verification Unavailable",
            applicationAvailabilityStatus: "Status Unconfirmed",
            lastVerifiedAt: checkedAt,
            verificationHistory: [
              ...(Array.isArray(job.verificationHistory) ? job.verificationHistory : []),
              {
                checkedAt,
                status: "Verification Unavailable",
                availabilityStatus: "Status Unconfirmed",
                httpStatus,
                method: "live_http_check",
                note: `Redirected to unsafe or invalid target: ${redirectCheck.reason}`,
              },
            ].slice(-10),
          };
        }

        const ownership = verifyAtsOwnership(redirectCheck.hostname, redirectCheck.pathname, job);
        let finalSearch = "";
        try {
          finalSearch = new URL(redirectCheck.canonicalUrl).search;
        } catch {}

        const redirectedToUnrelated =
          redirectCheck.hostname !== urlCheck.hostname && !ownership.verified;
        const landedOnGenericIndex =
          redirectCheck.canonicalUrl !== urlCheck.canonicalUrl &&
          isGenericCareersIndex(redirectCheck.pathname, finalSearch, urlCheck.pathname);

        if (redirectedToUnrelated || landedOnGenericIndex) {
          return {
            ...job,
            canonicalUrl: urlCheck.canonicalUrl,
            isExpired: false,
            sourceVerificationStatus: redirectedToUnrelated
              ? "Redirect Mismatch — Unverified Target"
              : "Redirected to Generic Portal",
            applicationAvailabilityStatus: "Status Unconfirmed",
            lastVerifiedAt: checkedAt,
            verificationHistory: [
              ...(Array.isArray(job.verificationHistory) ? job.verificationHistory : []),
              {
                checkedAt,
                status: redirectedToUnrelated ? "Redirect Mismatch" : "Generic Redirect",
                availabilityStatus: "Status Unconfirmed",
                httpStatus,
                method: "live_http_check",
                note: redirectedToUnrelated
                  ? `Listing redirected to unrelated host "${redirectCheck.hostname}".`
                  : "Listing redirected to generic careers index without specific job/apply target.",
              },
            ].slice(-10),
          };
        }

        const hasOpenSignal = OPEN_LISTING_PATTERNS.some((p) => p.test(bodyStr));

        const nextStatus = hasOpenSignal
          ? "Open — Last Checked"
          : ownership.verified
          ? "Official Source Verified"
          : "Application Link Verified";
        const nextAvailability = hasOpenSignal ? "Accepting Applications" : "Status Unconfirmed";

        return {
          ...job,
          canonicalUrl: urlCheck.canonicalUrl,
          isExpired: false,
          sourceVerificationStatus: nextStatus,
          applicationAvailabilityStatus: nextAvailability,
          lastVerifiedAt: checkedAt,
          verificationHistory: [
            ...(Array.isArray(job.verificationHistory) ? job.verificationHistory : []),
            {
              checkedAt,
              status: nextStatus,
              availabilityStatus: nextAvailability,
              httpStatus,
              method: "live_http_check",
              note: hasOpenSignal
                ? "Verified active application page with open submission signals."
                : "HTTP 200 reachable, but explicit application open status could not be confirmed automatically.",
            },
          ].slice(-10),
        };
      }

      const ambiguousStatus =
        httpStatus === 403 || httpStatus === 429 ? "Verification Unavailable" : "Possibly Closed — Needs Recheck";
      return {
        ...job,
        canonicalUrl: urlCheck.canonicalUrl,
        sourceVerificationStatus: ambiguousStatus,
        applicationAvailabilityStatus: "Status Unconfirmed",
        lastVerifiedAt: checkedAt,
        verificationHistory: [
          ...(Array.isArray(job.verificationHistory) ? job.verificationHistory : []),
          {
            checkedAt,
            status: ambiguousStatus,
            availabilityStatus: "Status Unconfirmed",
            httpStatus,
            method: "live_http_check",
            note: `Received HTTP ${httpStatus}; status cannot be established automatically.`,
          },
        ].slice(-10),
      };
    } catch (err) {
      return {
        ...job,
        canonicalUrl: urlCheck.canonicalUrl,
        sourceVerificationStatus: "Verification Unavailable",
        applicationAvailabilityStatus: "Status Unconfirmed",
        lastVerifiedAt: checkedAt,
        verificationHistory: [
          ...(Array.isArray(job.verificationHistory) ? job.verificationHistory : []),
          {
            checkedAt,
            status: "Verification Unavailable",
            availabilityStatus: "Status Unconfirmed",
            method: "live_http_check",
            note: err?.message || "Verification request failed.",
          },
        ].slice(-10),
      };
    }
  }

  /**
   * Deduplicate jobs across providers and feeds, preferring Official Employer ATS records
   * over third-party aggregator records.
   */
  deduplicateJobs(rawJobs = []) {
    const PRIORITY = {
      official_ats: 4,
      official_career_site: 3,
      authorized_api_feed: 2,
      user_pasted: 1,
    };

    const byKey = new Map();
    const keyFor = (job) => {
      const urlPart = canonicalizeJobUrl(job.canonicalUrl || job.url).canonicalUrl;
      const compNorm = normalizeCompanyName(job.company);
      if (job.requisitionId && compNorm) {
        return `req:${compNorm}:${String(job.requisitionId).toLowerCase()}`;
      }
      if (urlPart) {
        return `url:${urlPart}`;
      }
      const titleNorm = String(job.title || "").toLowerCase().replace(/\s+/g, " ").trim();
      const locNorm = String(job.location || "").toLowerCase().split(",")[0].trim();
      return `sig:${titleNorm}|${compNorm}|${locNorm}`;
    };

    for (const raw of Array.isArray(rawJobs) ? rawJobs : []) {
      const verified = this.verifyStatic(raw);
      const keys = [keyFor(verified)];
      const titleCompKey = `tc:${String(verified.title || "").toLowerCase().trim()}|${normalizeCompanyName(verified.company)}|${String(verified.location || "").toLowerCase().split(",")[0].trim()}`;
      keys.push(titleCompKey);

      let matchedBox = null;
      for (const k of keys) {
        if (byKey.has(k)) {
          matchedBox = byKey.get(k);
          break;
        }
      }

      if (!matchedBox) {
        const box = { item: verified };
        byKey.set(keys[0], box);
        if (keys[1] !== keys[0]) byKey.set(keys[1], box);
      } else {
        const curScore = PRIORITY[matchedBox.item.sourceType] || 0;
        const nextScore = PRIORITY[verified.sourceType] || 0;
        if (nextScore > curScore) {
          matchedBox.item = verified;
        }
        for (const k of keys) {
          byKey.set(k, matchedBox);
        }
      }
    }

    // Deduplicate alias map entries back to unique list
    const unique = [];
    const seenBoxes = new Set();
    for (const box of byKey.values()) {
      if (!seenBoxes.has(box)) {
        seenBoxes.add(box);
        unique.push(box.item);
      }
    }
    return unique;
  }
}

module.exports = {
  JobVerificationService,
  jobVerificationService: new JobVerificationService(),
  canonicalizeJobUrl,
  verifyAtsOwnership,
  isBlockedHostnameOrIp,
};
