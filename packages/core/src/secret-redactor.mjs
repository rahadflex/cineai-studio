/**
 * Shared secret redaction helper for logs, errors, and diagnostic payloads.
 */

export function redactSecrets(input) {
  return String(input ?? '')
    .replace(/(sk-[A-Za-z0-9_-]{10,})/g, '[REDACTED_KEY]')
    .replace(/(AIza[0-9A-Za-z\-_]{16,})/g, '[REDACTED_KEY]')
    .replace(/(xi-[A-Za-z0-9_-]{10,})/g, '[REDACTED_KEY]')
    .replace(/(Bearer\s+)[A-Za-z0-9\-._~+/]+=*/gi, '$1[REDACTED_TOKEN]')
    .replace(/(api[_-]?key\s*[:=]\s*)['"]?[^\s'"]+['"]?/gi, '$1[REDACTED]')
    .replace(/(password\s*[:=]\s*)['"]?[^\s'"]+['"]?/gi, '$1[REDACTED]');
}
