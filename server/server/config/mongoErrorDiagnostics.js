'use strict'

const SAFE_TOKEN = /^[A-Za-z0-9_.-]{1,80}$/
const MAX_MESSAGE_LENGTH = 160

function safeToken(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return typeof value === 'string' && SAFE_TOKEN.test(value) ? value : undefined
}

function sanitizeMongoErrorMessage(rawMessage) {
  if (typeof rawMessage !== 'string') return undefined

  let sanitized = rawMessage
    // Redact complete MongoDB URIs (including replica-set hosts, path, and query params)
    .replace(/mongodb(?:\+srv)?:\/\/[^\s"'`<>)}\]]+/gi, '[REDACTED_MONGODB_CONNECTION]')
    // Redact any other URL containing embedded userinfo credentials
    .replace(/[a-z][a-z0-9+.-]*:\/\/[^\s/:@"'`]+:[^\s@"'`]+@[^\s"'`<>)}\]]+/gi, '[REDACTED_CONNECTION]')
    // Redact standalone username:password@ userinfo
    .replace(/(?:\/\/)?[^\s/:@"'`()[\]{}]+:[^\s@"'`()[\]{}]+@/g, '[REDACTED_CREDENTIALS]@')
    // Redact Bearer / Basic authorization headers/tokens
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, '$1 [REDACTED]')
    // Redact password, token, secret, API key, and credential-like key/value fragments
    .replace(
      /\b((?:[a-z0-9_.-]*_)?(?:mongo(?:db)?[-_\s]?uri|connection[-_\s]?string|pass(?:word|wd)?|pwd|secret|token|access[-_\s]?token|refresh[-_\s]?token|id[-_\s]?token|jwt(?:[-_\s]?secret)?|api[-_\s]?key|apikey|client[-_\s]?secret|private[-_\s]?key|credential(?:s)?|authorization))("?\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;)}\]]+)/gi,
      '$1$2[REDACTED]'
    )
    .replace(/[\u0000-\u001F\u007F\s]+/g, ' ')
    .trim()

  if (!sanitized) return undefined
  if (sanitized.length > MAX_MESSAGE_LENGTH) {
    sanitized = `${sanitized.slice(0, MAX_MESSAGE_LENGTH - 3).trimEnd()}...`
  }
  return sanitized
}

function collectErrorChain(error) {
  const chain = []
  const seen = new Set()
  let current = error
  for (let depth = 0; current && depth < 5; depth += 1) {
    if (typeof current === 'string') {
      chain.push({ message: current })
      break
    }
    if (typeof current !== 'object' || seen.has(current)) break
    seen.add(current)
    chain.push(current)
    current = current.cause
  }
  return chain
}

function classifyMongoError({ names, codes, codeNames, messages }) {
  const structuralSignature = [...names, ...codes, ...codeNames].join(' ')
  const cleanMessages = messages
    .map((msg) => msg.replace(/\[REDACTED(?:_[A-Z]+)*\]/g, ' '))
    .join(' ')
  const authSignature = `${structuralSignature} ${cleanMessages}`

  if (/authenticationfailed|bad\s+auth|authentication\s+failed|(^|\s)18($|\s)/i.test(authSignature)) {
    return 'authentication'
  }
  if (/not\s+authorized|unauthorized|(^|\s)13($|\s)/i.test(authSignature)) {
    return 'authorization'
  }
  if (/enotfound|eai_again|dns/i.test(structuralSignature)) return 'dns'
  if (/tls|ssl|cert_|certificate/i.test(structuralSignature)) return 'tls'
  if (/econnrefused|etimedout|econnreset|ehostunreach|enetunreach|network/i.test(structuralSignature)) {
    return 'network'
  }
  if (/mongoparseerror|uri/i.test(structuralSignature)) return 'uri/configuration'
  if (/serverselection/i.test(structuralSignature)) return 'server-selection'
  if (names.length) return 'mongoose/application'
  return 'unknown'
}

function getMongoErrorDiagnostics(error) {
  const chain = collectErrorChain(error)
  const names = chain.map((item) => safeToken(item.name)).filter(Boolean)
  const codes = chain.map((item) => safeToken(item.code)).filter(Boolean)
  const codeNames = chain.map((item) => safeToken(item.codeName)).filter(Boolean)
  const messages = chain.map((item) => sanitizeMongoErrorMessage(item.message)).filter(Boolean)

  const category = classifyMongoError({ names, codes, codeNames, messages })

  return {
    category,
    ...(names[0] ? { errorName: names[0] } : {}),
    ...(codes[0] ? { errorCode: codes[0] } : {}),
    ...(codeNames[0] ? { codeName: codeNames[0] } : {}),
    ...(messages[0] ? { message: messages[0] } : {}),
  }
}

module.exports = {
  MAX_MESSAGE_LENGTH,
  sanitizeMongoErrorMessage,
  getMongoErrorDiagnostics,
}
