// Formats an ISO timestamp into a short, readable date for playlist cards and notes
export function formatDate(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';

  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

// Turns a title into a safe filename so downloading notes never breaks on special characters
export function sanitizeFilename(name) {
  const cleaned = (name || 'notes')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return cleaned || 'notes';
}
