'use strict'

const { loadPhase5Environment, applyOptionalPhase5DnsOverride } = require('./config/phase5Env')

loadPhase5Environment()
applyOptionalPhase5DnsOverride()
require('./index')
