if (process.env.NODE_ENV !== 'test') {
  require('dotenv').config()
}

const cors = require('cors')
const express = require('express')

const connectDB = require('./config/db')
const { corsOptions } = require('./config/cors')
const { requestIdMiddleware } = require('./middleware/requestId')
const { securityHeadersMiddleware } = require('./middleware/securityHeaders')
const {
  authLimiter,
  aiLimiter,
  uploadLimiter,
  generalLimiter,
} = require('./middleware/rateLimiters')
const { redactDiagnostic } = require('./ai/utils/providerError')

const aiRoutes = require('./routes/aiRoutes')
const authRoutes = require('./routes/authRoutes')
const jobRoutes = require('./routes/jobRoutes')
const skillRoutes = require('./routes/skillRoutes')
const jobSearchRoutes = require('./routes/jobSearchRoutes')
const profileRoutes = require('./routes/profileRoutes')
const resumeRoutes = require('./routes/resumeRoutes')
const careerNotesTasksRoutes = require('./routes/careerNotesTasksRoutes')
const communicationRoutes = require('./routes/communicationRoutes')
const practiceRoutes = require('./routes/practiceRoutes')
const interviewRoutes = require('./routes/interviewRoutes')

const app = express()

app.disable('x-powered-by')
// Trust first proxy hop for reverse proxies (Render, Vercel, Cloudflare)
app.set('trust proxy', 1)

app.use(requestIdMiddleware)
app.use(securityHeadersMiddleware)
app.use(cors(corsOptions))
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

app.use('/api', generalLimiter)
app.use('/api/auth', authLimiter, authRoutes)
app.use('/api/ai', aiLimiter, aiRoutes)
app.use('/api/jobs', jobRoutes)
app.use('/api/skills', uploadLimiter, skillRoutes)
app.use('/api/profile', profileRoutes)
app.use('/api/resume', uploadLimiter, resumeRoutes)
app.use('/api/job-search', jobSearchRoutes)
app.use('/api/notes-tasks', careerNotesTasksRoutes)
app.use('/api/communication', communicationRoutes)
app.use('/api/practice', practiceRoutes)
app.use('/api/interview', interviewRoutes)

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' })
})

app.use((error, req, res, _next) => {
  if (error?.message === 'Not allowed by CORS') {
    return res.status(403).json({ message: 'Not allowed by CORS', requestId: req.id })
  }

  if (error?.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      message: 'Uploaded file exceeds the 10MB size limit',
      requestId: req.id,
    })
  }

  if (error?.type === 'entity.parse.failed' || (error instanceof SyntaxError && error?.status === 400)) {
    return res.status(400).json({
      message: 'Invalid JSON payload',
      requestId: req.id,
    })
  }

  const status = Number(error?.statusCode || error?.status || 500)
  const safeMessage = redactDiagnostic(error?.message || 'Internal server error')
  console.error('[HTTP Error]', {
    requestId: req.id || null,
    status,
    code: error?.code || null,
    message: safeMessage,
  })

  const clientMessage =
    process.env.NODE_ENV === 'production' && status >= 500
      ? 'Internal server error'
      : safeMessage || 'Internal server error'

  return res.status(status).json({
    message: clientMessage,
    ...(req.id ? { requestId: req.id } : {}),
  })
})

const PORT = process.env.PORT || 5000

if (require.main === module) {
  connectDB()
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`)
  })
}

module.exports = app
