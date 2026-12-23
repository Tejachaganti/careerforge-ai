'use strict'

const fs = require('node:fs')
const path = require('node:path')
const dotenv = require('dotenv')
const { assertPhase5MongoUri, containsPlaceholder } = require('./phase5DatabaseSafety')

const PHASE5_ENV_PATH = path.resolve(__dirname, '..', '.env.phase5')

// Clear inherited app/secret variables so existing shell or .env state cannot bleed into Phase 5 runs
const ISOLATED_ENV_KEYS = Object.freeze([
  'MONGO_URI',
  'MONGODB_URI',
  'PORT',
  'NODE_ENV',
  'CLIENT_URL',
  'APP_URL',
  'JWT_SECRET',
  'JWT_EXPIRES_IN',
  'GOOGLE_CLIENT_ID',
  'REDIS_URL',
  'REDIS_HOST',
  'REDIS_PORT',
  'REDIS_PASSWORD',
  'BULLMQ_PREFIX',
  'OPENROUTER_API_KEY',
  'OPENROUTER_BASE_URL',
  'OPENROUTER_MODEL',
  'OPENROUTER_SITE_URL',
  'OPENROUTER_APP_NAME',
  'AI_FALLBACK_MODEL',
  'AI_VECTOR_STORE_PROVIDER',
  'AI_EMBEDDINGS_PROVIDER',
  'AI_EMBEDDINGS_API_KEY',
  'AI_EMBEDDINGS_BASE_URL',
  'AI_EMBEDDINGS_MODEL',
  'ATLAS_VECTOR_INDEX_NAME',
  'OPENAI_API_KEY',
  'GROQ_API_KEY',
  'TAVILY_API_KEY',
  'SERPAPI_API_KEY',
  'ADZUNA_APP_ID',
  'ADZUNA_APP_KEY',
  'ADZUNA_COUNTRY',
  'RESEND_API_KEY',
  'EMAIL_FROM',
  'EMAIL_USER',
  'EMAIL_PASS',
  'VAPID_PUBLIC_KEY',
  'VAPID_PRIVATE_KEY',
  'VAPID_SUBJECT',
  'CODE_EXECUTION_PROVIDER',
  'JUDGE0_API_KEY',
  'JUDGE0_RAPID_API_KEY',
  'JUDGE0_RAPIDAPI_KEY',
  'RAPIDAPI_KEY',
  'JUDGE0_BASE_URL',
  'JUDGE0_API_URL',
  'JUDGE0_HOST',
  'GITHUB_TOKEN',
  'GREENHOUSE_API_TOKEN',
  'LEVER_API_KEY',
  'SPEECH_SERVICE_PROVIDER',
  'WHISPER_API_KEY',
  'OPENAI_WHISPER_MODEL',
  'GROQ_WHISPER_MODEL',
  'OPENROUTER_WHISPER_MODEL',
  'LEARNING_AI_MODE',
  'LEARNING_SUMMARY_MODEL',
  'INTERVIEW_AI_MODE',
  'PRACTICE_AI_MODE',
  'DISABLE_RATE_LIMIT',
  'WORKFLOW_CONCURRENCY',
  'PHASE5_DNS_SERVERS',
  'DOTENV_KEY',
])

const SECRET_PLACEHOLDER_PATTERN =
  /^(?:changeme|change_me|replace_me|your[_-].+|placeholder|secret|dev[_-]?secret|test[_-]?secret|<[^>]+>)$/i

function assertPhase5Secrets(values) {
  const jwtSecret = typeof values.JWT_SECRET === 'string' ? values.JWT_SECRET.trim() : ''
  if (!jwtSecret || containsPlaceholder(jwtSecret) || SECRET_PLACEHOLDER_PATTERN.test(jwtSecret)) {
    throw new Error('Phase 5 JWT_SECRET is missing or contains a placeholder value.')
  }

  for (const [key, val] of Object.entries(values)) {
    if (typeof val === 'string' && val.trim() && containsPlaceholder(val)) {
      throw new Error(`Phase 5 configuration '${key}' contains unresolved placeholder values.`)
    }
  }
}

function loadPhase5Environment({ envPath = PHASE5_ENV_PATH, targetEnv = process.env } = {}) {
  let contents
  try {
    contents = fs.readFileSync(envPath, 'utf8')
  } catch (_) {
    throw new Error('Phase 5 environment file is missing or unreadable.')
  }

  const phase5Values = dotenv.parse(contents)
  assertPhase5MongoUri(phase5Values.MONGO_URI)
  assertPhase5Secrets(phase5Values)

  for (const key of ISOLATED_ENV_KEYS) {
    delete targetEnv[key]
  }

  Object.assign(targetEnv, phase5Values)
  targetEnv.NODE_ENV = phase5Values.NODE_ENV || 'test'
  targetEnv.DOTENV_CONFIG_PATH = envPath
  targetEnv.CAREERFORGE_PHASE5 = 'true'
  return phase5Values
}

function applyOptionalPhase5DnsOverride({ env = process.env, dnsModule = require('node:dns') } = {}) {
  const raw = typeof env.PHASE5_DNS_SERVERS === 'string' ? env.PHASE5_DNS_SERVERS.trim() : ''
  if (!raw) {
    return { applied: false, servers: null }
  }

  const net = require('node:net')
  const servers = raw
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)

  if (servers.length === 0 || servers.some((entry) => net.isIP(entry) === 0)) {
    throw new Error('PHASE5_DNS_SERVERS must be a comma-separated list of valid IPv4/IPv6 addresses.')
  }

  dnsModule.setServers(servers)
  return { applied: true, servers }
}

module.exports = {
  PHASE5_ENV_PATH,
  ISOLATED_ENV_KEYS,
  loadPhase5Environment,
  applyOptionalPhase5DnsOverride,
}
