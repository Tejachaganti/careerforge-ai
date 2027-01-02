"use strict";

const COLORS = Object.freeze({
  reset: "\u001b[0m",
  gray: "\u001b[90m",
  cyan: "\u001b[36m",
  yellow: "\u001b[33m",
  red: "\u001b[31m",
  magenta: "\u001b[35m",
});
const LEVELS = Object.freeze({ info: "INFO", warn: "WARN", error: "ERROR", debug: "DEBUG" });

function serialize(value) {
  if (value instanceof Error) return value.stack || value.message;
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value);
  } catch (_) {
    return String(value);
  }
}

function write(level, color, message, context) {
  const timestamp = new Date().toISOString();
  const suffix = context === undefined ? "" : ` ${serialize(context)}`;
  const output = `${COLORS.gray}${timestamp}${COLORS.reset} ${color}[AI][${LEVELS[level]}]${COLORS.reset} ${serialize(message)}${suffix}`;
  const method = level === "error" ? "error" : level === "warn" ? "warn" : "log";
  console[method](output);
}

const logger = Object.freeze({
  info(message, context) { write("info", COLORS.cyan, message, context); },
  warn(message, context) { write("warn", COLORS.yellow, message, context); },
  error(message, context) { write("error", COLORS.red, message, context); },
  debug(message, context) {
    if (process.env.AI_LOG_LEVEL === "debug") write("debug", COLORS.magenta, message, context);
  },
});

module.exports = logger;
