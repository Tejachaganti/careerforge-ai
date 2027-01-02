"use strict";

const { AIProviderError, toAIProviderError, redactDiagnostic } = require("./providerError");

function extractReasoningDetailsText(details) {
  if (!Array.isArray(details) || details.length === 0) return "";
  return details
    .map((item) => {
      if (typeof item === "string") return item;
      if (!item || typeof item !== "object") return "";
      return item.text || item.content || item.summary || "";
    })
    .filter(Boolean)
    .join("\n");
}

function extractRawContentAndReasoning(completion) {
  const choices = Array.isArray(completion?.choices) ? completion.choices : [];
  const choice = choices[0] || null;
  const message = choice?.message || null;

  const contentParts = [];
  const inlineReasoningParts = [];

  if (typeof message?.content === "string") {
    contentParts.push(message.content);
  } else if (Array.isArray(message?.content)) {
    for (const part of message.content) {
      if (typeof part === "string") {
        contentParts.push(part);
      } else if (part && typeof part === "object") {
        const partType = String(part.type || "").toLowerCase();
        const partText = part.text ?? part.content ?? "";
        if (partType.includes("reasoning") || partType.includes("thinking")) {
          if (typeof partText === "string" && partText) inlineReasoningParts.push(partText);
        } else if (typeof partText === "string" && partText) {
          contentParts.push(partText);
        }
      }
    }
  } else if (typeof choice?.text === "string") {
    contentParts.push(choice.text);
  } else if (choices.length === 0 && typeof completion?.output_text === "string") {
    contentParts.push(completion.output_text);
  }

  const rawContent = contentParts.join("");

  const reasoningCandidates = [
    typeof message?.reasoning_content === "string" ? message.reasoning_content : "",
    typeof message?.reasoning === "string" ? message.reasoning : "",
    extractReasoningDetailsText(message?.reasoning_details),
    ...inlineReasoningParts,
  ].filter((chunk) => typeof chunk === "string" && chunk.length > 0);

  const rawReasoning = reasoningCandidates.join("\n");
  const refusal = typeof message?.refusal === "string" ? message.refusal.trim() : "";
  const finishReason =
    choice?.finish_reason ??
    choice?.native_finish_reason ??
    null;

  return {
    choices,
    choice,
    message,
    rawContent,
    rawReasoning,
    refusal,
    finishReason,
  };
}

function cleanModelText(text) {
  let cleaned = String(text || "")
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/<thought>[\s\S]*?<\/thought>/gi, "")
    .replace(/\[thinking\][\s\S]*?\[\/thinking\]/gi, "")
    .replace(/\[thought\][\s\S]*?\[\/thought\]/gi, "")
    .replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, "")
    .trim();

  // Strip unclosed trailing reasoning block when model truncated mid-thought
  cleaned = cleaned.replace(/<(?:think|thought|reasoning)>[\s\S]*$/i, "").trim();

  cleaned = cleaned
    .replace(
      /^(?:Here'?s a thinking process:?|Thinking Process:?|Internal Reasoning:?|Chain of Thought:?|Reasoning:?)\s*[\s\S]*?(?=\n\n(?:#{1,6}\s|[A-Z0-9[*{]|\*\*))/i,
      ""
    )
    .trim();

  if (
    /^(?:Hmm|Well|Okay|Alright|So|Let's see|Let's think|Here'?s a thinking process|I should|I need to),?\s+[\s\S]*?\n\n/i.test(
      cleaned
    )
  ) {
    const afterMonologue = cleaned
      .replace(
        /^(?:Hmm|Well|Okay|Alright|So|Let's see|Let's think|Here'?s a thinking process|I should|I need to),?\s+[\s\S]*?\n\n/i,
        ""
      )
      .trim();
    if (afterMonologue.length > 20) cleaned = afterMonologue;
  }

  cleaned = cleaned.replace(/^(?:User|Response|Prompt|Content)?\s*Safety:\s*\w+\s*/i, "").trim();

  if (/^Here'?s a thinking process:/i.test(cleaned)) {
    cleaned = "";
  }

  return cleaned;
}

function extractValidJsonFromText(text) {
  const cleaned = cleanModelText(text)
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  if (!cleaned) return null;

  try {
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed) || (parsed && typeof parsed === "object")) {
      return cleaned;
    }
  } catch {
    // Fallback to scanning outermost array or object
  }

  const arrStart = cleaned.indexOf("[");
  const arrEnd = cleaned.lastIndexOf("]");
  if (arrStart >= 0 && arrEnd > arrStart) {
    const slice = cleaned.slice(arrStart, arrEnd + 1);
    try {
      const parsed = JSON.parse(slice);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return slice;
      }
    } catch {
      // ignore invalid slice
    }
  }

  const objStart = cleaned.indexOf("{");
  const objEnd = cleaned.lastIndexOf("}");
  if (objStart >= 0 && objEnd > objStart) {
    const slice = cleaned.slice(objStart, objEnd + 1);
    try {
      const parsed = JSON.parse(slice);
      if (parsed && typeof parsed === "object") {
        return slice;
      }
    } catch {
      // ignore invalid slice
    }
  }

  return null;
}

