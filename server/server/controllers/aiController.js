const pdf = require("pdf-parse")
const mammoth = require("mammoth")
const OpenAI = require('openai')
const ResumeAnalysis =
  require(
    "../models/ResumeAnalysis"
  )

const ChatMessage = require('../models/ChatMessage')

const {
  AIProviderError,
  getProviderDiagnostics,
  redactDiagnostic,
  toAIProviderError,
} = require("../ai/utils/providerError")
const {
  extractOpenRouterCompletion,
} = require("../ai/utils/responseExtractor")

const DEFAULT_OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
const DEFAULT_OPENROUTER_MODEL = "openai/gpt-4o-mini"
const DEFAULT_ASK_TIMEOUT_MS = 28000
const MIN_ASK_TIMEOUT_MS = 5000
const MAX_ASK_TIMEOUT_MS = 50000
const DEFAULT_ASK_MAX_TOKENS = 2048
const MIN_ASK_MAX_TOKENS = 128
const MAX_ASK_MAX_TOKENS = 3500
const MIN_FALLBACK_BUDGET_MS = 4000
const RETRYABLE_PROVIDER_CODES = new Set([
  "AI_RATE_LIMITED",
  "AI_PROVIDER_UNAVAILABLE",
  "AI_EMPTY_RESPONSE",
  "AI_TRUNCATED_RESPONSE",
])
const FALLBACK_ELIGIBLE_CODES = new Set([
  "AI_TIMEOUT",
  "AI_RATE_LIMITED",
  "AI_PROVIDER_UNAVAILABLE",
  "AI_MODEL_NOT_FOUND",
  "AI_EMPTY_RESPONSE",
  "AI_TRUNCATED_RESPONSE",
])

let cachedClient = null
let cachedClientKey = ""
let openAIClientFactoryOverride = null

const clampBoundedInt = (rawValue, fallback, min, max) => {
  const num = Number(rawValue)
  if (!Number.isFinite(num) || num <= 0) return fallback
  return Math.min(Math.max(Math.round(num), min), max)
}

const resolveAskTimeoutMs = (requestedTimeoutMs) => {
  const envDefault = clampBoundedInt(
    process.env.AI_ASK_TIMEOUT_MS,
    DEFAULT_ASK_TIMEOUT_MS,
    MIN_ASK_TIMEOUT_MS,
    MAX_ASK_TIMEOUT_MS
  )
  if (requestedTimeoutMs === undefined || requestedTimeoutMs === null || requestedTimeoutMs === "") {
    return envDefault
  }
  return clampBoundedInt(requestedTimeoutMs, envDefault, MIN_ASK_TIMEOUT_MS, MAX_ASK_TIMEOUT_MS)
}

const resolveAskMaxTokens = (requestedMaxTokens) => {
  const envDefault = clampBoundedInt(
    process.env.AI_ASK_MAX_TOKENS,
    DEFAULT_ASK_MAX_TOKENS,
    MIN_ASK_MAX_TOKENS,
    MAX_ASK_MAX_TOKENS
  )
  if (requestedMaxTokens === undefined || requestedMaxTokens === null || requestedMaxTokens === "") {
    return envDefault
  }
  return clampBoundedInt(requestedMaxTokens, envDefault, MIN_ASK_MAX_TOKENS, MAX_ASK_MAX_TOKENS)
}

const sanitizePurpose = (value) => {
  const clean = String(value || "general")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "_")
    .slice(0, 40)
  return clean || "general"
}

const setOpenAIClientFactory = (factory) => {
  openAIClientFactoryOverride = typeof factory === "function" ? factory : null
  cachedClient = null
  cachedClientKey = ""
}

