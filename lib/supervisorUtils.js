/**
 * Normalize a Department Head's name for grouping and matching across departments.
 * Strips title prefixes (Mr., Mrs., Ms., Dr. with or without space), collapses whitespace, and lowercases.
 * Example: "Mr.Manju" -> "manju", "Mr. Manju" -> "manju"
 */
export function normalizeSupervisorKey(name) {
  return String(name || '')
    .trim()
    .replace(/^(mr|mrs|ms|dr)\.?\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Format a Department Head's display name cleanly (e.g., "Mr.Manju" -> "Mr. Manju").
 */
export function formatSupervisorName(name) {
  return String(name || '')
    .trim()
    .replace(/^(mr|mrs|ms|dr)\.?(\S)/i, '$1. $2')
    .replace(/\s+/g, ' ');
}

/**
 * Check whether two Department Head names refer to the same person.
 */
export function isSameSupervisor(nameA, nameB) {
  const keyA = normalizeSupervisorKey(nameA);
  const keyB = normalizeSupervisorKey(nameB);
  if (!keyA || !keyB) return false;
  return keyA === keyB;
}

/**
 * Format and deduplicate a department's supervisors array.
 */
export function deduplicateSupervisors(list = []) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const result = [];
  for (const item of list) {
    const formatted = formatSupervisorName(item?.name || '');
    const key = normalizeSupervisorKey(formatted);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push({ name: formatted });
  }
  return result;
}
