/**
 * Normalize a Department Head's name for grouping and matching across departments.
 * Strips title prefixes (Mrs., Mr., Ms., Dr. with any dots/spaces), collapses whitespace, and lowercases.
 * Example: "Mr.Manju" -> "manju", "Mr. . Manju" -> "manju", "Mr. Manju" -> "manju", "Mrs. Pavithra" -> "pavithra"
 */
export function normalizeSupervisorKey(name) {
  return String(name || '')
    .trim()
    .replace(/^(mrs|mr|ms|dr)(?=[\s.])[\s.]*/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Format a Department Head's display name cleanly (e.g., "Mr.Manju" -> "Mr. Manju", "Mr. . Manju" -> "Mr. Manju").
 */
export function formatSupervisorName(name) {
  return String(name || '')
    .trim()
    .replace(/^(mrs|mr|ms|dr)(?=[\s.])[\s.]*/i, (_, title) => `${title.charAt(0).toUpperCase()}${title.slice(1).toLowerCase()}. `)
    .replace(/\s+/g, ' ')
    .trim();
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
