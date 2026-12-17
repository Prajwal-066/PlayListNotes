// Checks that the user pasted a real YouTube playlist link before we bother the server
export function validateYouTubePlaylistUrl(rawUrl) {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return 'Please paste a YouTube playlist link.';
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return 'That does not look like a valid web link.';
  }

  const allowedHosts = new Set([
    'youtube.com',
    'www.youtube.com',
    'm.youtube.com',
    'music.youtube.com',
    'youtu.be',
  ]);

  if (!allowedHosts.has(parsed.hostname.toLowerCase())) {
    return 'Please enter a link from youtube.com or youtu.be.';
  }

  const listId = parsed.searchParams.get('list');
  if (!listId) {
    return 'This link is missing a playlist ID (?list=...). Please paste a playlist URL.';
  }

  return null;
}
