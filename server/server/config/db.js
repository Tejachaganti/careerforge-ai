const mongoose = require('mongoose')
const { assertPhase5MongoUri } = require('./phase5DatabaseSafety')
const { getMongoErrorDiagnostics } = require('./mongoErrorDiagnostics')

function isPhase5Runtime(env = process.env) {
  return (
    env.CAREERFORGE_PHASE5 === 'true' ||
    String(env.DOTENV_CONFIG_PATH || '').toLowerCase().endsWith('.env.phase5')
  )
}

const connectDB = async ({ mongooseClient = mongoose, exit = (code) => process.exit(code) } = {}) => {
  try {
    const mongoUri = process.env.MONGO_URI
    if (isPhase5Runtime(process.env)) {
      assertPhase5MongoUri(mongoUri)
    }
    await mongooseClient.connect(mongoUri)

    console.log('MongoDB Connected')
  } catch (error) {
    console.error('[Database] MongoDB connection failed.', getMongoErrorDiagnostics(error))
    exit(1)
  }
}

module.exports = connectDB
