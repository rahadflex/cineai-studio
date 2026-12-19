/**
 * Lightweight i18n resolver and key-parity checker for CineAI Studio.
 */

export function flattenKeys(obj, prefix = '') {
  const keys = [];
  for (const [k, v] of Object.entries(obj || {})) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenKeys(v, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

export function getTranslation(bundle, key, fallbackBundle = null) {
  const resolve = (source) => {
    if (!source) return undefined;
    return key.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), source);
  };
  const primary = resolve(bundle);
  if (typeof primary === 'string') return primary;
  const fallback = resolve(fallbackBundle);
  if (typeof fallback === 'string') return fallback;
  return key;
}

export function checkLocaleParity(baseBundle, targetBundle) {
  const baseKeys = new Set(flattenKeys(baseBundle));
  const targetKeys = new Set(flattenKeys(targetBundle));
  const missingInTarget = [...baseKeys].filter((k) => !targetKeys.has(k));
  const extraInTarget = [...targetKeys].filter((k) => !baseKeys.has(k));
  return {
    ok: missingInTarget.length === 0 && extraInTarget.length === 0,
    missingInTarget,
    extraInTarget
  };
}
