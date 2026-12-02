/**
 * 검색 Enter가 응답 없는 fetch에 영원히 머물지 않게 한다.
 * 시간 안에 끝나면 그 값을 쓰고, 아니면 fallback. 재시도 횟수는 바꾸지 않는다.
 * @template T
 * @param {Promise<T>} promise
 * @param {number} ms
 * @param {T | (() => T)} fallback
 * @returns {Promise<T>}
 */
export function settleWithin(promise, ms, fallback) {
  const limit = Number(ms);
  if (!Number.isFinite(limit) || limit < 0) {
    return Promise.resolve(promise);
  }
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => {
      resolve({ timedOut: true });
    }, limit);
  });
  return Promise.race([
    Promise.resolve(promise).then(
      (value) => ({ timedOut: false, value }),
      (error) => ({ timedOut: false, failed: true, error }),
    ),
    timeout,
  ]).then((result) => {
    if (timer) clearTimeout(timer);
    if (result?.timedOut) {
      console.warn('[search] deadline', limit);
      return typeof fallback === 'function' ? fallback() : fallback;
    }
    if (!result || result.failed) {
      console.warn('[search] settled with error', result?.error?.message || result?.error);
      return typeof fallback === 'function' ? fallback() : fallback;
    }
    return result.value;
  });
}

/** fetch가 끝나지 않을 때 연결을 끊는다. 브라우저·Node 22+. */
export function searchFetchSignal(ms = 8000) {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return AbortSignal.timeout(ms);
  }
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}
