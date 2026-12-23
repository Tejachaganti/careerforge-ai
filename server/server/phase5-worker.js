'use strict'

const { loadPhase5Environment, applyOptionalPhase5DnsOverride } = require('./config/phase5Env')

loadPhase5Environment()
applyOptionalPhase5DnsOverride()
const { startWorker } = require('./worker')

if (require.main === module) {
  startWorker().catch((err) => {
    console.error('[Phase5 Worker] Fatal startup error:', err)
    process.exit(1)
  })
}

module.exports = { startWorker }