const getOpenAIClient = () => {
  if (openAIClientFactoryOverride) {
    return openAIClientFactoryOverride()
  }

  const apiKey = typeof process.env.OPENROUTER_API_KEY === "string"
    ? process.env.OPENROUTER_API_KEY.trim()
    : ""

  if (!apiKey) {
    const configErr = new Error('OPENROUTER_API_KEY is not configured')
    configErr.code = "AI_NOT_CONFIGURED"
    configErr.status = 503
    throw configErr
  }

  const baseURL = (process.env.OPENROUTER_BASE_URL || DEFAULT_OPENROUTER_BASE_URL).trim()
  const referer = (process.env.OPENROUTER_SITE_URL || process.env.APP_URL || 'http://localhost:5173').trim()
  const timeout = resolveAskTimeoutMs()
  const fingerprint = `${apiKey.slice(-6)}|${baseURL}|${referer}|${timeout}`

  if (!cachedClient || cachedClientKey !== fingerprint) {
    cachedClient = new OpenAI({
      apiKey,
      baseURL,
      timeout,
      maxRetries: 0,
      defaultHeaders: {
        'HTTP-Referer': referer,
        'X-Title': 'CareerForge AI',
      },
    })
    cachedClientKey = fingerprint
  }

  return cachedClient
}

const classifyErrorSource = (mappedError) => {
  if (!mappedError) return "provider_error"
  if (mappedError.code === "AI_NOT_CONFIGURED") return "server_config"
  if (mappedError.code === "AI_TIMEOUT") return "provider_timeout"
  if (mappedError.code === "AI_RATE_LIMITED" || mappedError.code === "AI_DAILY_QUOTA_EXHAUSTED") {
    return "provider_rate_limit"
  }
  if (mappedError.code === "AI_CREDITS_EXHAUSTED") return "provider_credits"
  return "provider_error"
}

const sleepMs = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      const abortErr = new Error("Client disconnected before retry.")
      abortErr.code = "CLIENT_ABORTED"
      abortErr.name = "AbortError"
      reject(abortErr)
      return
    }
    const timer = setTimeout(() => {
      if (signal && typeof signal.removeEventListener === "function") {
        signal.removeEventListener("abort", onAbort)
      }
      resolve()
    }, ms)
    timer.unref?.()
    const onAbort = () => {
      clearTimeout(timer)
      const abortErr = new Error("Client disconnected before retry.")
      abortErr.code = "CLIENT_ABORTED"
      abortErr.name = "AbortError"
      reject(abortErr)
    }
    if (signal && typeof signal.addEventListener === "function") {
      signal.addEventListener("abort", onAbort, { once: true })
    }
  })

