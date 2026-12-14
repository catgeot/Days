export const YOUTUBE_POST_MESSAGE_TARGET = 'https://www.youtube.com';

export const YOUTUBE_ALLOWED_MESSAGE_ORIGINS = new Set([
  'https://www.youtube.com',
  'https://www.youtube-nocookie.com',
]);

export const YOUTUBE_UNPLAYABLE_ERROR_CODES = new Set([2, 5, 100, 101, 150, 153]);

export function postYoutubePlayerCommand(contentWindow, func, args = []) {
  if (!contentWindow) return;
  contentWindow.postMessage(
    JSON.stringify({ event: 'command', func, args }),
    YOUTUBE_POST_MESSAGE_TARGET,
  );
}
