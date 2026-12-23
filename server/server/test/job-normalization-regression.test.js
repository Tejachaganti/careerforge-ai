"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { normalizeJob } = require("../services/jobs/jobNormalization.service");

describe("JobNormalization — Safe company & location normalization", () => {
  describe("Company normalization", () => {
    it("accepts valid display_name and plain strings", () => {
      assert.equal(normalizeJob({ title: "Dev", company: { display_name: "  Acme Corp  " } }).company, "Acme Corp");
      assert.equal(normalizeJob({ title: "Dev", company: "  Beta Labs  " }).company, "Beta Labs");
    });

    it("falls back to 'Company Not Disclosed' for missing, null, empty, object-without-display_name, or unexpected primitives", () => {
      const cases = [
        undefined,
        null,
        "",
        "   ",
        {},
        { __CLASS__: "Adzuna::API::Response::Company" },
        { display_name: "" },
        { display_name: "   " },
        { display_name: 123 },
        { name: "Nested" },
        123,
        true,
        false,
        ["ArrayCorp"],
      ];

      for (const companyInput of cases) {
        const normalized = normalizeJob({ title: "Dev", company: companyInput });
        assert.equal(normalized.company, "Company Not Disclosed");
        assert.equal(normalized.company.includes("[object Object]"), false);
      }
    });
  });

  describe("Location normalization", () => {
    it("accepts valid display_name and plain strings", () => {
      assert.equal(normalizeJob({ title: "Dev", location: { display_name: "  Pune, Maharashtra  " } }).location, "Pune, Maharashtra");
      assert.equal(normalizeJob({ title: "Dev", location: "  Remote  " }).location, "Remote");
    });

    it("falls back to 'Location Unspecified' for missing, null, empty, object-without-display_name, or unexpected primitives", () => {
      const cases = [
        undefined,
        null,
        "",
        "   ",
        {},
        { area: ["India", "Telangana"] },
        { display_name: "" },
        { display_name: "   " },
        { display_name: null },
        404,
        true,
        ["Hyderabad"],
      ];

      for (const locationInput of cases) {
        const normalized = normalizeJob({ title: "Dev", location: locationInput });
        assert.equal(normalized.location, "Location Unspecified");
        assert.equal(normalized.location.includes("[object Object]"), false);
      }
    });
  });

  it("handles realistic Adzuna payload where company is {} and location has display_name", () => {
    const rawAdzuna = {
      id: "4686702979",
      title: "Python Developer",
      company: {},
      location: { display_name: "Warangal, Telangana", area: ["India", "Telangana", "Warangal"] },
      description: "Looking for a Python developer.",
      redirect_url: "https://www.adzuna.in/land/ad/4686702979",
      category: { label: "IT Jobs" },
      created: "2026-12-20T00:00:00Z",
    };

    const normalized = normalizeJob(rawAdzuna);
    assert.equal(normalized.title, "Python Developer");
    assert.equal(normalized.company, "Company Not Disclosed");
    assert.equal(normalized.location, "Warangal, Telangana");
    assert.equal(normalized.url, "https://www.adzuna.in/land/ad/4686702979");
    assert.equal(normalized.source, "adzuna");
    assert.equal(JSON.stringify(normalized).includes("[object Object]"), false);
  });
});
