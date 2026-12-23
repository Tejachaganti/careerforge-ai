"use strict";

const DEFAULT_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:3000",
  "https://careerforge-ai-one.vercel.app",
];

const VERCEL_PREVIEW_PATTERN = /^https:\/\/careerforge-ai.*\.vercel\.app$/;

function getAllowedOrigins() {
  const configured = (process.env.CLIENT_URL || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  return Array.from(new Set([...DEFAULT_ORIGINS, ...configured]));
}

function isOriginAllowed(origin) {
  // Allow requests without Origin header (e.g. server-to-server, curl, Postman, native apps)
  if (!origin) return true;

  const allowedOrigins = getAllowedOrigins();
  if (allowedOrigins.includes(origin)) return true;

  // Safe pattern match for Vercel preview environments
  if (VERCEL_PREVIEW_PATTERN.test(origin)) return true;

  return false;
}

const corsOptions = {
  credentials: true,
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
  DEFAULT_ORIGINS,
  VERCEL_PREVIEW_PATTERN,
};

