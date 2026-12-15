import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { postYoutubePlayerCommand } from '../../src/utils/youtubePlayerMessaging.js';

test('postYoutubePlayerCommand sends pauseVideo to the iframe', () => {
  const posted = [];
  const fakeWindow = {
    postMessage(body, target) {
      posted.push({ body, target });
    },
  };
  postYoutubePlayerCommand(fakeWindow, 'pauseVideo');
  assert.equal(posted.length, 1);
  assert.equal(posted[0].target, 'https://www.youtube.com');
  const payload = JSON.parse(posted[0].body);
  assert.deepEqual(payload, { event: 'command', func: 'pauseVideo', args: [] });
});

test('PlaceMediaPanel keeps YouTube mounted hidden but pauses via isVideoPanelActive', () => {
  const panel = readFileSync('src/components/PlaceCard/panels/PlaceMediaPanel.jsx', 'utf8');
  assert.match(panel, /mediaMode === 'VIDEO' \? 'block' : 'hidden'/);
  assert.match(panel, /isVideoPanelActive=\{mediaMode === 'VIDEO'\}/);
});

test('YouTubePlayerView stops playback when the video tab is inactive', () => {
  const view = readFileSync('src/components/PlaceCard/views/YouTubePlayerView.jsx', 'utf8');
  assert.match(view, /isVideoPanelActive/);
  assert.match(view, /stopActivePlayback/);
  assert.match(view, /postYoutubePlayerCommand/);
  assert.match(view, /data-place-youtube-playing/);
  assert.match(view, /pauseVideo:/);
});