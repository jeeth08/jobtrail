/**
 * Returns a new object with only the listed keys that exist on `source`.
 * Used to whitelist request-body fields so clients can't set _id, createdAt, etc.
 */
function pick(source, keys) {
  const result = {};
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(source, key)) {
      result[key] = source[key];
    }
  }
  return result;
}

module.exports = pick;
