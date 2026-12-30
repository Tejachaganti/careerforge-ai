"use strict";

const axios = require("axios");
const { extractStructuredJobFields } = require("./jobHtmlParser");
const { normalizeCompanyName } = require("./officialEmployerRegistry");

class LeverProvider {
  constructor({ httpClient = axios } = {}) {
    this.id = "lever";
    this.httpClient = httpClient;
  }

  async fetchBoardJobs(employerConfig, { limit = 250, timeoutMs = 8000 } = {}) {
    const token = String(employerConfig?.boardToken || "").trim();
    if (!token) throw new Error("Lever boardToken is required.");

    const url = `https://api.lever.co/v0/postings/${encodeURIComponent(token)}?mode=json`;
    const fetchedAt = new Date().toISOString();
    const res = await this.httpClient.get(url, { timeout: timeoutMs });
    if (!Array.isArray(res?.data)) {
      throw new Error(`Malformed Lever response for board "${token}".`);
    }
    const rawList = res.data.filter(
      (raw) =>
        raw &&
        typeof raw === "object" &&
        raw.id != null &&
        String(raw.text || "").trim() &&
        String(raw.hostedUrl || raw.applyUrl || "").trim()
    );

    return rawList.slice(0, Math.max(1, Math.min(Number(limit) || 250, 500))).map((raw) => {
      const title = String(raw.text || "").trim() || "Untitled Opportunity";
      const location = String(raw.categories?.location || raw.country || "").trim() || "Location Unspecified";
      const descParts = [
        raw.descriptionPlain || raw.description || "",
        ...(Array.isArray(raw.lists) ? raw.lists.map((l) => `${l.text || ""}\n${l.content || ""}`) : []),
        raw.additionalPlain || raw.additional || "",
      ].filter(Boolean);

      const extracted = extractStructuredJobFields({
        title,
        description: descParts.join("\n\n"),
        location,
      });

      const comp = raw.salaryRange;
      const hasSalary = Boolean(comp && (Number(comp.min) > 0 || Number(comp.max) > 0));
      const salCurrency = comp?.currency || null;
      const salMin = hasSalary && Number(comp.min) > 0 ? Number(comp.min) : null;
      const salMax = hasSalary && Number(comp.max) > 0 ? Number(comp.max) : null;
      const salaryText = hasSalary
        ? `${salCurrency || ""} ${salMin || ""}–${salMax || ""}`.trim()
        : "Not disclosed";

      const commitment = String(raw.categories?.commitment || "").toLowerCase();
      let employmentType = extracted.employmentType;
      if (commitment.includes("intern")) employmentType = "internship";
      else if (commitment.includes("contract")) employmentType = "contract";
      else if (commitment.includes("part")) employmentType = "part_time";
      else if (commitment.includes("full")) employmentType = "full_time";

      const rawWorkMode = String(raw.workplaceType || "").toLowerCase();
      const workMode = ["remote", "hybrid", "onsite"].includes(rawWorkMode)
        ? rawWorkMode
        : extracted.workMode;

      const publishedAt = raw.createdAt ? new Date(raw.createdAt).toISOString() : null;

      return {
        id: `lever:${token}:${raw.id}`,
        jobKey: `lever:${token}:${raw.id}`,
        requisitionId: String(raw.id),
        requisitionKey: `${normalizeCompanyName(employerConfig.company)}:${raw.id}`,
        title,
        company: employerConfig.company,
        normalizedCompany: normalizeCompanyName(employerConfig.company),
        employerDomain: employerConfig.officialDomain,
        boardToken: token,
        location,
        description: extracted.plainDescription,
        url: String(raw.hostedUrl || raw.applyUrl || "").trim(),
        redirectUrl: String(raw.hostedUrl || raw.applyUrl || "").trim(),
        category: String(raw.categories?.team || raw.categories?.department || "Engineering").trim(),
        workMode,
        employmentType,
        experienceLevel: extracted.experienceLevel,
        minExperienceYears: extracted.minExperienceYears,
        experienceRequirements: extracted.experienceRequirements,
        educationRequirements: extracted.educationRequirements,
        graduationYearEligibility: extracted.graduationYearEligibility,
        requiredSkills: extracted.requiredSkills,
        preferredSkills: extracted.preferredSkills,
        salary: salaryText,
        salaryDisclosed: hasSalary,
        salaryMin: salMin,
        salaryMax: salMax,
        salaryCurrency: salCurrency,
        created: publishedAt,
        publishedAt,
        deadlineAt: extracted.deadlineAt,
        lastVerifiedAt: fetchedAt,
        source: "lever",
        sourceProvider: "lever",
        sourceType: "official_ats",
        sourceVerificationStatus: "Official Source Verified",
        applicationAvailabilityStatus: "Accepting Applications",
        fieldEvidence: {
          api: "lever_postings_v0",
          boardToken: token,
          employerDomain: employerConfig.officialDomain,
          fetchedAt,
        },
      };
    });
  }
}

module.exports = { LeverProvider };
