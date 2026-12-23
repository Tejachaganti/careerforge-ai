/** Produce a unique-enough ID for conversational messages at event time. */
export function createMessageId(prefix) {
  return `${prefix}-${Date.now()}`;
}
