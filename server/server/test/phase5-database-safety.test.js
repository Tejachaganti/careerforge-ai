'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync } = require('node:child_process')

const {
  PHASE5_DATABASE,
  assertPhase5MongoUri,
  getMongoDatabaseName,
} = require('../config/phase5DatabaseSafety')
const { loadPhase5Environment } = require('../config/phase5Env')
const connectDB = require('../config/db')
const {
  MAX_MESSAGE_LENGTH,
  sanitizeMongoErrorMessage,
  getMongoErrorDiagnostics,
} = require('../config/mongoErrorDiagnostics')
const { startAfterDatabase } = require('../config/startupSequence')

function uriFor(database, query = 'retryWrites=true') {
  return `mongodb+srv://user:password@cluster.example.invalid/${database}${query ? `?${query}` : ''}`
}

test('accepts only the explicit Phase 5 database across single-host, multi-host, and query-param URIs', () => {
  assert.equal(PHASE5_DATABASE, 'careerforge_test')
  assert.equal(assertPhase5MongoUri(uriFor('careerforge_test')), 'careerforge_test')
  assert.equal(
    assertPhase5MongoUri(
      'mongodb+srv://user:p%40ssword@cluster.example.invalid/careerforge_test?retryWrites=true&w=majority&authSource=admin'
    ),
    'careerforge_test'
  )
  assert.equal(
    assertPhase5MongoUri(
      'mongodb://user:password@h1.example.invalid:27017,h2.example.invalid:27017/careerforge_test?replicaSet=atlas&ssl=true'
    ),
    'careerforge_test'
  )
  assert.equal(
    getMongoDatabaseName('mongodb+srv://user:password@cluster.example.invalid/careerforge%5Ftest?retryWrites=true'),
    'careerforge_test'
  )
})

test('rejects existing and other database names, including query-string decoys', () => {
  for (const database of ['careerforge', 'careerforge-db', 'test', 'other_dev_db', 'careerforge_test_2']) {
    assert.throws(() => assertPhase5MongoUri(uriFor(database)), /requires the careerforge_test database/)
  }
  assert.throws(
    () => assertPhase5MongoUri(uriFor('careerforge', 'db=careerforge_test')),
    /requires the careerforge_test database/
  )
})

test('rejects missing, malformed, traversal, and URL-encoded invalid MongoDB URIs', () => {
  assert.throws(
    () => assertPhase5MongoUri('mongodb+srv://user:password@cluster.example.invalid/?retryWrites=true'),
    /invalid or has no explicit database/
  )
  assert.throws(() => assertPhase5MongoUri(undefined), /missing or invalid/)

  for (const uri of [
    'not a uri',
    'https://cluster.example.invalid/careerforge_test',
    'mongodb://',
    'mongodb://user:password@/careerforge_test',
    'mongodb+srv://user:password@cluster.example.invalid/careerforge_test/extra',
    'mongodb+srv://user:password@cluster.example.invalid/careerforge_test%2Fextra',
    'mongodb+srv://user:password@cluster.example.invalid/careerforge_test%20',
    'mongodb+srv://user:password@cluster.example.invalid/careerforge_test%ZZ',
    'mongodb+srv://user:password@cluster.example.invalid\\careerforge/careerforge_test',
    'mongodb+srv://user:password@cluster.example.invalid/careerforge_test#fragment',
  ]) {
    assert.throws(() => assertPhase5MongoUri(uri), /invalid or has no explicit database/)
  }
})

