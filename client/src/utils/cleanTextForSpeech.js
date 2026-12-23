/**
 * Normalize text before browser speech synthesis.
 * Removes code, links, markdown, and keeps a short spoken summary.
 */
export function cleanTextForSpeech(rawText) {
  if (!rawText || typeof rawText !== "string") return "";
  let text = rawText;
  text = text.replace(/```[\s\S]*?```/g, "");
  text = text.replace(/`([^`]+)`/g, "$1");
  text = text.replace(/https?:\/\/\S+/g, "");
  text = text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  text = text.replace(/^#+\s+/gm, "");
  text = text.replace(/[*_]{1,3}([^*_]+)[*_]{1,3}/g, "$1");
  text = text.replace(/^[\s>*-]+/gm, "");
  text = text.replace(/\s+/g, " ").trim();

  const sentences = text.match(/[^.!?]+[.!?]+/g);
  if (sentences && sentences.length > 0) {
    const firstTwo = sentences.slice(0, 2).join(" ").trim();
    if (firstTwo.length > 0 && firstTwo.length <= 260) return firstTwo;
  }

  return text.length > 240 ? `${text.slice(0, 240).trim()}...` : text;
}
