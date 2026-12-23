"use strict";

const DOCUMENT_TYPES = Object.freeze(["resume", "job_description", "career_roadmap", "skill_gap_analysis", "interview_notes", "cover_letter", "portfolio", "profile"]);
const DEFAULT_TOP_K = 5;
const MAX_TOP_K = 25;
const MAX_TAGS = 30;

module.exports = { DOCUMENT_TYPES, DEFAULT_TOP_K, MAX_TOP_K, MAX_TAGS };
