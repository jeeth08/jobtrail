/**
 * Escapes characters that have special meaning in a regular expression,
 * so user search text like "C++" or "(remote)" is matched literally
 * instead of crashing the query or being interpreted as a pattern.
 */
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = escapeRegex;
