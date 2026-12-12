import assert from 'node:assert/strict';
import test from 'node:test';
import {
  armGlobeIdleSpin,
  resumeMapboxRenderLoop,
  suspendMapboxRenderLoop,
  syncLegacyGlobeRenderLoop,
} from '../../src/pages/Home/lib/globeCoverRender.js';

test('covered globe schedules zero animation frames and resumes the chain', () => {
  let scheduled = 0;
  const covered = armGlobeIdleSpin({
    paused: true,
    requestFrame() {
      scheduled += 1;
      return 1;
    },
    cancelFrame() {},
    onFrame() {},
  });
  assert.equal(scheduled, 0);
  assert.equal(covered.scheduledFrames, 0);

  const queued = [];
  let liveScheduled = 0;
  const heartbeats = [];
  const live = armGlobeIdleSpin({
    paused: false,
    requestFrame(fn) {
      liveScheduled += 1;
      queued.push(fn);
      return liveScheduled;
    },
    cancelFrame() {},
    setTimer(fn) {
      heartbeats.push(fn);
      return 9;
    },
    clearTimer() {},
    onFrame() {},
    onHeartbeat() {},
  });
  assert.equal(liveScheduled, 1);
  assert.equal(live.scheduledFrames, 1);
  live.stop();
  queued[0]();
  heartbeats[0]?.();
  assert.equal(liveScheduled, 1);
});

test('Mapbox render loop is silent while covered and paints on resume', () => {
  let renders = 0;
  let cancelled = 0;
  let resized = 0;
  const map = {
    _frame: { cancel() { cancelled += 1; } },
    _triggerFrame() {
      renders += 1;
    },
    triggerRepaint() {
      this._triggerFrame(true);
    },
    stop() {},
    resize() {
      resized += 1;
    },
  };

  assert.equal(suspendMapboxRenderLoop(map), true);
  map.triggerRepaint();
  assert.equal(renders, 0);
  assert.equal(cancelled, 1);
  assert.equal(map._frame, null);

  assert.equal(resumeMapboxRenderLoop(map), true);
  assert.equal(resized, 1);
  assert.equal(renders, 1);
  map.triggerRepaint();
  assert.equal(renders, 2);
  assert.equal(resumeMapboxRenderLoop(map), false);
});

test('legacy Three.js globe pauses and resumes its animation loop', () => {
  const calls = [];
  const globe = {
    controls() {
      return {
        set autoRotate(value) {
          calls.push(`autoRotate:${value}`);
        },
      };
    },
    pauseAnimation() {
      calls.push('pause');
    },
    resumeAnimation() {
      calls.push('resume');
    },
  };
  syncLegacyGlobeRenderLoop(globe, true);
  assert.deepEqual(calls, ['autoRotate:false', 'pause']);
  syncLegacyGlobeRenderLoop(globe, false);
  assert.deepEqual(calls, ['autoRotate:false', 'pause', 'resume']);
});