test('rejects placeholder values in MongoDB URIs and Phase 5 credentials (fail closed)', () => {
  for (const placeholderUri of [
    'mongodb+srv://<username>:<password>@cluster.example.invalid/careerforge_test',
    'mongodb+srv://user:YOUR_PASSWORD@cluster.example.invalid/careerforge_test',
    'mongodb+srv://user:REPLACE_ME@cluster.example.invalid/careerforge_test',
    'mongodb+srv://user:CHANGEME@cluster.example.invalid/careerforge_test',
  ]) {
    assert.throws(() => assertPhase5MongoUri(placeholderUri), /placeholder/i)
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'p5-env-test-'))
  try {
    const missingPath = path.join(tmpDir, '.env.phase5.missing')
    assert.throws(
      () => loadPhase5Environment({ envPath: missingPath, targetEnv: {} }),
      /missing or unreadable/
    )

    const placeholderSecretFile = path.join(tmpDir, '.env.phase5.badsecret')
    fs.writeFileSync(
      placeholderSecretFile,
      `MONGO_URI=${uriFor('careerforge_test')}\nJWT_SECRET=changeme\n`
    )
    assert.throws(
      () => loadPhase5Environment({ envPath: placeholderSecretFile, targetEnv: {} }),
      /JWT_SECRET is missing or contains a placeholder/
    )

    const missingJwtFile = path.join(tmpDir, '.env.phase5.nojwt')
    fs.writeFileSync(missingJwtFile, `MONGO_URI=${uriFor('careerforge_test')}\n`)
    assert.throws(
      () => loadPhase5Environment({ envPath: missingJwtFile, targetEnv: {} }),
      /JWT_SECRET is missing/
    )

    const placeholderRedisFile = path.join(tmpDir, '.env.phase5.badredis')
    fs.writeFileSync(
      placeholderRedisFile,
      `MONGO_URI=${uriFor('careerforge_test')}\nJWT_SECRET=phase5_local_jwt_secret_value\nREDIS_URL=redis://<host>:6379\n`
    )
    assert.throws(
      () => loadPhase5Environment({ envPath: placeholderRedisFile, targetEnv: {} }),
      /REDIS_URL.*placeholder/
    )
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('clears pre-existing conflicting process environment variables when loading .env.phase5', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'p5-conflict-'))
  try {
    const envPath = path.join(tmpDir, '.env.phase5')
    fs.writeFileSync(
      envPath,
      `MONGO_URI=${uriFor('careerforge_test')}\nJWT_SECRET=phase5_verified_secret_987\nPORT=5055\n`
    )

    const targetEnv = {
      MONGO_URI: uriFor('careerforge'),
      REDIS_URL: 'redis://prod.example.invalid:6379',
      OPENROUTER_API_KEY: 'sk-or-prod-should-be-cleared',
      JWT_SECRET: 'prod_jwt_secret',
      NODE_ENV: 'production',
      PATH: process.env.PATH,
    }

    loadPhase5Environment({ envPath, targetEnv })

    assert.equal(targetEnv.MONGO_URI, uriFor('careerforge_test'))
    assert.equal(targetEnv.JWT_SECRET, 'phase5_verified_secret_987')
    assert.equal(targetEnv.PORT, '5055')
    assert.equal(targetEnv.REDIS_URL, undefined)
    assert.equal(targetEnv.OPENROUTER_API_KEY, undefined)
    assert.equal(targetEnv.NODE_ENV, 'test')
    assert.equal(targetEnv.CAREERFORGE_PHASE5, 'true')
    assert.equal(targetEnv.DOTENV_CONFIG_PATH, envPath)
    assert.equal(targetEnv.PATH, process.env.PATH)
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('connectDB never calls mongoose.connect when Phase 5 URI validation fails', async () => {
  const prevPhase5 = process.env.CAREERFORGE_PHASE5
  const prevUri = process.env.MONGO_URI
  const prevDotenvPath = process.env.DOTENV_CONFIG_PATH
  let connectAttempts = 0
  let exitCode = null

  try {
    process.env.CAREERFORGE_PHASE5 = 'true'
    process.env.MONGO_URI = uriFor('careerforge')

    await connectDB({
      mongooseClient: {
        connect: async () => {
          connectAttempts += 1
        },
      },
      exit: (code) => {
        exitCode = code
      },
    })

    assert.equal(connectAttempts, 0, 'mongoose.connect must never be invoked on wrong database')
    assert.equal(exitCode, 1)

    // Also verify DOTENV_CONFIG_PATH ending with .env.phase5 triggers the guard even if flag unset
    delete process.env.CAREERFORGE_PHASE5
    process.env.DOTENV_CONFIG_PATH = '/tmp/.env.phase5'
    process.env.MONGO_URI = uriFor('test')
    exitCode = null

    await connectDB({
      mongooseClient: {
        connect: async () => {
          connectAttempts += 1
        },
      },
      exit: (code) => {
        exitCode = code
      },
    })

    assert.equal(connectAttempts, 0)
    assert.equal(exitCode, 1)
  } finally {
    if (prevPhase5 === undefined) delete process.env.CAREERFORGE_PHASE5
    else process.env.CAREERFORGE_PHASE5 = prevPhase5
    if (prevUri === undefined) delete process.env.MONGO_URI
    else process.env.MONGO_URI = prevUri
    if (prevDotenvPath === undefined) delete process.env.DOTENV_CONFIG_PATH
    else process.env.DOTENV_CONFIG_PATH = prevDotenvPath
  }
})

test('sanitized MongoDB diagnostics preserve category and code without error messages', () => {
  const diagnostics = getMongoErrorDiagnostics({
    name: 'MongooseServerSelectionError',
    message: 'mongodb+srv://private-user:private-password@private-host.invalid/careerforge_test',
    cause: { name: 'MongoNetworkError', code: 'ENOTFOUND', message: 'private-host.invalid' },
  })

  assert.equal(diagnostics.category, 'dns')
  assert.equal(diagnostics.errorName, 'MongooseServerSelectionError')
  assert.equal(diagnostics.errorCode, 'ENOTFOUND')
  assert.equal(JSON.stringify(diagnostics).includes('private-'), false)
})

test('extracts codeName and generic mongoose/application category for code 8000 without explicit auth text', () => {
  const diagnostics = getMongoErrorDiagnostics({
    name: 'MongoServerError',
    code: 8000,
    codeName: 'AtlasError',
    message: 'Cluster operation rejected due to cluster state',
  })

  assert.equal(diagnostics.category, 'mongoose/application')
  assert.equal(diagnostics.errorName, 'MongoServerError')
  assert.equal(diagnostics.errorCode, '8000')
  assert.equal(diagnostics.codeName, 'AtlasError')
  assert.equal(diagnostics.message, 'Cluster operation rejected due to cluster state')
})

test('classifies explicit authentication and authorization failures accurately without overloading code 8000', () => {
  const badAuth = getMongoErrorDiagnostics({
    name: 'MongoServerError',
    code: 8000,
    codeName: 'AtlasError',
    message: 'bad auth : authentication failed',
  })
  assert.equal(badAuth.category, 'authentication')
  assert.equal(badAuth.errorCode, '8000')
  assert.equal(badAuth.codeName, 'AtlasError')
  assert.equal(badAuth.message, 'bad auth : authentication failed')

  const authCode18 = getMongoErrorDiagnostics({
    name: 'MongoServerError',
    code: 18,
    codeName: 'AuthenticationFailed',
    message: 'Authentication failed.',
  })
  assert.equal(authCode18.category, 'authentication')
  assert.equal(authCode18.codeName, 'AuthenticationFailed')

  const notAuthorized = getMongoErrorDiagnostics({
    name: 'MongoServerError',
    code: 8000,
    codeName: 'AtlasError',
    message: 'user is not authorized on careerforge_test to execute command',
  })
  assert.equal(notAuthorized.category, 'authorization')
  assert.equal(notAuthorized.errorCode, '8000')
  assert.equal(notAuthorized.codeName, 'AtlasError')

  const unauthorized = getMongoErrorDiagnostics({
    name: 'MongoServerError',
    code: 13,
    codeName: 'Unauthorized',
    message: 'Command failed: unauthorized action',
  })
  assert.equal(unauthorized.category, 'authorization')
})

test('redacts MongoDB URIs, userinfo, passwords, tokens, API keys, and secrets from messages', () => {
  const samples = [
    'Failed connecting to mongodb+srv://synthUser:synthPass99@cluster0.example.invalid/careerforge_test?retryWrites=true',
    'Replica failure mongodb://synthUser:synthPass99@h1.example.invalid:27017,h2.example.invalid:27017/careerforge_test?replicaSet=rs0',
    'Auth context //synthUser:synthPass99@cluster0.example.invalid failed',
    'Handshake error synthUser:synthPass99@cluster0.example.invalid refused',
    'Config failed password="synthetic value 123" api_key=sk_synth_12345 token=tok_synth_abc JWT_SECRET=jwt_synth_999',
    'Header Bearer eyJhbGciOi.synth.payload and api key: sk_synth_space and credentials=cred_synth_1',
  ]

  for (const raw of samples) {
    const clean = sanitizeMongoErrorMessage(raw)
    assert.ok(clean)
    assert.equal(/synthUser|synthPass99|synthetic value 123|sk_synth|tok_synth|jwt_synth|eyJhbGciOi|cred_synth/i.test(clean), false, `Secret leaked in: ${clean}`)
    assert.equal(/mongodb(?:\+srv)?:\/\//i.test(clean), false, `URI leaked in: ${clean}`)
  }
})

test('normalizes whitespace and truncates long messages to 160 characters max', () => {
  const longRaw = `Atlas   handshake\n\tfailed:\r\n ${'x'.repeat(220)} end`
  const diagnostics = getMongoErrorDiagnostics({
    name: 'MongoServerError',
    code: 8000,
    codeName: 'AtlasError',
    message: longRaw,
  })

  assert.ok(diagnostics.message)
  assert.equal(diagnostics.message.length, MAX_MESSAGE_LENGTH)
  assert.equal(MAX_MESSAGE_LENGTH, 160)
  assert.equal(diagnostics.message.endsWith('...'), true)
  assert.equal(/[\r\n\t]|\s{2,}/.test(diagnostics.message), false)
})

test('handles missing message, missing codeName, null errors, and nested or cyclic causes safely', () => {
  const missingFields = getMongoErrorDiagnostics({
    name: 'MongoNetworkError',
    code: 'ETIMEDOUT',
  })
  assert.deepEqual(missingFields, {
    category: 'network',
    errorName: 'MongoNetworkError',
    errorCode: 'ETIMEDOUT',
  })

  assert.deepEqual(getMongoErrorDiagnostics(null), { category: 'unknown' })
  assert.deepEqual(getMongoErrorDiagnostics(undefined), { category: 'unknown' })

  const nested = getMongoErrorDiagnostics({
    name: 'MongooseError',
    cause: {
      name: 'MongoServerError',
      code: 8000,
      codeName: 'AtlasError',
      message: 'bad auth : authentication failed for mongodb+srv://synthUser:synthPass@cluster.example.invalid/careerforge_test',
    },
  })
  assert.equal(nested.category, 'authentication')
  assert.equal(nested.errorName, 'MongooseError')
  assert.equal(nested.errorCode, '8000')
  assert.equal(nested.codeName, 'AtlasError')
  assert.equal(nested.message.includes('synthPass'), false)
  assert.equal(nested.message.includes('bad auth : authentication failed'), true)

  const cyclic = { name: 'MongoError', message: 'cyclic failure' }
  cyclic.cause = cyclic
  const cyclicDiag = getMongoErrorDiagnostics(cyclic)
  assert.equal(cyclicDiag.category, 'mongoose/application')
  assert.equal(cyclicDiag.message, 'cyclic failure')
})

test('backend listener starts only after MongoDB connection resolves', async () => {
  const order = []
  const result = await startAfterDatabase(
    async () => { order.push('connected') },
    () => { order.push('listening'); return 'server' }
  )
  assert.deepEqual(order, ['connected', 'listening'])
  assert.equal(result, 'server')

  let listenCalled = false
  await assert.rejects(
    () => startAfterDatabase(async () => { throw new Error('connection rejected') }, () => { listenCalled = true }),
    /connection rejected/
  )
  assert.equal(listenCalled, false)
})

test('phase5-backend and phase5-worker load .env.phase5 first and never fall back to .env', () => {
  const serverDir = path.resolve(__dirname, '..')
  const packageJson = JSON.parse(fs.readFileSync(path.join(serverDir, 'package.json'), 'utf8'))
  const indexSource = fs.readFileSync(path.join(serverDir, 'index.js'), 'utf8')
  const workerSource = fs.readFileSync(path.join(serverDir, 'worker.js'), 'utf8')
  const phase5BackendSource = fs.readFileSync(path.join(serverDir, 'phase5-backend.js'), 'utf8')
  const phase5WorkerSource = fs.readFileSync(path.join(serverDir, 'phase5-worker.js'), 'utf8')

  assert.equal(packageJson.scripts.start, 'node index.js')
  assert.equal(packageJson.scripts.dev, 'nodemon index.js')
  assert.equal(packageJson.scripts.worker, 'node worker.js')
  assert.match(indexSource, /require\('dotenv'\)\.config\(\)/)
  assert.match(workerSource, /require\("dotenv"\)\.config\(\)/)
  assert.match(indexSource, /startAfterDatabase\(connectDB,\s*\(\)\s*=>\s*app\.listen/)
  assert.match(indexSource, /CAREERFORGE_PHASE5\s*!==\s*['"]true['"]/)
  assert.match(workerSource, /CAREERFORGE_PHASE5\s*!==\s*['"]true['"]/)
  assert.equal(packageJson.scripts['phase5:backend'], 'node phase5-backend.js')
  assert.equal(packageJson.scripts['phase5:worker'], 'node phase5-worker.js')

  assert.ok(
    phase5BackendSource.indexOf('loadPhase5Environment()') < phase5BackendSource.indexOf("require('./index')"),
    'phase5-backend must load Phase 5 env before requiring index'
  )
  assert.ok(
    phase5WorkerSource.indexOf('loadPhase5Environment()') < phase5WorkerSource.indexOf("require('./worker')"),
    'phase5-worker must load Phase 5 env before requiring worker'
  )
  assert.equal(/192\.168\.0\.1|8\.8\.8\.8|1\.1\.1\.1/.test(phase5BackendSource), false, 'phase5-backend must not hardcode DNS resolvers')
  assert.equal(/192\.168\.0\.1|8\.8\.8\.8|1\.1\.1\.1/.test(phase5WorkerSource), false, 'phase5-worker must not hardcode DNS resolvers')
  assert.ok(
    phase5BackendSource.indexOf('loadPhase5Environment()') < phase5BackendSource.indexOf('applyOptionalPhase5DnsOverride()') &&
      phase5BackendSource.indexOf('applyOptionalPhase5DnsOverride()') < phase5BackendSource.indexOf("require('./index')"),
    'phase5-backend must apply optional DNS override after loading env and before requiring index'
  )
  assert.ok(
    phase5WorkerSource.indexOf('loadPhase5Environment()') < phase5WorkerSource.indexOf('applyOptionalPhase5DnsOverride()') &&
      phase5WorkerSource.indexOf('applyOptionalPhase5DnsOverride()') < phase5WorkerSource.indexOf("require('./worker')"),
    'phase5-worker must apply optional DNS override after loading env and before requiring worker'
  )
  assert.equal(/dns\.setServers/.test(workerSource), false, 'normal worker.js must not override DNS servers')
  assert.equal(/dns\.setServers/.test(indexSource), false, 'normal index.js must not override DNS servers')

  const { applyOptionalPhase5DnsOverride } = require('../config/phase5Env')
  let dnsCalled = false
  assert.deepEqual(
    applyOptionalPhase5DnsOverride({ env: {}, dnsModule: { setServers: () => { dnsCalled = true } } }),
    { applied: false, servers: null }
  )
  assert.equal(dnsCalled, false, 'optional DNS override must be disabled by default')
  assert.throws(
    () => applyOptionalPhase5DnsOverride({ env: { PHASE5_DNS_SERVERS: 'bad-dns-host' }, dnsModule: { setServers: () => {} } }),
    /valid IPv4\/IPv6/i
  )
  let appliedServers = null
  assert.deepEqual(
    applyOptionalPhase5DnsOverride({ env: { PHASE5_DNS_SERVERS: '8.8.8.8, 1.1.1.1' }, dnsModule: { setServers: (s) => { appliedServers = s } } }),
    { applied: true, servers: ['8.8.8.8', '1.1.1.1'] }
  )
  assert.deepEqual(appliedServers, ['8.8.8.8', '1.1.1.1'])
  assert.match(phase5WorkerSource, /startWorker\(\)/)

  // Execute isolated child script in temp directory with a decoy .env to confirm worker.js never loads .env under Phase 5
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'p5-child-'))
  try {
    const decoyDotEnv = path.join(tmpDir, '.env')
    const p5Env = path.join(tmpDir, '.env.phase5')
    fs.writeFileSync(decoyDotEnv, 'LEAK_FROM_DOTENV=leaked_value\nREDIS_URL=redis://leak.invalid:6379\n')
    fs.writeFileSync(p5Env, `MONGO_URI=${uriFor('careerforge_test')}\nJWT_SECRET=phase5_isolated_secret_abc\n`)

    const phase5EnvPath = path.join(serverDir, 'config', 'phase5Env.js')
    const workerModulePath = path.join(serverDir, 'worker.js')
    const probeScript = [
      `process.chdir(${JSON.stringify(tmpDir)});`,
      `const { loadPhase5Environment } = require(${JSON.stringify(phase5EnvPath)});`,
      `loadPhase5Environment({ envPath: ${JSON.stringify(p5Env)} });`,
      `const workerMod = require(${JSON.stringify(workerModulePath)});`,
      `if (typeof workerMod.startWorker !== 'function') throw new Error('Missing startWorker');`,
      `console.log(JSON.stringify({ leaked: process.env.LEAK_FROM_DOTENV || null, redis: process.env.REDIS_URL || null, p5: process.env.CAREERFORGE_PHASE5 }));`,
    ].join(' ')

    const stdout = execFileSync(process.execPath, ['-e', probeScript], {
      cwd: tmpDir,
      encoding: 'utf8',
    })
    const parsed = JSON.parse(stdout.trim().split('\n').pop())
    assert.equal(parsed.leaked, null, 'Regular .env must never be read during Phase 5 worker startup')
    assert.equal(parsed.redis, null, 'REDIS_URL from .env must never leak into Phase 5 worker')
    assert.equal(parsed.p5, 'true')
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})
