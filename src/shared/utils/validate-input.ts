/**
 * Validates that string fields in a request payload do not exceed configured max lengths.
 * Returns a human-readable validation error message, or null when valid.
 */
export function validateFieldLengths(
  payload: Record<string, unknown>,
  limits: Record<string, number>
): string | null {
  for (const [field, maxLen] of Object.entries(limits)) {
    const value = payload[field];
    if (typeof value === "string" && value.length > maxLen) {
      return `Field "${field}" exceeds maximum allowed length of ${maxLen} characters.`;
    }
  }
  return null;
}