function buildCompletionDiagnostics(completion, extracted, httpStatus = 200) {
  const embeddedError = completion?.error || extracted?.choice?.error || null;
  const rawErrMsg =
    embeddedError?.message ||
    (typeof embeddedError === "string" ? embeddedError : "");
  const rawErrCode =
    embeddedError?.code ??
    embeddedError?.type ??
    embeddedError?.metadata?.raw ??
    null;

  return {
    httpStatus,
    responseId: completion?.id || null,
    model: completion?.model || null,
    choiceCount: extracted?.choices?.length || 0,
    finishReason: extracted?.finishReason || null,
    contentLength: extracted?.rawContent?.length || 0,
    reasoningLength: extracted?.rawReasoning?.length || 0,
    refusalLength: extracted?.refusal?.length || 0,
    providerErrorCode: rawErrCode !== null ? redactDiagnostic(String(rawErrCode)).slice(0, 100) : null,
    providerErrorMessage: rawErrMsg ? redactDiagnostic(rawErrMsg) : null,
    usage: completion?.usage || null,
  };
}

function attachDiagnostics(error, diagnostics) {
  error.responseDiagnostics = diagnostics;
  return error;
}

function extractOpenRouterCompletion(
  completion,
  { expectedFormat = "text", fallbackModelName = null, httpStatus = 200 } = {}
) {
  if (!completion || typeof completion !== "object") {
    const emptyObjErr = new AIProviderError(
      "AI_EMPTY_RESPONSE",
      "The AI provider returned an invalid or empty response object.",
      502,
      null,
      { retryable: true, providerStatus: httpStatus || 502, providerCode: "invalid_response_object" }
    );
    throw attachDiagnostics(emptyObjErr, {
      httpStatus,
      responseId: null,
      model: fallbackModelName,
      choiceCount: 0,
      finishReason: null,
      contentLength: 0,
      reasoningLength: 0,
      refusalLength: 0,
      providerErrorCode: "invalid_response_object",
      providerErrorMessage: "Empty completion payload",
      usage: null,
    });
  }

  const parts = extractRawContentAndReasoning(completion);
  const diagnostics = buildCompletionDiagnostics(completion, parts, httpStatus);
  if (!diagnostics.model && fallbackModelName) {
    diagnostics.model = fallbackModelName;
  }

  // 1. Embedded OpenRouter error in HTTP 200 body or choice.error
  const embeddedError = completion?.error || parts.choice?.error;
  if (embeddedError || parts.finishReason === "error") {
    const status = Number(embeddedError?.code || embeddedError?.status || 502) || 502;
    const mapped = toAIProviderError({
      status: status >= 400 && status < 600 ? status : 502,
      message: embeddedError?.message || "OpenRouter returned an embedded provider error.",
      response: {
        status: status >= 400 && status < 600 ? status : 502,
        data: { error: typeof embeddedError === "object" ? embeddedError : { message: String(embeddedError || "") } },
      },
    });
    throw attachDiagnostics(mapped, diagnostics);
  }

  // 2. Empty choices array without top-level output_text
  if (parts.choices.length === 0 && !parts.rawContent.trim()) {
    const noChoicesErr = new AIProviderError(
      "AI_EMPTY_RESPONSE",
      "The AI provider returned no completion choices.",
      502,
      null,
      { retryable: true, providerStatus: 502, providerCode: "empty_choices" }
    );
    throw attachDiagnostics(noChoicesErr, diagnostics);
  }

  // 3. Refusal or content_filter
  const cleanedContent = cleanModelText(parts.rawContent);

  if (parts.refusal && !cleanedContent) {
    const refusalErr = new AIProviderError(
      "AI_CONTENT_REFUSED",
      `The AI provider refused this request: ${redactDiagnostic(parts.refusal)}`,
      422,
      null,
      { retryable: false, providerStatus: 422, providerCode: "refusal", safeDetails: redactDiagnostic(parts.refusal) }
    );
    throw attachDiagnostics(refusalErr, diagnostics);
  }

  if (parts.finishReason === "content_filter" && !cleanedContent) {
    const filterErr = new AIProviderError(
      "AI_CONTENT_FILTERED",
      "The AI provider filtered the response due to content safety policies.",
      422,
      null,
      { retryable: false, providerStatus: 422, providerCode: "content_filter" }
    );
    throw attachDiagnostics(filterErr, diagnostics);
  }

  // 4. Primary cleaned content
  if (cleanedContent) {
    return {
      text: cleanedContent,
      source: parts.choices.length === 0 ? "output_text" : "content",
      fallbackExtracted: parts.choices.length === 0,
      truncated: parts.finishReason === "length",
      diagnostics,
    };
  }

  // 5. Fallback extraction from reasoning / reasoning_content / reasoning_details
  if (parts.rawReasoning.trim()) {
    const jsonCandidate = extractValidJsonFromText(parts.rawReasoning);
    if (jsonCandidate) {
      return {
        text: jsonCandidate,
        source: "reasoning_json",
        fallbackExtracted: true,
        truncated: parts.finishReason === "length",
        diagnostics,
      };
    }

    if (expectedFormat !== "json" && parts.finishReason !== "length") {
      const cleanedReasoning = cleanModelText(parts.rawReasoning);
      if (cleanedReasoning) {
        return {
          text: cleanedReasoning,
          source: "reasoning_text",
          fallbackExtracted: true,
          truncated: false,
          diagnostics,
        };
      }
    }
  }

  // 6. Distinguish token-limit truncation from genuinely empty responses
  if (parts.finishReason === "length") {
    const truncatedErr = new AIProviderError(
      "AI_TRUNCATED_RESPONSE",
      "The AI model reached the token limit before producing a complete answer.",
      502,
      null,
      {
        retryable: true,
        providerStatus: 502,
        providerCode: "length_truncated",
        safeDetails: `finish_reason=length contentLength=${diagnostics.contentLength} reasoningLength=${diagnostics.reasoningLength}`,
      }
    );
    throw attachDiagnostics(truncatedErr, diagnostics);
  }

  const emptyErr = new AIProviderError(
    "AI_EMPTY_RESPONSE",
    "The AI provider returned an empty response.",
    502,
    null,
    {
      retryable: true,
      providerStatus: 502,
      providerCode: "empty_response",
      safeDetails: `finish_reason=${diagnostics.finishReason || "none"} choiceCount=${diagnostics.choiceCount}`,
    }
  );
  throw attachDiagnostics(emptyErr, diagnostics);
}

module.exports = {
  extractReasoningDetailsText,
  extractRawContentAndReasoning,
  cleanModelText,
  extractValidJsonFromText,
  buildCompletionDiagnostics,
  extractOpenRouterCompletion,
};
