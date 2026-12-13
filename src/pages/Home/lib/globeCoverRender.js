/**
 * A half-screen (or larger) cover hides the globe: stop idle-spin frames and
 * Mapbox/Three ticks. The summary place card is not a cover. Resume paints
 * again so the canvas is not left black.
 */

export function armGlobeIdleSpin({
  paused = false,
  requestFrame,
  cancelFrame,
  setTimer,
  clearTimer,
  heartbeatMs = 200,
  onFrame,
  onHeartbeat,
} = {}) {
  if (paused || typeof requestFrame !== 'function') {
    return {
      scheduledFrames: 0,
      stop() {},
    };
  }

  let scheduledFrames = 0;
  let frameId = 0;
  let timerId = 0;
  let stopped = false;

  const schedule = () => {
    frameId = requestFrame(step);
    scheduledFrames += 1;
  };

  function step() {
    if (stopped) return;
    onFrame?.();
    schedule();
  }

  schedule();
  if (typeof onHeartbeat === 'function' && typeof setTimer === 'function') {
    timerId = setTimer(() => {
      if (stopped) return;
      onHeartbeat();
    }, heartbeatMs);
  }

  return {
    get scheduledFrames() {
      return scheduledFrames;
    },
    stop() {
      stopped = true;
      if (frameId && typeof cancelFrame === 'function') cancelFrame(frameId);
      frameId = 0;
      if (timerId && typeof clearTimer === 'function') clearTimer(timerId);
      timerId = 0;
    },
  };
}

/** Drop Mapbox WebGL frames while the place card covers the globe. */
export function suspendMapboxRenderLoop(map) {
  if (!map || map._removed || map.__gateoRenderSuspend) return false;
  try {
    map.stop?.();
  } catch {
    // A map torn down mid-cover throws. The loop is already gone.
  }
  if (map._frame && typeof map._frame.cancel === 'function') {
    try {
      map._frame.cancel();
    } catch {
      // cancelAnimationFrame on an already-fired frame is a no-op.
    }
    map._frame = null;
  }
  const original = typeof map._triggerFrame === 'function' ? map._triggerFrame : null;
  map.__gateoRenderSuspend = { original };
  if (original) {
    map._triggerFrame = function gateoCoveredTriggerFrame() {};
  }
  return true;
}

/** Restore Mapbox frames and paint once so the globe is not a blank canvas. */
export function resumeMapboxRenderLoop(map) {
  if (!map || map._removed || !map.__gateoRenderSuspend) return false;
  const { original } = map.__gateoRenderSuspend;
  map.__gateoRenderSuspend = null;
  if (original) map._triggerFrame = original;
  try {
    map.resize?.();
  } catch {
    // resize throws if the container was removed with the route.
  }
  try {
    map.triggerRepaint?.();
  } catch {
    // triggerRepaint throws after style teardown.
  }
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => {
      if (!map || map._removed || map.__gateoRenderSuspend) return;
      try {
        map.triggerRepaint?.();
      } catch {
        // The map can unmount before the follow-up frame.
      }
    });
  }
  return true;
}

/** Legacy react-globe.gl / Three.js loop. pauseAnimation cancels its rAF. */
export function syncLegacyGlobeRenderLoop(globe, paused) {
  if (!globe) return;
  if (paused) {
    try {
      const controls = globe.controls?.();
      if (controls) controls.autoRotate = false;
    } catch {
      // Controls are missing until the Globe canvas mounts.
    }
    globe.pauseAnimation?.();
    return;
  }
  globe.resumeAnimation?.();
}
