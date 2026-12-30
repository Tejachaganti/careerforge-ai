"use strict";

const DEFAULT_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:3000",
  "https://careerforge-ai-one.vercel.app",
];

const VERCEL_TEAM_SLUG = "teja-s-projects10";

// Existing branch/named preview pattern scoped to careerforge-ai-* subdomains on Vercel
const VERCEL_PREVIEW_PATTERN = /^https:\/\/careerforge-ai-[a-z0-9-]+\.vercel\.app$/;

// Narrowly scoped Vercel Preview allowlist for this project + team:
// 1) Branch previews: e.g. https://careerforge-ai-git-staging-teja-s-projects10.vercel.app
// 2) Shortened hash deployment previews: e.g. https://careerforge-m6e7e3rhq-teja-s-projects10.vercel.app
const STAGING_BRANCH_PREVIEW_PATTERN = new RegExp(
  `^https:\\/\\/careerforge-ai-git-[a-z0-9-]+-${VERCEL_TEAM_SLUG}\\.vercel\\.app$`
);
const STAGING_DEPLOYMENT_PREVIEW_PATTERN = new RegExp(
  `^https:\\/\\/careerforge-[a-z0-9]{6,16}-${VERCEL_TEAM_SLUG}\\.vercel\\.app$`
);

function normalizeOrigin(origin) {
  return String(origin || "").trim().replace(/\/+$/, "");
}

function getAllowedOrigins() {
  const configured = (process.env.CLIENT_URL || "")
    .split(",")
    .map((origin) => normalizeOrigin(origin))
    .filter(Boolean);

  const stagingExplicit = (process.env.CORS_STAGING_ORIGINS || "")
    .split(",")
    .map((origin) => normalizeOrigin(origin))
    .filter(Boolean);

  return Array.from(new Set([...DEFAULT_ORIGINS, ...configured, ...stagingExplicit]));
}

function isStagingPreviewContext() {
  if (process.env.ALLOW_VERCEL_PREVIEW_ORIGINS === "false") {
    return false;
  }
  if (process.env.ALLOW_VERCEL_PREVIEW_ORIGINS === "true") {
    return true;
  }

  const branch = String(process.env.RENDER_GIT_BRANCH || "").trim().toLowerCase();
  if (branch === "main") {
    return false;
  }
  if (branch === "staging") {
    return true;
  }

  const renderTarget = `${process.env.RENDER_SERVICE_NAME || ""} ${
    process.env.RENDER_EXTERNAL_HOSTNAME || ""
  }`.toLowerCase();
  if (/\bcareerforge-ai-staging\b/.test(renderTarget) || /\bstaging\b/.test(renderTarget)) {
    return true;
  }

  if (process.env.NODE_ENV === "production") {
    return false;
  }

  return true;
}

function isOriginAllowed(origin) {
  // Allow requests without Origin header (e.g. server-to-server, curl, Postman, native apps)
  if (!origin) return true;

  const cleanOrigin = normalizeOrigin(origin);
  if (!cleanOrigin) return true;

  const allowedOrigins = getAllowedOrigins();
  if (allowedOrigins.includes(cleanOrigin)) return true;

  if (!isStagingPreviewContext()) {
    return false;
  }

  return (
    STAGING_BRANCH_PREVIEW_PATTERN.test(cleanOrigin) ||
    STAGING_DEPLOYMENT_PREVIEW_PATTERN.test(cleanOrigin) ||
    VERCEL_PREVIEW_PATTERN.test(cleanOrigin)
  );
}

const corsOptions = {
  credentials: true,
  methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Accept", "Origin"],
  optionsSuccessStatus: 204,
  origin(origin, callback) {
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }
    return callback(new Error("Not allowed by CORS"));
  },
};

module.exports = {
  corsOptions,
  getAllowedOrigins,
  isOriginAllowed,
  isStagingPreviewContext,
  DEFAULT_ORIGINS,
  VERCEL_PREVIEW_PATTERN,
  STAGING_BRANCH_PREVIEW_PATTERN,
  STAGING_DEPLOYMENT_PREVIEW_PATTERN,
};

