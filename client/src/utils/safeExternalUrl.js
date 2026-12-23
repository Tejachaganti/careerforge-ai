/**
 * Validates that an external link uses an http(s) URL scheme before rendering.
 * Prevents `javascript:`, `data:`, or malformed URI schemes from being rendered in anchor tags.
 *
 * @param {string} rawUrl
 * @returns {string|null}
 */
export function getSafeExternalUrl(rawUrl) {
  if (typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}
