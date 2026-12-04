const TIMED_YOUTUBE_LINK = /^(https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11})&t=(\d{1,7})s(?=\r?\n|$)/;

export function readTimedYouTubeSource(content: string) {
  const match = content.match(TIMED_YOUTUBE_LINK);
  if (!match) return undefined;
  return { source: match[1], sourceUrl: match[0], startSeconds: Number(match[2]) };
}
