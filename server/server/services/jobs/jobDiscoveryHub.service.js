"use strict";

const mongoose = require("mongoose");
const Profile = require("../../models/Profile");
const DiscoveredJob = require("../../models/DiscoveredJob");
const { careerContextService } = require("../career/careerContext.service");
const { notificationService } = require("../notification/notification.service");
const { basicAnalysis } = require("./jobAnalysis.service");
const { jobMatchService } = require("./jobMatch.service");
const { jobEligibilityService } = require("./jobEligibility.service");
const { jobFilterService } = require("./jobFilter.service");
const { jobRankingService } = require("./jobRanking.service");
const { jobVerificationService } = require("./jobVerification.service");
const {
  GreenhouseProvider,
  LeverProvider,
  AshbyProvider,
  SmartRecruitersProvider,
  WorkdayProvider,
  AdzunaProvider,
  OFFICIAL_EMPLOYER_REGISTRY,
  listOfficialEmployers,
  findRegistryEmployerByCompany,
  normalizeCompanyName,
} = require("./providers");
const { isIndiaLocation, isGenuineFresherJob } = require("./providers/jobHtmlParser");
const { canonicalizeJobUrl, verifyAtsOwnership } = require("./jobVerification.service");

const BOARD_CACHE_TTL_MS = 5 * 60 * 1000;
const RATE_LIMIT_COOLDOWN_MS = 2 * 60 * 1000;
const PROVIDER_CONCURRENCY_LIMIT = 4;
const MAX_BOARD_CACHE = 40;

async function runWithConcurrency(taskFns = [], concurrency = PROVIDER_CONCURRENCY_LIMIT) {
  const results = new Array(taskFns.length);
  let cursor = 0;
  const workerCount = Math.max(1, Math.min(concurrency, taskFns.length));
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (cursor < taskFns.length) {
        const idx = cursor++;
        results[idx] = await taskFns[idx]();
      }
    })
  );
  return results;
}

function isDbReady(model) {
  return Boolean(model && (!model.db || model.db.readyState === 1 || mongoose.connection?.readyState === 1));
}

