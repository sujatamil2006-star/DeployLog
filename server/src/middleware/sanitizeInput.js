/**
 * Recursively strips MongoDB operator keys (starting with '$' or containing '.')
 * from user-supplied request objects to prevent NoSQL operator injection.
 */
function stripDangerousKeys(value) {
  if (Array.isArray(value)) {
    return value.map(stripDangerousKeys);
  }

  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    const cleaned = {};
    for (const [key, nested] of Object.entries(value)) {
      if (key.startsWith('$') || key.includes('.')) {
        continue;
      }
      cleaned[key] = stripDangerousKeys(nested);
    }
    return cleaned;
  }

  return value;
}

function sanitizeInput(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = stripDangerousKeys(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = stripDangerousKeys(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = stripDangerousKeys(req.params);
  }
  next();
}

module.exports = {
  sanitizeInput,
  stripDangerousKeys,
};
