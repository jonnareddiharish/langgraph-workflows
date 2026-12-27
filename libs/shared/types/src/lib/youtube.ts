/** A YouTube video ID: 11 characters of letters, digits, `_` and `-`. */
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
]);

/**
 * The video ID from a watch, youtu.be, shorts, live or embed URL, or undefined if the URL
 * is not a YouTube video. A bare ID is not accepted: the API takes URLs.
 */
export function extractYoutubeVideoId(input: string): string | undefined {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return undefined;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return undefined;
  }

  const host = url.hostname.toLowerCase();
  let id: string | null | undefined;
  if (host === 'youtu.be') {
    id = url.pathname.split('/')[1];
  } else if (YOUTUBE_HOSTS.has(host)) {
    const [first, second] = url.pathname.split('/').slice(1);
    if (first === 'watch') {
      id = url.searchParams.get('v');
    } else if (first === 'shorts' || first === 'live' || first === 'embed') {
      id = second;
    }
  }

  return id && VIDEO_ID.test(id) ? id : undefined;
}