const executeAIReply = async (
  messages,
  {
    timeoutMs = resolveAskTimeoutMs(),
    maxTokens = resolveAskMaxTokens(),
    temperature = 0.5,
    signal: externalSignal = null,
    requestId = null,
    purpose = "general",
    expectedFormat = "text",
  } = {}
) => {
  const sdk = getOpenAIClient()
  const primaryModel = (process.env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL).trim()
  const rawFallback = typeof process.env.AI_FALLBACK_MODEL === "string"
    ? process.env.AI_FALLBACK_MODEL.trim()
    : ""
  const fallbackModel =
    rawFallback && rawFallback.toLowerCase() !== primaryModel.toLowerCase()
      ? rawFallback
      : null
  const reasoningEffort = String(process.env.AI_REASONING_EFFORT || "low").trim().toLowerCase()
  const supportsReasoningEffort =
    Boolean(reasoningEffort) &&
    reasoningEffort !== "none" &&
    reasoningEffort !== "off" &&
    (process.env.OPENROUTER_BASE_URL || DEFAULT_OPENROUTER_BASE_URL).includes("openrouter.ai")

  const startAt = Date.now()
  const deadlineAt = startAt + timeoutMs
  const attempts = []
  let activeModel = primaryModel
  let fallbackUsed = false
  let retried = false
  let lastError = null

  const runSingleAttempt = async (modelName, budgetMs) => {
    const attemptStart = Date.now()
    const attemptController = new AbortController()
    let timedOut = false
    let abortedByExternal = Boolean(externalSignal?.aborted)

    const onExternalAbort = () => {
      abortedByExternal = true
      attemptController.abort()
    }
    if (externalSignal && typeof externalSignal.addEventListener === "function") {
      if (externalSignal.aborted) {
        onExternalAbort()
      } else {
        externalSignal.addEventListener("abort", onExternalAbort, { once: true })
      }
    }

    const invokeChatCompletion = async (withReasoningEffort) => {
      const payload = {
        model: modelName,
        messages,
        temperature,
        max_tokens: maxTokens,
        ...(withReasoningEffort ? { reasoning: { effort: reasoningEffort } } : {}),
      }

      if (typeof sdk.chat.completions.create.withResponse === "function") {
        // Not all SDK versions/mocks implement .withResponse(); handle standard create()
      }

      return sdk.chat.completions.create(payload, {
        signal: attemptController.signal,
        timeout: budgetMs,
        maxRetries: 0,
      })
    }

    let timer = null
    try {
      const timeoutPromise = new Promise((_, reject) => {
        timer = setTimeout(() => {
          timedOut = true
          attemptController.abort()
          const timeoutErr = new Error(
            `AI provider timed out after ${budgetMs}ms while awaiting response from ${modelName}.`
          )
          timeoutErr.name = "TimeoutError"
          timeoutErr.code = "ETIMEDOUT"
          timeoutErr.status = 408
          reject(timeoutErr)
        }, budgetMs)
        timer.unref?.()
      })

      let completion
      try {
        completion = await Promise.race([
          invokeChatCompletion(supportsReasoningEffort),
          timeoutPromise,
        ])
      } catch (firstErr) {
        const errStatus = Number(firstErr?.status || firstErr?.statusCode || firstErr?.response?.status || 0)
        const errMsg = String(firstErr?.message || firstErr?.error?.message || "").toLowerCase()
        if (
          supportsReasoningEffort &&
          !timedOut &&
          !abortedByExternal &&
          errStatus === 400 &&
          /reasoning|unrecognized|unknown|unsupported/.test(errMsg)
        ) {
          completion = await Promise.race([
            invokeChatCompletion(false),
            timeoutPromise,
          ])
        } else {
          throw firstErr
        }
      }

      const extractedResult = extractOpenRouterCompletion(completion, {
        expectedFormat,
        fallbackModelName: modelName,
        httpStatus: 200,
      })

      const elapsedMs = Date.now() - attemptStart
      const respDiag = extractedResult.diagnostics
      attempts.push({
        model: respDiag.model || modelName,
        ms: elapsedMs,
        httpStatus: respDiag.httpStatus,
        responseId: respDiag.responseId,
        choiceCount: respDiag.choiceCount,
        finishReason: respDiag.finishReason,
        contentLength: respDiag.contentLength,
        reasoningLength: respDiag.reasoningLength,
        source: extractedResult.source,
        fallbackExtracted: extractedResult.fallbackExtracted,
        outcome: "success",
      })

      return {
        reply: extractedResult.text,
        modelUsed: respDiag.model || modelName,
        fallbackUsed,
        retried,
        source: extractedResult.source,
        fallbackExtracted: extractedResult.fallbackExtracted,
        truncated: extractedResult.truncated,
        providerMs: Date.now() - startAt,
        attemptCount: attempts.length,
        attempts,
        finishReason: respDiag.finishReason,
        responseDiagnostics: respDiag,
        usage: completion?.usage || null,
      }
    } catch (error) {
      const elapsedMs = Date.now() - attemptStart

      if (abortedByExternal || externalSignal?.aborted) {
        const abortErr = new Error("Request cancelled because client disconnected.")
        abortErr.code = "CLIENT_ABORTED"
        abortErr.name = "AbortError"
        attempts.push({ model: modelName, ms: elapsedMs, outcome: "client_aborted" })
        throw abortErr
      }

      let normalizedErr = error
      if (
        timedOut ||
        error?.name === "APIUserAbortError" ||
        error?.name === "AbortError" ||
        error?.code === "ABORT_ERR"
      ) {
        const timeoutErr = new Error(
          `AI provider timed out after ${budgetMs}ms while awaiting response from ${modelName}.`
        )
        timeoutErr.name = "TimeoutError"
        timeoutErr.code = "ETIMEDOUT"
        timeoutErr.status = 408
        normalizedErr = timeoutErr
      }

      const mappedErr = normalizedErr instanceof AIProviderError
        ? normalizedErr
        : toAIProviderError(normalizedErr)

      if (error?.responseDiagnostics && !mappedErr.responseDiagnostics) {
        mappedErr.responseDiagnostics = error.responseDiagnostics
      }
      if (!mappedErr.responseDiagnostics) {
        const httpStatus = Number(error?.status || error?.statusCode || error?.response?.status || mappedErr.providerStatus || 0) || null
        mappedErr.responseDiagnostics = {
          httpStatus,
          responseId: error?.headers?.["x-request-id"] || error?.response?.headers?.["x-request-id"] || null,
          model: modelName,
          choiceCount: 0,
          finishReason: null,
          contentLength: 0,
          reasoningLength: 0,
          refusalLength: 0,
          providerErrorCode: mappedErr.providerCode || mappedErr.code || null,
          providerErrorMessage: mappedErr.safeDetails || redactDiagnostic(mappedErr.message),
          usage: null,
        }
      }

      attempts.push({
        model: mappedErr.responseDiagnostics.model || modelName,
        ms: elapsedMs,
        httpStatus: mappedErr.responseDiagnostics.httpStatus,
        responseId: mappedErr.responseDiagnostics.responseId,
        choiceCount: mappedErr.responseDiagnostics.choiceCount,
        finishReason: mappedErr.responseDiagnostics.finishReason,
        contentLength: mappedErr.responseDiagnostics.contentLength,
        reasoningLength: mappedErr.responseDiagnostics.reasoningLength,
        providerErrorCode: mappedErr.responseDiagnostics.providerErrorCode,
        outcome: mappedErr.code,
        providerStatus: mappedErr.providerStatus,
      })
      throw mappedErr
    } finally {
      if (timer) clearTimeout(timer)
      if (externalSignal && typeof externalSignal.removeEventListener === "function") {
        externalSignal.removeEventListener("abort", onExternalAbort)
      }
    }
  }

  for (let attemptIdx = 0; attemptIdx < 2; attemptIdx += 1) {
    const remainingMs = deadlineAt - Date.now()
    if (remainingMs <= 0) {
      const deadlineErr = new AIProviderError(
        "AI_TIMEOUT",
        `AI request exceeded server deadline of ${timeoutMs}ms.`,
        408,
        lastError,
        { retryable: true, providerStatus: 408, providerCode: "server_deadline" }
      )
      deadlineErr.attempts = attempts
      deadlineErr.providerMs = Date.now() - startAt
      deadlineErr.model = activeModel
      throw deadlineErr
    }

    try {
      return await runSingleAttempt(activeModel, remainingMs)
    } catch (mappedErr) {
      if (mappedErr?.code === "CLIENT_ABORTED") {
        mappedErr.attempts = attempts
        mappedErr.providerMs = Date.now() - startAt
        throw mappedErr
      }

      lastError = mappedErr
      const remainingAfterError = deadlineAt - Date.now()

      if (attemptIdx === 0 && remainingAfterError >= MIN_FALLBACK_BUDGET_MS) {
        if (fallbackModel && FALLBACK_ELIGIBLE_CODES.has(mappedErr.code)) {
          fallbackUsed = true
          activeModel = fallbackModel
          console.warn("[AI_ASK] Primary model failed; trying fallback model", {
            requestId,
            purpose,
            primaryModel,
            fallbackModel,
            errorCode: mappedErr.code,
            providerStatus: mappedErr.providerStatus,
            remainingMs: remainingAfterError,
          })
          continue
        }

        const quickRetryAfterMs =
          typeof mappedErr.retryAfterMs === "number" ? mappedErr.retryAfterMs : 400
        if (
          RETRYABLE_PROVIDER_CODES.has(mappedErr.code) &&
          mappedErr.retryable &&
          quickRetryAfterMs <= 1500 &&
          remainingAfterError >= Math.max(6000, quickRetryAfterMs + 3000)
        ) {
          retried = true
          await sleepMs(Math.min(quickRetryAfterMs, 1000), externalSignal)
          continue
        }
      }

      mappedErr.attempts = attempts
      mappedErr.providerMs = Date.now() - startAt
      mappedErr.model = activeModel
      throw mappedErr
    }
  }

  throw lastError
}

