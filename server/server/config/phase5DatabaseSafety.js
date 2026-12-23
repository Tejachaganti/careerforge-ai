'use strict'

const PHASE5_DATABASE = 'careerforge_test'
const FORBIDDEN_DATABASES = new Set(['careerforge', 'careerforge-db', 'test'])
const PLACEHOLDER_PATTERN = /<[^>\s]+>|%3C[^%]+%3E|\bYOUR_[A-Z0-9_]+\b|\bREPLACE_ME\b|\bCHANGE_?ME\b|\bPLACEHOLDER\b/i

function containsPlaceholder(value) {
  return typeof value === 'string' && PLACEHOLDER_PATTERN.test(value)
}

function getMongoDatabaseName(mongoUri) {
  if (typeof mongoUri !== 'string' || !mongoUri.trim()) {
    throw new Error('Phase 5 MongoDB URI is missing or invalid.')
  }

  const source = mongoUri.trim()
  if (/[\s\\#]/.test(source) || /[\u0000-\u001F\u007F]/.test(source)) {
    throw new Error('Phase 5 MongoDB URI is invalid or has no explicit database.')
  }

  if (containsPlaceholder(source)) {
    throw new Error('Phase 5 MongoDB URI contains unresolved placeholder values.')
  }

  const protoMatch = source.match(/^(mongodb(?:\+srv)?):\/\/(.+)$/i)
  if (!protoMatch) {
    throw new Error('Phase 5 MongoDB URI is invalid or has no explicit database.')
  }

  try {
    const rest = protoMatch[2]
    const slashIdx = rest.indexOf('/')
    if (slashIdx <= 0) {
      throw new Error('MongoDB database path is missing or invalid.')
    }

    const authority = rest.slice(0, slashIdx)
    const pathAndQuery = rest.slice(slashIdx)

    // Extract userinfo (if present) and host list safely, supporting replica-set comma hosts
    const atIdx = authority.lastIndexOf('@')
    const hostSegment = atIdx >= 0 ? authority.slice(atIdx + 1) : authority
    if (!hostSegment || hostSegment.startsWith(',') || hostSegment.endsWith(',')) {
      throw new Error('MongoDB host authority is missing or invalid.')
    }
    const hosts = hostSegment.split(',')
    if (hosts.some((h) => !h || /\s/.test(h))) {
      throw new Error('MongoDB host authority contains empty or invalid host.')
    }

    // Parse first host + path/query with URL to validate query/pathname syntax cleanly
    const singleHostAuthority = atIdx >= 0 ? `${authority.slice(0, atIdx)}@${hosts[0]}` : hosts[0]
    const parsed = new URL(`https://${singleHostAuthority}${pathAndQuery}`)
    if (!parsed.hostname) {
      throw new Error('MongoDB hostname is missing.')
    }

    const rawPath = parsed.pathname.replace(/^\/+/, '')
    if (!rawPath) {
      throw new Error('MongoDB database path is missing or invalid.')
    }

    const databasePath = decodeURIComponent(rawPath)
    if (!databasePath || databasePath.includes('/') || /[\s\\]/.test(databasePath)) {
      throw new Error('MongoDB database path is missing or invalid.')
    }
    return databasePath
  } catch (err) {
    if (err && /placeholder/i.test(err.message)) {
      throw err
    }
    throw new Error('Phase 5 MongoDB URI is invalid or has no explicit database.')
  }
}

function assertPhase5MongoUri(mongoUri) {
  const databaseName = getMongoDatabaseName(mongoUri)
  if (FORBIDDEN_DATABASES.has(databaseName) || databaseName !== PHASE5_DATABASE) {
    throw new Error('Phase 5 backend requires the careerforge_test database.')
  }
  return databaseName
}

module.exports = {
  PHASE5_DATABASE,
  assertPhase5MongoUri,
  getMongoDatabaseName,
  containsPlaceholder,
}
