if (process.env.CAREERFORGE_PHASE5 !== 'true') {
  require('dotenv').config()
}

const cors = require('cors')
const express = require('express')
const mongoose = require('mongoose')

const connectDB = require('./config/db')
const { getMongoErrorDiagnostics } = require('./config/mongoErrorDiagnostics')
const { startAfterDatabase } = require('./config/startupSequence')
const { getReadinessStatus, formatSafeHttpError, createGracefulShutdown } = require('./config/operationalHealth')
const { workflowQueue } = require('./workflows/queue/workflow.queue')
const logger = require('./ai/utils/logger')
const aiRoutes = require('./routes/aiRoutes')
const authRoutes = require('./routes/authRoutes')
const jobRoutes = require('./routes/jobRoutes')
const skillRoutes =require('./routes/skillRoutes')
const jobSearchRoutes =
  require("./routes/jobSearchRoutes")

const jobAgentRoutes =
  require("./routes/jobAgentRoutes");

const opportunitiesRoutes =
  require("./routes/opportunitiesRoutes");

const careerAgentRoutes =
  require("./routes/careerAgentRoutes");

const profileRoutes =
  require(
    "./routes/profileRoutes"
  )
const resumeRoutes =
  require(
    "./routes/resumeRoutes"
  )
const resumeIntelligenceRoutes = require("./routes/resumeIntelligenceRoutes")
const assistantRoutes = require("./routes/assistantRoutes")

const practiceRoutes =
  require("./routes/practiceRoutes");

const codingRoutes =
  require("./routes/codingRoutes");

const communicationRoutes =
  require("./routes/communicationRoutes");


const learningAgentRoutes =
  require("./routes/learningAgentRoutes");
const learningHubRoutes =
  require("./routes/learningHubRoutes");

const interviewRoutes =
  require("./routes/interviewRoutes");

const linkedinRoutes =
  require("./routes/linkedinRoutes");

const githubRoutes =
  require("./routes/githubRoutes");

const portfolioRoutes =
  require("./routes/portfolioRoutes");

const workflowRoutes =
  require("./routes/workflowRoutes");

const navigationRoutes =
  require("./routes/navigationRoutes");

const notificationRoutes =
  require("./routes/notificationRoutes");

const careerNotesTasksRoutes =
  require("./routes/careerNotesTasksRoutes");
const savedJobAlertRoutes = require("./routes/savedJobAlertRoutes");

const { corsOptions } = require("./config/cors");
const { requestIdMiddleware } = require("./middleware/requestId");
const {
  authLimiter,
  aiLimiter,
  uploadLimiter,
  generalLimiter,
} = require("./middleware/rateLimiters");

const app = express()

// Trust first proxy hop for reverse proxies (Render, Vercel, Cloudflare)
app.set("trust proxy", 1);

app.use(requestIdMiddleware);
app.use(cors(corsOptions));
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({
  extended: true,
  limit: '10mb',
}))

app.get('/', (req, res) => {
  res.send('CareerForge AI Backend Running...')
})
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' })
})

app.get('/api/ready', async (req, res) => {
  const readiness = await getReadinessStatus({
    mongooseConn: mongoose.connection,
    queue: workflowQueue,
  })
  return res.status(readiness.ready ? 200 : 503).json(readiness)
})

// Rate limiters applied by risk tier
app.use('/api', generalLimiter)
app.use('/api/auth', authLimiter, authRoutes)
app.use('/api/ai', aiLimiter, aiRoutes)
app.use('/api/jobs', jobRoutes)
app.use('/api/skills', uploadLimiter, skillRoutes)
app.use(
  "/api/profile",
  profileRoutes
)
app.use(
  "/api/resume",
  uploadLimiter,
  resumeRoutes
)
app.use("/api/resumes", uploadLimiter, resumeIntelligenceRoutes)
app.use("/api/assistant", aiLimiter, assistantRoutes)
app.use(
  "/api/job-search",
  jobSearchRoutes
)

app.use(
  "/api/job-agent",
  jobAgentRoutes
)

app.use(
  "/api/opportunities",
  opportunitiesRoutes
)

app.use(
  "/api/career-agent",
  careerAgentRoutes
)

app.use(
  "/api/learning-agent",
  learningAgentRoutes
)

app.use(
  "/api/learning-hub",
  learningHubRoutes
)

app.use(
  "/api/practice",
  practiceRoutes
);

app.use(
  "/api/coding",
  codingRoutes
);

app.use(
  "/api/communication",
  communicationRoutes
);

app.use(
  "/api/interview",
  interviewRoutes
);

app.use(
  "/api/linkedin",
  linkedinRoutes
);

app.use(
  "/api/github",
  githubRoutes
);

app.use(
  "/api/portfolio",
  portfolioRoutes
);

app.use(
  "/api/workflows",
  workflowRoutes
);

app.use(
  "/api/navigation",
  navigationRoutes
);

app.use(
  "/api/notifications",
  notificationRoutes
);

app.use(
  "/api/notes-tasks",
  careerNotesTasksRoutes
);

app.use("/api/job-alerts", savedJobAlertRoutes);



app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' })
})

app.use((error, req, res, next) => {
  if (error.message === 'Not allowed by CORS') {
    return res.status(403).json({ message: 'Not allowed by CORS', requestId: req.id })
  }
  const safeErr = formatSafeHttpError(error, { requestId: req.id })
  logger.error('Unhandled HTTP error', safeErr.logMeta)
  return res.status(safeErr.status).json(safeErr.body)
})

const PORT = process.env.PORT || 5000
let httpServer = null

const gracefulShutdown = createGracefulShutdown({
  getServer: () => httpServer,
  closeQueue: () => workflowQueue.close(),
  closeDb: () => mongoose.connection.close(),
  logger,
})

process.on('SIGINT', () => gracefulShutdown('SIGINT'))
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'))

startAfterDatabase(connectDB, () => app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`)
})).then((srv) => {
  httpServer = srv
}).catch((error) => {
  console.error('[Backend] Startup failed before listener became available.', getMongoErrorDiagnostics(error))
  process.exitCode = 1
})