const getAIReply = async (messages, options = {}) => {
  const result = await executeAIReply(messages, options)
  return result.reply
}

const askAI = async (req, res) => {
  const totalStartAt = Date.now()
  const requestId = req.id || null
  const purpose = sanitizePurpose(req.body?.purpose)
  const saveHistory =
    req.body?.saveHistory !== false &&
    String(req.body?.saveHistory || "").toLowerCase() !== "false"
  const timeoutMs = resolveAskTimeoutMs(req.body?.timeoutMs)
  const maxTokens = resolveAskMaxTokens(req.body?.maxTokens)

  const controller = new AbortController()
  let clientAborted = false
  const onResponseClose = () => {
    if (!res.writableEnded) {
      clientAborted = true
      controller.abort()
    }
  }
  if (typeof res.on === "function") {
    res.on("close", onResponseClose)
  }

  let fileParseMs = 0
  let dbSaveMs = 0
  let providerMeta = null

  try {
    const prompt = Array.isArray(req.body?.prompt)
      ? req.body.prompt[0]
      : req.body?.prompt
    const uploadedFile = req.files?.[0]

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({ message: 'Prompt is required' })
    }

    let fileContent = ""
    if (uploadedFile) {
      const fileStartAt = Date.now()
      if (uploadedFile.mimetype === "application/pdf") {
        const data = await pdf(uploadedFile.buffer)
        fileContent = data.text
      } else if (uploadedFile.mimetype.includes("word")) {
        const result = await mammoth.extractRawText({
          buffer: uploadedFile.buffer,
        })
        fileContent = result.value
      } else if (uploadedFile.mimetype.startsWith("image/")) {
        fileContent = `Image Uploaded: ${uploadedFile.originalname}`
      }
      fileParseMs = Date.now() - fileStartAt
    }

    let aiPrompt = prompt
    if (fileContent) {
      aiPrompt = `
You are analyzing an uploaded file.

User Request:
${prompt}

Uploaded File Content:
${fileContent}

If this is a resume:
- Give ATS score out of 100
- Strengths
- Weaknesses
- Missing keywords
- Improvement suggestions

Return a professional analysis.
`
    }

    providerMeta = await executeAIReply(
      [
        {
          role: "system",
          content:
            "You are CareerForge AI, a professional career coach, resume reviewer and interview mentor.",
        },
        {
          role: "user",
          content: aiPrompt,
        },
      ],
      {
        timeoutMs,
        maxTokens,
        temperature: 0.5,
        signal: controller.signal,
        requestId,
        purpose,
        expectedFormat:
          req.body?.expectedFormat === "json" || purpose === "question_bank"
            ? "json"
            : "text",
      }
    )

    let message = null
    if (saveHistory) {
      const dbStartAt = Date.now()
      message = await ChatMessage.create({
        prompt: prompt.trim(),
        reply: providerMeta.reply,
        userId: req.user._id,
      })
      dbSaveMs = Date.now() - dbStartAt
    }

    const totalMs = Date.now() - totalStartAt
    const timings = {
      fileParseMs,
      providerMs: providerMeta.providerMs,
      dbSaveMs,
      totalMs,
    }

    console.info("[AI_ASK] completed", {
      requestId,
      purpose,
      model: providerMeta.modelUsed,
      httpStatus: providerMeta.responseDiagnostics?.httpStatus ?? 200,
      responseId: providerMeta.responseDiagnostics?.responseId ?? null,
      choiceCount: providerMeta.responseDiagnostics?.choiceCount ?? 1,
      finishReason: providerMeta.finishReason,
      contentLength: providerMeta.responseDiagnostics?.contentLength ?? providerMeta.reply.length,
      reasoningLength: providerMeta.responseDiagnostics?.reasoningLength ?? 0,
      source: providerMeta.source,
      fallbackExtracted: providerMeta.fallbackExtracted,
      truncated: providerMeta.truncated,
      fallbackUsed: providerMeta.fallbackUsed,
      retried: providerMeta.retried,
      attemptCount: providerMeta.attemptCount,
      usage: providerMeta.usage || null,
      durationMs: totalMs,
      timings,
      saveHistory,
    })

    if (typeof res.setHeader === "function") {
      res.setHeader("X-AI-Timing-Ms", String(totalMs))
    }

    res.status(200).json({
      message,
      reply: providerMeta.reply,
      meta: {
        requestId,
        modelUsed: providerMeta.modelUsed,
        fallbackUsed: providerMeta.fallbackUsed,
        attemptCount: providerMeta.attemptCount,
        finishReason: providerMeta.finishReason,
        source: providerMeta.source,
        fallbackExtracted: providerMeta.fallbackExtracted,
        truncated: providerMeta.truncated,
        responseDiagnostics: providerMeta.responseDiagnostics || null,
        usage: providerMeta.usage || null,
        timings,
      },
    })
  } catch (error) {
    const totalMs = Date.now() - totalStartAt
    if (clientAborted || error?.code === "CLIENT_ABORTED" || res.writableEnded) {
      console.info("[AI_ASK] client_aborted", {
        requestId,
        purpose,
        durationMs: totalMs,
        attempts: error?.attempts || [],
      })
      return
    }

    const diag = getProviderDiagnostics(error)
    const mapped =
      error?.code === "AI_NOT_CONFIGURED"
        ? error
        : error instanceof AIProviderError
        ? error
        : toAIProviderError(error)
    const respDiag = error?.responseDiagnostics || mapped?.responseDiagnostics || null
    const errorCode = mapped?.code || diag.code || "AI_PROVIDER_ERROR"
    const errorSource = classifyErrorSource(mapped)
    const safeMessage = redactDiagnostic(
      mapped?.message || error?.message || "Failed to generate AI response."
    )

    // Never emit 401 for upstream provider auth failures because the frontend treats 401 as session expiry.
    const rawStatus =
      error?.code === "AI_NOT_CONFIGURED"
        ? 503
        : Number(mapped?.status || error?.status || error?.statusCode) || 500
    const status = rawStatus === 401 ? 502 : rawStatus

    const modelId =
      respDiag?.model ||
      error?.model ||
      process.env.OPENROUTER_MODEL ||
      DEFAULT_OPENROUTER_MODEL
    const providerErrorCode = respDiag?.providerErrorCode || diag.providerCode || null
    const providerErrorMessage =
      respDiag?.providerErrorMessage || diag.safeDetails || null

    console.error("[AI_ASK] failed", {
      requestId,
      purpose,
      status,
      errorCode,
      errorSource,
      model: modelId,
      httpStatus: respDiag?.httpStatus ?? diag.providerStatus ?? status,
      responseId: respDiag?.responseId ?? null,
      choiceCount: respDiag?.choiceCount ?? 0,
      finishReason: respDiag?.finishReason ?? null,
      contentLength: respDiag?.contentLength ?? 0,
      reasoningLength: respDiag?.reasoningLength ?? 0,
      providerErrorCode,
      providerErrorMessage,
      attemptCount: Array.isArray(error?.attempts) ? error.attempts.length : 0,
      attempts: error?.attempts || [],
      providerMs: error?.providerMs ?? null,
      durationMs: totalMs,
    })

    const retryAfterSeconds =
      typeof mapped?.retryAfterMs === "number" && mapped.retryAfterMs > 0
        ? Math.ceil(mapped.retryAfterMs / 1000)
        : null

    if (retryAfterSeconds && typeof res.setHeader === "function") {
      res.setHeader("Retry-After", String(retryAfterSeconds))
    }

    res.status(status).json({
      message: safeMessage,
      code: errorCode,
      errorSource,
      retryable: Boolean(mapped?.retryable),
      ...(retryAfterSeconds ? { retryAfterSeconds } : {}),
      ...(requestId ? { requestId } : {}),
      diagnostics: {
        model: modelId,
        httpStatus: respDiag?.httpStatus ?? diag.providerStatus ?? status,
        responseId: respDiag?.responseId ?? null,
        choiceCount: respDiag?.choiceCount ?? 0,
        finishReason: respDiag?.finishReason ?? null,
        contentLength: respDiag?.contentLength ?? 0,
        reasoningLength: respDiag?.reasoningLength ?? 0,
        providerErrorCode,
        providerErrorMessage,
        providerStatus: diag.providerStatus,
        providerMs: error?.providerMs ?? null,
        totalMs,
        attemptCount: Array.isArray(error?.attempts) ? error.attempts.length : 0,
      },
    })
  } finally {
    if (typeof res.off === "function") {
      res.off("close", onResponseClose)
    } else if (typeof res.removeListener === "function") {
      res.removeListener("close", onResponseClose)
    }
  }
}