function titleTokenSet(title = "") {
  const stop = new Set(["and", "or", "the", "a", "an", "for", "with", "of", "in", "at", "to", "role"]);
  return new Set(
    String(title || "")
      .toLowerCase()
      .replace(/[^a-z0-9+#.\s-]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 2 && !stop.has(w))
  );
}

function titleMatchSimilarity(titleA = "", titleB = "") {
  const normA = String(titleA || "").toLowerCase().replace(/\s+/g, " ").trim();
  const normB = String(titleB || "").toLowerCase().replace(/\s+/g, " ").trim();
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;
  const setA = titleTokenSet(normA);
  const setB = titleTokenSet(normB);
  if (setA.size === 0 || setB.size === 0) return 0;
  let shared = 0;
  for (const tok of setA) {
    if (setB.has(tok)) shared += 1;
  }
  return shared / Math.max(setA.size, setB.size);
}

function selectTargetEmployers({ company = "", query = "", location = "", maxBoards = 8 } = {}) {
  const compNorm = normalizeCompanyName(company);
  const qLower = String(query || "").toLowerCase();
  const locLower = String(location || "").toLowerCase();
  const prefersIndia = !locLower || isIndiaLocation(locLower) || locLower.includes("india");

  const scored = OFFICIAL_EMPLOYER_REGISTRY.map((entry) => {
    let score = 0;
    const entryName = normalizeCompanyName(entry.company);
    if (compNorm && (entryName.includes(compNorm) || compNorm.includes(entryName))) score += 200;
    if (qLower.includes(entry.company.toLowerCase()) || qLower.includes(entry.employerId)) score += 120;
    if ((entry.focus || []).some((f) => qLower.includes(f.toLowerCase()))) score += 25;
    if (locLower && (entry.regions || []).some((r) => locLower.includes(r.toLowerCase()) || r.toLowerCase().includes(locLower))) {
      score += 40;
    }
    if (prefersIndia && entry.indiaHiring) {
      score += 30;
    }
    if (entry.atsProvider === "greenhouse") score += 4;
    if (entry.atsProvider === "smartrecruiters") score += 3;
    if (entry.atsProvider === "lever") score += 3;
    if (entry.atsProvider === "ashby") score += 2;
    if (entry.atsProvider === "workday") score += 2;
    return { entry, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, Math.max(1, Math.min(maxBoards, OFFICIAL_EMPLOYER_REGISTRY.length))).map((s) => s.entry);
}

class JobDiscoveryHubService {
  constructor({
    discoveredJobModel = DiscoveredJob,
    profileModel = Profile,
    careerContext = careerContextService,
    verifier = jobVerificationService,
    filterService = jobFilterService,
    matchService = jobMatchService,
    eligibilityService = jobEligibilityService,
    rankingService = jobRankingService,
    notifications = notificationService,
    providers = null,
  } = {}) {
    this.discoveredJobModel = discoveredJobModel;
    this.profileModel = profileModel;
    this.careerContext = careerContext;
    this.verifier = verifier;
    this.filterService = filterService;
    this.matchService = matchService;
    this.eligibilityService = eligibilityService;
    this.rankingService = rankingService;
    this.notifications = notifications;

    this.providers = providers || {
      greenhouse: new GreenhouseProvider(),
      lever: new LeverProvider(),
      ashby: new AshbyProvider(),
      smartrecruiters: new SmartRecruitersProvider(),
      workday: new WorkdayProvider(),
      adzuna: new AdzunaProvider(),
    };

    this.boardCache = new Map();
    this.inFlightBoards = new Map();
    this.boardCooldowns = new Map();
    this.agentRunHistory = new Map();
  }

  clearCache() {
    this.boardCache.clear();
    this.boardCooldowns.clear();
  }

  listEmployers() {
    return listOfficialEmployers();
  }

  async _fetchEmployerBoardCached(employerConfig, { query = "", location = "", refresh = false, limit = 250 } = {}) {
    const cacheKey = `${employerConfig.atsProvider}:${employerConfig.boardToken}:${employerConfig.atsProvider === "workday" || employerConfig.atsProvider === "smartrecruiters" ? String(query || location || "").toLowerCase().slice(0, 40) : "*"}`;
    const cooldownUntil = this.boardCooldowns.get(cacheKey);
    if (cooldownUntil && Date.now() < cooldownUntil) {
      return {
        jobs: [],
        meta: {
          employer: employerConfig.company,
          provider: employerConfig.atsProvider,
          officialDomain: employerConfig.officialDomain,
          available: false,
          cached: false,
          rateLimited: true,
          cooldownUntil: new Date(cooldownUntil).toISOString(),
          error: "HTTP 429 rate-limit cooldown active; retry shortly.",
        },
      };
    }

    const cached = this.boardCache.get(cacheKey);
    if (!refresh && cached && Date.now() - cached.timestamp < BOARD_CACHE_TTL_MS) {
      return {
        jobs: cached.jobs,
        meta: {
          employer: employerConfig.company,
          provider: employerConfig.atsProvider,
          officialDomain: employerConfig.officialDomain,
          available: true,
          cached: true,
          count: cached.jobs.length,
          fetchedAt: new Date(cached.timestamp).toISOString(),
        },
      };
    }

    if (this.inFlightBoards.has(cacheKey)) {
      return this.inFlightBoards.get(cacheKey);
    }

    const promise = (async () => {
      const adapter = this.providers[employerConfig.atsProvider];
      if (!adapter || typeof adapter.fetchBoardJobs !== "function") {
        return {
          jobs: [],
          meta: {
            employer: employerConfig.company,
            provider: employerConfig.atsProvider,
            available: false,
            error: "Adapter not registered.",
          },
        };
      }

      const start = Date.now();
      const timeoutMs = employerConfig.atsProvider === "lever" ? 11000 : 8500;
      let lastErr = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const rawJobs = await adapter.fetchBoardJobs(employerConfig, { query, location, limit, timeoutMs });
          const verified = rawJobs.map((j) => this.verifier.verifyStatic(j));

          if (this.boardCache.size >= MAX_BOARD_CACHE) {
            const oldest = this.boardCache.keys().next().value;
            this.boardCache.delete(oldest);
          }
          this.boardCache.set(cacheKey, { timestamp: Date.now(), jobs: verified });

          return {
            jobs: verified,
            meta: {
              employer: employerConfig.company,
              provider: employerConfig.atsProvider,
              officialDomain: employerConfig.officialDomain,
              available: true,
              cached: false,
              count: verified.length,
              latencyMs: Date.now() - start,
              fetchedAt: new Date().toISOString(),
            },
          };
        } catch (err) {
          lastErr = err;
          const status = err?.response?.status;
          const msgLower = String(err?.message || "").toLowerCase();
          if (status === 429 || msgLower.includes("429") || msgLower.includes("too many requests")) {
            this.boardCooldowns.set(cacheKey, Date.now() + RATE_LIMIT_COOLDOWN_MS);
            break;
          }
          const isTransientTimeout =
            attempt === 0 &&
            (err?.code === "ECONNABORTED" ||
              err?.code === "ETIMEDOUT" ||
              msgLower.includes("timeout") ||
              (status >= 500 && status < 600));
          if (!isTransientTimeout) {
            break;
          }
          await new Promise((r) => setTimeout(r, 450));
        }
      }

      const rateLimited =
        lastErr?.response?.status === 429 ||
        String(lastErr?.message || "").toLowerCase().includes("429");
      return {
        jobs: [],
        meta: {
          employer: employerConfig.company,
          provider: employerConfig.atsProvider,
          officialDomain: employerConfig.officialDomain,
          available: false,
          cached: false,
          rateLimited,
          latencyMs: Date.now() - start,
          error: lastErr?.message || "Provider request failed.",
        },
      };
    })().finally(() => {
      this.inFlightBoards.delete(cacheKey);
    });

    this.inFlightBoards.set(cacheKey, promise);
    return promise;
  }

  async _persistVerifiedJobs(jobs = []) {
    if (!isDbReady(this.discoveredJobModel) || !Array.isArray(jobs) || jobs.length === 0) {
      return;
    }
    const officialJobsOnly = jobs.filter(
      (job) => job && (job.sourceType === "official_ats" || job.sourceType === "official_career_site")
    );
    if (officialJobsOnly.length === 0) return;
    try {
      const ops = officialJobsOnly.slice(0, 60).map((job) => {
        const jobKey = job.jobKey || `${job.sourceProvider || job.source}:${job.id || job.canonicalUrl}`;
        const setPayload = {
          jobKey,
          requisitionId: job.requisitionId || null,
          requisitionKey: job.requisitionKey || null,
          title: job.title,
          company: job.company,
          normalizedCompany: job.normalizedCompany || normalizeCompanyName(job.company),
          employerDomain: job.employerDomain || null,
          canonicalUrl: job.canonicalUrl || job.url,
          url: job.url || job.canonicalUrl,
          description: String(job.description || "").slice(0, 35000),
          location: job.location || "Location Unspecified",
          workMode: ["remote", "hybrid", "onsite", "unspecified"].includes(job.workMode) ? job.workMode : "unspecified",
          employmentType: ["full_time", "internship", "contract", "part_time", "unspecified"].includes(job.employmentType)
            ? job.employmentType
            : "unspecified",
          experienceLevel: ["fresher", "entry", "mid", "senior", "lead", "unspecified"].includes(job.experienceLevel)
            ? job.experienceLevel
            : "unspecified",
          minExperienceYears: job.minExperienceYears ?? null,
          experienceRequirements: job.experienceRequirements || null,
          educationRequirements: job.educationRequirements || null,
          graduationYearEligibility: Array.isArray(job.graduationYearEligibility) ? job.graduationYearEligibility : [],
          requiredSkills: Array.isArray(job.requiredSkills) ? job.requiredSkills : [],
          preferredSkills: Array.isArray(job.preferredSkills) ? job.preferredSkills : [],
          salary: job.salary || "Not disclosed",
          salaryDisclosed: Boolean(job.salaryDisclosed),
          salaryMin: job.salaryMin ?? null,
          salaryMax: job.salaryMax ?? null,
          salaryCurrency: job.salaryCurrency || null,
          category: job.category || "General",
          publishedAt: job.publishedAt ? new Date(job.publishedAt) : null,
          deadlineAt: job.deadlineAt ? new Date(job.deadlineAt) : null,
          lastVerifiedAt: job.lastVerifiedAt ? new Date(job.lastVerifiedAt) : new Date(),
          sourceProvider: job.sourceProvider || job.source || "unknown",
          sourceType: job.sourceType || "official_ats",
          sourceVerificationStatus: job.sourceVerificationStatus || "Verification Unavailable",
          applicationAvailabilityStatus: job.applicationAvailabilityStatus || "Status Unconfirmed",
          isExpired: Boolean(job.isExpired),
          fieldEvidence: job.fieldEvidence || null,
        };
        return {
          updateOne: {
            filter: { jobKey },
            update: {
              $set: setPayload,
              $setOnInsert: {
                verificationHistory: Array.isArray(job.verificationHistory) ? job.verificationHistory : [],
              },
            },
            upsert: true,
          },
        };
      });

      if (ops.length > 0 && typeof this.discoveredJobModel.bulkWrite === "function") {
        await this.discoveredJobModel.bulkWrite(ops, { ordered: false }).catch(() => {});
      }
    } catch {
      // Persistence failure never breaks live search
    }
  }

  async _loadCandidateContext(userId) {
    const [careerCtx, profileDoc] = await Promise.all([
      this.careerContext && typeof this.careerContext.getContext === "function"
        ? this.careerContext.getContext(userId).catch(() => null)
        : null,
      isDbReady(this.profileModel) && typeof this.profileModel.findOne === "function"
        ? this.profileModel.findOne({ userId }).lean().catch(() => null)
        : null,
    ]);

    const profileSkills = Array.isArray(profileDoc?.skills)
      ? profileDoc.skills.map((s) => String(s).trim()).filter(Boolean)
      : profileDoc?.skills
      ? String(profileDoc.skills)
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    const contextSkills = Array.isArray(careerCtx?.skills) ? careerCtx.skills : [];
    const skills = Array.from(new Set([...contextSkills, ...profileSkills]));

    const rawTargetRoles = [
      ...(Array.isArray(profileDoc?.targetRoles) ? profileDoc.targetRoles : []),
      ...(Array.isArray(careerCtx?.targetRoles) ? careerCtx.targetRoles : []),
      profileDoc?.targetRole,
      careerCtx?.targetRole,
      profileDoc?.careerGoal,
      careerCtx?.careerGoal,
    ].filter(Boolean);
    const targetRoles = Array.from(new Set(rawTargetRoles.map((r) => String(r).trim()).filter(Boolean)));

    const rawPreferredLocations = [
      ...(Array.isArray(profileDoc?.preferredLocations) ? profileDoc.preferredLocations : []),
      ...(Array.isArray(careerCtx?.profile?.preferredLocations) ? careerCtx.profile.preferredLocations : []),
      profileDoc?.location,
      careerCtx?.profile?.location,
    ].filter(Boolean);
    const candidatePreferredLocations = Array.from(
      new Set(rawPreferredLocations.map((l) => String(l).trim()).filter(Boolean))
    );
    const workModePreference =
      String(profileDoc?.workModePreference || careerCtx?.profile?.workModePreference || "").trim().toLowerCase() || null;

    return {
      skills,
      careerGoal: targetRoles[0] || careerCtx?.careerGoal || profileDoc?.careerGoal || careerCtx?.targetRole || profileDoc?.targetRole || null,
      targetRoles,
      careerEvidence: careerCtx?.skillEvidence || null,
      candidateLocation: profileDoc?.location || careerCtx?.profile?.location || "",
      candidatePreferredLocations,
      workModePreference,
      candidateExperience:
        profileDoc?.yearsOfExperience !== undefined && profileDoc?.yearsOfExperience !== null
          ? Number(profileDoc.yearsOfExperience)
          : null,
      candidateEducation: profileDoc?.educationDegree || "",
      candidateGraduationYear:
        profileDoc?.graduationYear !== undefined && profileDoc?.graduationYear !== null
          ? Number(profileDoc.graduationYear)
          : null,
      profilePreferences: profileDoc || {},
    };
  }

  _scoreCandidateFit(job, candidate) {
    const analysis = basicAnalysis(job);
    const enrichedAnalysis = {
      ...analysis,
      title: job.title || analysis.title,
      description: job.description || "",
      educationRequirements: job.educationRequirements || analysis.educationRequirements || null,
      experienceRequirements: job.experienceRequirements || analysis.experienceRequirements || null,
      location: job.location,
      remote: job.workMode === "remote" || analysis.remote,
      requiredSkills:
        Array.isArray(job.requiredSkills) && job.requiredSkills.length > 0
          ? Array.from(new Set([...job.requiredSkills, ...(analysis.requiredSkills || [])]))
          : analysis.requiredSkills,
      minExperienceYears: job.minExperienceYears ?? analysis.minExperienceYears,
      graduationYearEligibility:
        Array.isArray(job.graduationYearEligibility) && job.graduationYearEligibility.length > 0
          ? job.graduationYearEligibility
          : analysis.graduationYearEligibility,
    };

    const match = this.matchService.match({
      skills: candidate.skills,
      careerGoal: candidate.careerGoal,
      targetRoles: candidate.targetRoles || [],
      jobAnalysis: enrichedAnalysis,
      careerEvidence: candidate.careerEvidence,
      candidateLocation: candidate.candidateLocation,
      candidatePreferredLocations: candidate.candidatePreferredLocations || [],
      jobLocation: job.location,
      candidateExperience: candidate.candidateExperience,
      candidateEducation: candidate.candidateEducation,
      candidateGraduationYear: candidate.candidateGraduationYear,
    });

    const eligibility = this.eligibilityService.evaluate({
      jobAnalysis: enrichedAnalysis,
      match,
      candidateLocation: candidate.candidateLocation,
      candidatePreferredLocations: candidate.candidatePreferredLocations || [],
      candidateExperience: candidate.candidateExperience,
      candidateEducation: candidate.candidateEducation,
      candidateGraduationYear: candidate.candidateGraduationYear,
      workModePreference: candidate.workModePreference || null,
    });

    return { analysis: enrichedAnalysis, match, eligibility };
  }

  async _reconcileAggregatorLeads(aggregatorLeads = [], existingOfficialJobs = [], { refresh = false } = {}) {
    if (!Array.isArray(aggregatorLeads) || aggregatorLeads.length === 0) {
      return { reconciledJobs: [], excludedAggregatorCount: 0, reconciledFromAggregatorCount: 0, providerStatus: [] };
    }

    const byEmployer = new Map();
    for (const oj of existingOfficialJobs) {
      const key = oj.normalizedCompany || normalizeCompanyName(oj.company);
      if (!byEmployer.has(key)) byEmployer.set(key, []);
      byEmployer.get(key).push(oj);
    }

    const fetchedBoards = new Set(byEmployer.keys());
    const extraProviderMeta = [];
    const reconciledJobs = [];
    let excludedAggregatorCount = 0;

    for (const lead of aggregatorLeads) {
      if (!lead || typeof lead !== "object") {
        excludedAggregatorCount += 1;
        continue;
      }

      // Check if lead URL itself resolves directly to a registered verified official employer portal
      const leadUrlCheck = canonicalizeJobUrl(lead.canonicalUrl || lead.url || lead.redirectUrl);
      if (leadUrlCheck.valid) {
        const directOwn = verifyAtsOwnership(leadUrlCheck.hostname, leadUrlCheck.pathname, lead);
        if (directOwn.verified && directOwn.registryEntry) {
          reconciledJobs.push({
            ...lead,
            canonicalUrl: leadUrlCheck.canonicalUrl,
            url: leadUrlCheck.canonicalUrl,
            employerDomain: directOwn.registryEntry.officialDomain,
            sourceType: "official_ats",
            sourceVerificationStatus: "Official Source Verified",
            discoveredViaAggregator: lead.source || "adzuna",
          });
          continue;
        }
      }

      const employer = findRegistryEmployerByCompany(lead.company);
      if (!employer) {
        excludedAggregatorCount += 1;
        continue;
      }

      const empNorm = normalizeCompanyName(employer.company);
      if (!fetchedBoards.has(empNorm)) {
        fetchedBoards.add(empNorm);
        const fetched = await this._fetchEmployerBoardCached(employer, {
          query: lead.title || "",
          refresh,
          limit: 35,
        });
        if (fetched?.meta) extraProviderMeta.push(fetched.meta);
        byEmployer.set(empNorm, fetched?.jobs || []);
      }

      const candidates = byEmployer.get(empNorm) || [];
      const leadReq = lead.requisitionId && String(lead.requisitionId).trim().toLowerCase();
      const matched = candidates.find((cand) => {
        if (cand.isExpired || cand.applicationAvailabilityStatus === "Closed" || cand.applicationAvailabilityStatus === "Expired/Withdrawn") {
          return false;
        }
        if (leadReq && cand.requisitionId && String(cand.requisitionId).trim().toLowerCase() === leadReq) {
          return true;
        }
        return titleMatchSimilarity(lead.title, cand.title) >= 0.65;
      });

      if (matched) {
        reconciledJobs.push({
          ...matched,
          discoveredViaAggregator: lead.source || "adzuna",
        });
      } else {
        excludedAggregatorCount += 1;
      }
    }

    return {
      reconciledJobs,
      excludedAggregatorCount,
      reconciledFromAggregatorCount: reconciledJobs.length,
      providerStatus: extraProviderMeta,
    };
  }

  async searchOpportunities({
    userId,
    query = "",
    location = "",
    company = "",
    jobFamily = "",
    skills = [],
    workMode = "all",
    experienceLevel = "all",
    fresherOnly = false,
    graduationYear = null,
    education = "",
    employmentType = "all",
    salaryMin = null,
    datePosted = "all",
    minMatch = null,
    officialOnly = true,
    hasDeadline = false,
    includeAdzuna = true,
    refresh = false,
    sortBy = "fit",
    page = 1,
    limit = 20,
    maxBoards = 8,
  } = {}) {
    const candidate = userId ? await this._loadCandidateContext(userId) : { skills: [], profilePreferences: {} };
    const effectiveQuery = String(
      query || candidate.targetRoles?.[0] || candidate.careerGoal || candidate.profilePreferences?.targetRole || ""
    ).trim();

    const targetEmployers = selectTargetEmployers({
      company,
      query: effectiveQuery,
      location: location || candidate.candidatePreferredLocations?.[0] || candidate.candidateLocation || "",
      maxBoards,
    });

    const providerTaskFns = targetEmployers.map((emp) => () =>
      this._fetchEmployerBoardCached(emp, {
        query: effectiveQuery,
        location: location || candidate.candidateLocation || "",
        refresh,
        limit: 250,
      })
    );

    if (includeAdzuna && this.providers.adzuna) {
      providerTaskFns.push(() =>
        this.providers.adzuna
          .search({
            query: effectiveQuery || "software engineer",
            location,
            resultsPerPage: 20,
            refresh,
          })
          .then((res) => ({ jobs: res.jobs || [], meta: res.providerMeta }))
          .catch((err) => ({
            jobs: [],
            meta: {
              provider: "adzuna",
              available: false,
              error: err?.message || "Adzuna provider unavailable.",
            },
          }))
      );
    }

    const settled = await runWithConcurrency(providerTaskFns, PROVIDER_CONCURRENCY_LIMIT);
    const providerStatus = settled.map((s) => s.meta).filter(Boolean);
    const allRaw = settled.flatMap((s) => s.jobs || []);

    const rawOfficialJobs = allRaw.filter(
      (j) => j && (j.sourceType === "official_ats" || j.sourceType === "official_career_site")
    );
    const rawAggregatorLeads = allRaw.filter(
      (j) => j && j.sourceType !== "official_ats" && j.sourceType !== "official_career_site"
    );

    const recon = await this._reconcileAggregatorLeads(rawAggregatorLeads, rawOfficialJobs, { refresh });
    if (recon.providerStatus.length > 0) {
      providerStatus.push(...recon.providerStatus);
    }

    // Merge exclusively with verified official non-expired persisted DiscoveredJob records
    let dbStoredJobs = [];
    if (isDbReady(this.discoveredJobModel) && typeof this.discoveredJobModel.find === "function") {
      dbStoredJobs = await this.discoveredJobModel
        .find({
          isExpired: { $ne: true },
          sourceType: { $in: ["official_ats", "official_career_site"] },
        })
        .sort({ publishedAt: -1, lastVerifiedAt: -1 })
        .limit(80)
        .lean()
        .catch(() => []);
    }

    const officialVerifiedInput = [...rawOfficialJobs, ...recon.reconciledJobs];
    const deduplicated = this.verifier
      .deduplicateJobs([...officialVerifiedInput, ...dbStoredJobs])
      .filter(
        (j) =>
          (j.sourceType === "official_ats" || j.sourceType === "official_career_site") &&
          j.sourceVerificationStatus !== "Ownership Mismatch" &&
          j.sourceVerificationStatus !== "Verification Unavailable"
      );
    await this._persistVerifiedJobs(officialVerifiedInput);

    // Exclude expired, withdrawn, and closed jobs cleanly from active search
    const activeJobs = deduplicated.filter(
      (j) =>
        !j.isExpired &&
        j.applicationAvailabilityStatus !== "Expired/Withdrawn" &&
        j.applicationAvailabilityStatus !== "Closed"
    );
    const excludedExpiredCount = deduplicated.length - activeJobs.length;

    // Apply keyword query filter preferring title/category/skills match when title hits exist so boilerplate doesn't swamp results
    const queryKeywords = effectiveQuery
      ? effectiveQuery
          .toLowerCase()
          .split(/\s+/)
          .filter((w) => w.length >= 2 && !["and", "for", "with", "the", "jobs", "role", "roles"].includes(w))
      : [];

    const preFiltered = this.filterService.filter({
      jobs: activeJobs,
      location,
      company,
      jobFamily,
      skills: Array.isArray(skills)
        ? skills
        : typeof skills === "string"
        ? skills.split(",").map((s) => s.trim()).filter(Boolean)
        : [],
      workMode,
      experienceLevel,
      fresherOnly: Boolean(fresherOnly),
      graduationYear,
      education,
      employmentType,
      salaryMin,
      datePosted,
      officialOnly: Boolean(officialOnly),
      hasDeadline: Boolean(hasDeadline),
      activeOnly: true,
    });

    const titleMatched = queryKeywords.length > 0
      ? preFiltered.filter((j) => {
          const titleCat = `${j.title || ""} ${j.category || ""} ${(j.requiredSkills || []).join(" ")}`.toLowerCase();
          return queryKeywords.some((kw) => titleCat.includes(kw));
        })
      : [];
    const keywordFiltered = queryKeywords.length > 0
      ? (titleMatched.length > 0
          ? titleMatched
          : preFiltered.filter((j) => {
              const hay = `${j.title || ""} ${j.company || ""} ${j.category || ""} ${(j.requiredSkills || []).join(" ")} ${j.description || ""}`.toLowerCase();
              return queryKeywords.some((kw) => hay.includes(kw));
            }))
      : preFiltered;

    // Evaluate fit, eligibility & ranking explanation per job
    const evaluated = keywordFiltered.map((job) => {
      const { analysis, match, eligibility } = this._scoreCandidateFit(job, candidate);
      return {
        job: {
          ...job,
          matchScore: match.score ?? null,
          skillMatchScore: match.skillMatchScore ?? null,
          eligibilityStatus: eligibility.status,
          eligibilityLabel: eligibility.eligibilityLabel,
          eligible: eligibility.eligible,
          matchedSkills: match.matchedRequired || [],
          missingSkills: match.missingRequired || [],
        },
        analysis,
        match,
        eligibility,
      };
    });

    const minMatchNum = minMatch !== null && minMatch !== undefined && minMatch !== "" ? Number(minMatch) : null;
    const matchThresholded =
      Number.isFinite(minMatchNum) && minMatchNum > 0
        ? evaluated.filter((e) => (e.match?.score ?? 0) >= minMatchNum)
        : evaluated;

    const rankedResult = this.rankingService.rank(matchThresholded);
    const combinedItems = [
      ...rankedResult.rankedJobs,
      ...rankedResult.insufficientDataJobs,
      ...rankedResult.excludedJobs,
    ];

    // Sort according to user's selected sort order
    combinedItems.sort((a, b) => {
      if (sortBy === "newest") {
        const tb = new Date(b.job?.publishedAt || b.job?.created || 0).getTime() || 0;
        const ta = new Date(a.job?.publishedAt || a.job?.created || 0).getTime() || 0;
        return tb - ta;
      }
      if (sortBy === "closing_soon") {
        const db = b.job?.deadlineAt ? new Date(b.job.deadlineAt).getTime() : Number.MAX_SAFE_INTEGER;
        const da = a.job?.deadlineAt ? new Date(a.job.deadlineAt).getTime() : Number.MAX_SAFE_INTEGER;
        return da - db;
      }
      if (sortBy === "eligibility") {
        const eb = b.eligibility?.eligible ? 1 : 0;
        const ea = a.eligibility?.eligible ? 1 : 0;
        if (eb !== ea) return eb - ea;
        return (b.match?.score ?? -1) - (a.match?.score ?? -1);
      }
      if (sortBy === "relevance") {
        const qCountB = queryKeywords.filter((kw) => String(b.job?.title || "").toLowerCase().includes(kw)).length;
        const qCountA = queryKeywords.filter((kw) => String(a.job?.title || "").toLowerCase().includes(kw)).length;
        if (qCountB !== qCountA) return qCountB - qCountA;
        return (b.match?.score ?? -1) - (a.match?.score ?? -1);
      }
      // Default: fit (prioritize eligible core tech / 2026 graduate / fresher alignment without hiding other open roles)
      const eb = b.eligibility?.eligible ? 1 : 0;
      const ea = a.eligibility?.eligible ? 1 : 0;
      if (eb !== ea) return eb - ea;
      const bTechCore = /\b(software engineer|software developer|graduate engineer trainee|associate software|junior developer|full[- ]?stack|frontend|front[- ]?end|backend|back[- ]?end|qa engineer|automation test|quality assurance|sdet|python developer|java developer|ai\/ml|ml engineer|machine learning engineer|associate tse|technical support engineer)\b/i.test(
        String(b.job?.title || "")
      );
      const aTechCore = /\b(software engineer|software developer|graduate engineer trainee|associate software|junior developer|full[- ]?stack|frontend|front[- ]?end|backend|back[- ]?end|qa engineer|automation test|quality assurance|sdet|python developer|java developer|ai\/ml|ml engineer|machine learning engineer|associate tse|technical support engineer)\b/i.test(
        String(a.job?.title || "")
      );
      if (bTechCore !== aTechCore && Math.abs((b.match?.score ?? 0) - (a.match?.score ?? 0)) <= 20) {
        return bTechCore ? 1 : -1;
      }
      const wantsGrad2026 =
        candidate?.candidateGraduationYear === 2026 ||
        String(candidate?.profilePreferences?.experienceLevel || "").toLowerCase() === "fresher";
      if (wantsGrad2026) {
        const bIs2026OrFresher =
          (Array.isArray(b.job?.graduationYearEligibility) && b.job.graduationYearEligibility.includes(2026)) ||
          isGenuineFresherJob(b.job);
        const aIs2026OrFresher =
          (Array.isArray(a.job?.graduationYearEligibility) && a.job.graduationYearEligibility.includes(2026)) ||
          isGenuineFresherJob(a.job);
        if (bIs2026OrFresher !== aIs2026OrFresher && b.eligibility?.eligible === a.eligibility?.eligible) {
          return bIs2026OrFresher ? 1 : -1;
        }
      }
      const rankB = b.rank ?? 99999;
      const rankA = a.rank ?? 99999;
      return rankA - rankB;
    });

    const parsedPage = Math.max(1, Number(page) || 1);
    const parsedLimit = Math.max(1, Math.min(Number(limit) || 20, 50));
    const total = combinedItems.length;
    const totalPages = Math.max(1, Math.ceil(total / parsedLimit));
    const startIdx = (parsedPage - 1) * parsedLimit;
    const paged = combinedItems.slice(startIdx, startIdx + parsedLimit).map((item) => ({
      ...item.job,
      match: item.match,
      eligibility: item.eligibility,
      explanation: item.explanation,
      analysis: item.analysis,
    }));

    const indiaRelevantCount = activeJobs.filter((j) =>
      isIndiaLocation(`${j.location || ""} ${j.title || ""}`)
    ).length;
    const fresherGraduateCount = activeJobs.filter((j) => isGenuineFresherJob(j)).length;
    const unconfirmedAvailabilityCount = activeJobs.filter(
      (j) => j.applicationAvailabilityStatus !== "Accepting Applications"
    ).length;
    const officialMetaList = providerStatus.filter((p) => p.provider && p.provider !== "adzuna");
    const ownershipVerifiedBoards = officialMetaList.filter((p) => p.available).length;
    const providerFailures = officialMetaList
      .filter((p) => !p.available)
      .map((p) => ({
        employer: p.employer || "Employer",
        provider: p.provider,
        error: p.error || "Provider unavailable",
      }));
    const refreshTimes = providerStatus.map((p) => p.fetchedAt).filter(Boolean).sort();
    const lastSuccessfulRefresh = refreshTimes.length > 0 ? refreshTimes[refreshTimes.length - 1] : null;

    return {
      jobs: paged,
      pagination: {
        page: parsedPage,
        limit: parsedLimit,
        total,
        totalPages,
      },
      summary: {
        totalDiscovered: activeJobs.length,
        matchedFilterCount: total,
        officialSourceCount: activeJobs.filter((j) => j.sourceType === "official_ats" || j.sourceType === "official_career_site").length,
        authorizedFeedCount: 0,
        excludedAggregatorCount: recon.excludedAggregatorCount,
        reconciledFromAggregatorCount: recon.reconciledFromAggregatorCount,
        excludedExpiredCount,
        eligibleCount: rankedResult.rankedJobs.length,
        excludedCount: rankedResult.excludedJobs.length,
        indiaRelevantCount,
        fresherGraduateCount,
        unconfirmedAvailabilityCount,
      },
      coverage: {
        registeredEmployers: OFFICIAL_EMPLOYER_REGISTRY.length,
        indiaRegisteredEmployers: OFFICIAL_EMPLOYER_REGISTRY.filter((e) => e.indiaHiring).length,
        ownershipVerifiedBoards,
        boardsQueried: officialMetaList.length,
        liveRolesRetrieved: rawOfficialJobs.length,
        activeVerifiedRoles: activeJobs.length,
        indiaRelevantRoles: indiaRelevantCount,
        fresherGraduateRoles: fresherGraduateCount,
        eligibleForCandidate: rankedResult.rankedJobs.length,
        expiredOrClosedExcluded: excludedExpiredCount,
        unconfirmedAvailabilityRoles: unconfirmedAvailabilityCount,
        excludedAggregatorCount: recon.excludedAggregatorCount,
        providerFailures,
        incompleteSearch: providerFailures.length > 0,
        lastSuccessfulRefresh,
      },
      providerStatus,
      candidateSnapshot: {
        hasSkills: candidate.skills.length > 0,
        skillsCount: candidate.skills.length,
        targetRole: candidate.careerGoal || null,
        targetRoles: candidate.targetRoles || [],
        location: candidate.candidateLocation || null,
        preferredLocations: candidate.candidatePreferredLocations || [],
        workModePreference: candidate.workModePreference || null,
        educationDegree: candidate.candidateEducation || null,
        yearsOfExperience: candidate.candidateExperience,
        graduationYear: candidate.candidateGraduationYear,
      },
    };
  }

  async verifyJobByIdOrUrl({ jobId = "", url = "" } = {}) {
    let targetJob = null;
    if (jobId && isDbReady(this.discoveredJobModel) && typeof this.discoveredJobModel.findOne === "function") {
      targetJob = await this.discoveredJobModel
        .findOne({ $or: [{ jobKey: String(jobId) }, { canonicalUrl: String(jobId) }, { requisitionId: String(jobId) }] })
        .lean()
        .catch(() => null);
    }

    if (!targetJob) {
      for (const cached of this.boardCache.values()) {
        const hit = (cached.jobs || []).find(
          (j) => j.id === jobId || j.jobKey === jobId || (url && (j.canonicalUrl === url || j.url === url))
        );
        if (hit) {
          targetJob = hit;
          break;
        }
      }
    }

    if (!targetJob && url) {
      targetJob = {
        id: `verify:${Date.now()}`,
        title: "External Opportunity Verification",
        company: "Target Employer",
        url,
        canonicalUrl: url,
        sourceType: "authorized_api_feed",
      };
    }

    if (!targetJob) {
      throw new Error("Job listing not found for verification.");
    }

    const updated = await this.verifier.verifyLive(targetJob);
    if (targetJob.jobKey && isDbReady(this.discoveredJobModel) && typeof this.discoveredJobModel.findOneAndUpdate === "function") {
      await this.discoveredJobModel
        .findOneAndUpdate(
          { jobKey: targetJob.jobKey },
          {
            $set: {
              isExpired: Boolean(updated.isExpired),
              sourceVerificationStatus: updated.sourceVerificationStatus,
              applicationAvailabilityStatus: updated.applicationAvailabilityStatus,
              lastVerifiedAt: updated.lastVerifiedAt ? new Date(updated.lastVerifiedAt) : new Date(),
              verificationHistory: updated.verificationHistory || [],
            },
          }
        )
        .catch(() => {});
    }

    return updated;
  }

  async getOpportunityDetail({ userId, jobId } = {}) {
    const cleanId = String(jobId || "").trim();
    if (!cleanId) throw new Error("jobId is required.");

    let job = null;
    if (isDbReady(this.discoveredJobModel) && typeof this.discoveredJobModel.findOne === "function") {
      job = await this.discoveredJobModel
        .findOne({ $or: [{ jobKey: cleanId }, { requisitionId: cleanId }, { canonicalUrl: cleanId }] })
        .lean()
        .catch(() => null);
    }
    if (!job) {
      for (const cached of this.boardCache.values()) {
        const found = (cached.jobs || []).find((j) => j.id === cleanId || j.jobKey === cleanId);
        if (found) {
          job = found;
          break;
        }
      }
    }
    if (!job) throw new Error("Discovered job not found.");

    const candidate = userId ? await this._loadCandidateContext(userId) : { skills: [], profilePreferences: {} };
    const scored = this._scoreCandidateFit(job, candidate);
    return {
      ...job,
      ...scored,
    };
  }

  async getIntelligence({ userId } = {}) {
    const candidate = userId ? await this._loadCandidateContext(userId) : null;
    const defaultQuery =
      candidate?.profilePreferences?.targetRoles?.[0] ||
      candidate?.careerGoal ||
      "software engineer";

    const search = await this.searchOpportunities({
      userId,
      query: defaultQuery,
      limit: 50,
      maxBoards: 10,
      includeAdzuna: true,
      sortBy: "fit",
    });

    const jobs = search.jobs || [];
    const scoredJobs = jobs.filter((j) => Number.isFinite(j.matchScore ?? j.match?.score));
    const averageMatchScore =
      scoredJobs.length > 0
        ? Math.round(
            scoredJobs.reduce((sum, j) => sum + (j.matchScore ?? j.match?.score ?? 0), 0) /
              scoredJobs.length
          )
        : null;
    const missingSkillFreq = new Map();
    const companyFreq = new Map();

    for (const j of jobs) {
      companyFreq.set(j.company, (companyFreq.get(j.company) || 0) + 1);
      for (const ms of j.missingSkills || []) {
        missingSkillFreq.set(ms, (missingSkillFreq.get(ms) || 0) + 1);
      }
    }

    const topMissingSkills = Array.from(missingSkillFreq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([skill, demandCount]) => ({ skill, demandCount }));

    const activeEmployers = Array.from(companyFreq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([company, openRolesCount]) => ({ company, openRolesCount }));

    return {
      summary: {
        ...search.summary,
        averageMatchScore,
      },
      coverage: search.coverage || null,
      providerStatus: search.providerStatus,
      candidateSnapshot: search.candidateSnapshot,
      topMissingSkills,
      activeEmployers,
      topRecommendations: jobs.slice(0, 5),
      recentAgentRuns: this.agentRunHistory.get(String(userId)) || [],
      registeredEmployersCount: OFFICIAL_EMPLOYER_REGISTRY.length,
    };
  }

  async runAutomatedAgentSweep({ userId, query = "", location = "", notify = true } = {}) {
    if (!userId) throw new Error("userId is required.");

    const startedAt = new Date().toISOString();
    const search = await this.searchOpportunities({
      userId,
      query,
      location,
      refresh: true,
      limit: 15,
      maxBoards: 5,
      sortBy: "fit",
    });

    const topEligible = (search.jobs || [])
      .filter((j) => j.eligible && (j.match?.score ?? 0) >= 60)
      .slice(0, 5);

    let notificationCreated = false;
    if (notify && topEligible.length > 0 && this.notifications && typeof this.notifications.createNotification === "function") {
      try {
        await this.notifications.createNotification({
          userId,
          type: "job_match",
          category: "jobs",
          title: `${topEligible.length} Verified Career Opportunities Found`,
          message: topEligible
            .slice(0, 2)
            .map((j) => `${j.title} at ${j.company} (${j.match?.score}% fit)`)
            .join(" · "),
          actionUrl: "/opportunities?view=matches",
          metadata: {
            source: "automated_job_agent",
            topJobKeys: topEligible.map((j) => j.jobKey || j.id),
          },
        });
        notificationCreated = true;
      } catch {
        // Non-blocking notification failure
      }
    }

    const runRecord = {
      runId: `jobrun-${Date.now()}`,
      startedAt,
      completedAt: new Date().toISOString(),
      discoveredCount: search.summary?.totalDiscovered || 0,
      eligibleMatchesCount: topEligible.length,
      officialSourceCount: search.summary?.officialSourceCount || 0,
      notificationCreated,
      autoApplied: false,
      humanApprovalEnforced: true,
      topMatches: topEligible.map((j) => ({
        jobKey: j.jobKey || j.id,
        title: j.title,
        company: j.company,
        score: j.match?.score ?? null,
        sourceVerificationStatus: j.sourceVerificationStatus,
      })),
    };

    const existingRuns = this.agentRunHistory.get(String(userId)) || [];
    this.agentRunHistory.set(String(userId), [runRecord, ...existingRuns].slice(0, 10));

    return {
      run: runRecord,
      recommendations: topEligible,
      providerStatus: search.providerStatus,
    };
  }
}

module.exports = {
  JobDiscoveryHubService,
  jobDiscoveryHubService: new JobDiscoveryHubService(),
  selectTargetEmployers,
};
