// HTML-encode untrusted text before interpolating into HTML email bodies to
// prevent HTML/script injection (CWE-79). Coerces non-strings to string.
// Shared by sendProjectBlueprint and sendBetaReport.
export function escapeHtml(input) {
  if (input === null || input === undefined) return '';
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}