const getHistory = async (req, res) => {
  try {
    const messages = await ChatMessage.find({ userId: req.user._id })
      .sort({ createdAt: 1 })
      .limit(50)

    res.status(200).json(messages)
  } 
  catch (error) {

  console.error(
    "GET HISTORY ERROR:",
    getProviderDiagnostics(error)
  )

  res.status(500).json({
    message: error.message
  })

}
}
const clearHistory = async (req, res) => {
  try {
    await ChatMessage.deleteMany({ userId: req.user._id })
    res.status(200).json({ message: 'Chat history cleared' })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}

const analyzeResume = async (req, res) => {

  try {

    const { jobDescription = "", resumeText = "" } = req.body

    let extractedResumeText = resumeText

    if (req.file) {
if (
  req.file.mimetype === "application/pdf"
) {

  const pdfData = await pdf(req.file.buffer)

  extractedResumeText =
    pdfData.text

}

      else if (

        req.file.mimetype.includes(
          "wordprocessingml"
        )

      ) {

        const docData =
          await mammoth.extractRawText({

            buffer: req.file.buffer,

          })

        extractedResumeText =
          docData.value

      }

      else {

        return res.status(400).json({

          message:
            "Only PDF and DOCX files are supported",

        })

      }

    }

    if (

      !extractedResumeText ||

      extractedResumeText.trim().length < 80

    ) {

      return res.status(400).json({

        message:
          "Resume content is too short",

      })

    }

    const reply = await getAIReply([

      {

        role: "system",

        content: `

Return ONLY valid JSON.

{
  "atsScore": number,
  "summary": "string",
  "strengths": ["","",""],
  "gaps": ["","",""],
  "recommendations": ["","",""],
  "keywords": ["","",""]
}
Analyze the resume professionally.

Return:
- ATS score
- Professional summary
- Strengths
- Gaps
- Recommendations
- ATS keywords that should appear in the resume

Return ONLY valid JSON.

`,

      },

      {

        role: "user",

        content: `

Resume:

${extractedResumeText}

Job Description:

${jobDescription || "Not provided"}

`,

      },

    ])

    let parsed

    try {

      parsed = JSON.parse(

        reply
          .replace(/^```json/, "")
          .replace(/```$/, "")
          .trim()

      )

    }

    catch {

      parsed = {

        atsScore: 75,

        summary:
          "Resume analyzed successfully.",

        strengths: [

          "Good technical foundation",

          "Relevant experience",

          "Clear structure",

        ],

        gaps: [

          "Add measurable achievements",

          "Improve ATS keywords",

          "Expand project descriptions",

        ],

        recommendations: [

          "Add metrics to projects",

          "Tailor resume to target role",

          "Highlight achievements",

        ],
        keywords: [
  "JavaScript",
  "React",
  "REST APIs"
]

      }

    }
await ResumeAnalysis.create({
  userId: req.user._id,

  atsScore:
    Number(parsed.atsScore) || 75,

  summary:
    parsed.summary ||
    "Analysis complete.",

  strengths:
    parsed.strengths || [],

  gaps:
    parsed.gaps || [],

  recommendations:
    parsed.recommendations || [],

  keywords:
    parsed.keywords || [],
})
    res.status(200).json({

      atsScore:
        Number(parsed.atsScore) || 75,

      summary:
        parsed.summary ||
        "Analysis complete.",

      strengths:
        Array.isArray(
          parsed.strengths
        )
          ? parsed.strengths
          : [],

      gaps:
        Array.isArray(
          parsed.gaps
        )
          ? parsed.gaps
          : [],

      recommendations:
        Array.isArray(
          parsed.recommendations
        )
          ? parsed.recommendations
          : [],
      keywords:
  Array.isArray(parsed.keywords)
    ? parsed.keywords
    : [],

      extractedText:
        extractedResumeText,

    })

  }

  catch (error) {

    console.error("RESUME ANALYSIS ERROR:", getProviderDiagnostics(error))

    res.status(500).json({

      message:
        "Resume analysis failed",

      error: error.message,

    })

  }

}

module.exports = {
  analyzeResume,
  askAI,
  clearHistory,
  getHistory,
  _internal: {
    setOpenAIClientFactory,
    resolveAskTimeoutMs,
    resolveAskMaxTokens,
    executeAIReply,
    getOpenAIClient,
  },
}