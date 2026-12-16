export const STALE_TAB_RELOAD_GUARD_PREFIX = 'gateo:stale-tab-reload:';
export const STALE_TAB_RELOAD_LOCK_KEY = 'gateo:stale-tab-reload-lock';

/** Per document build. A later deploy uses a new id and can reload again. */
export function staleTabReloadGuardKey(buildId) {
  return `${STALE_TAB_RELOAD_GUARD_PREFIX}${buildId}`;
}

export function normalizeBuildId(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'string') return value.trim();
  return '';
}

/** @param {Document | null | undefined} doc */
export function readDocumentBuildId(doc) {
  if (!doc || typeof doc.querySelector !== 'function') return '';
  const meta = doc.querySelector('meta[name="gateo-build-id"]');
  if (!meta) return '';
  const raw = typeof meta.getAttribute === 'function' ? meta.getAttribute('content') : meta.content;
  return normalizeBuildId(raw);
}

/**
 * @param {Storage} storage
 * @param {string} documentBuildId
 * @param {string} remoteBuildId
 * @returns {'reload' | 'skip' | 'unknown'}
 */
export function decideStaleTabVersionReload(storage, documentBuildId, remoteBuildId) {
  const local = normalizeBuildId(documentBuildId);
  const remote = normalizeBuildId(remoteBuildId);
  if (!local || !remote) return 'unknown';
  if (local === remote) return 'skip';
  try {
    if (storage.getItem(staleTabReloadGuardKey(local)) === '1') return 'skip';
  } catch {
    return 'unknown';
  }
  return 'reload';
}

/** @param {Storage} storage @param {string} documentBuildId */
export function claimStaleTabReload(storage, documentBuildId) {
  const key = staleTabReloadGuardKey(documentBuildId);
  try {
    storage.setItem(key, '1');
    return storage.getItem(key) === '1';
  } catch {
    return false;
  }
}

/** @param {Storage} storage */
export function tryBeginStaleTabVersionCheck(storage) {
  try {
    if (storage.getItem(STALE_TAB_RELOAD_LOCK_KEY) === '1') return false;
    storage.setItem(STALE_TAB_RELOAD_LOCK_KEY, '1');
    return storage.getItem(STALE_TAB_RELOAD_LOCK_KEY) === '1';
  } catch {
    return false;
  }
}

/** @param {Storage} storage */
export function endStaleTabVersionCheck(storage) {
  try {
    storage.removeItem(STALE_TAB_RELOAD_LOCK_KEY);
  } catch {
    /* quota */
  }
}

/** @param {string} documentBuildId @param {number} [now] */
export function versionJsonUrl(documentBuildId, now = Date.now()) {
  const params = new URLSearchParams();
  params.set('ts', String(now));
  const local = normalizeBuildId(documentBuildId);
  if (local) params.set('embedded', local);
  return `/version.json?${params.toString()}`;
}

/**
 * @param {(url: string, init?: RequestInit) => Promise<{ ok?: boolean, json?: () => Promise<unknown> }>} fetchImpl
 * @param {string} url
 */
export async function fetchRemoteBuildId(fetchImpl, url) {
  try {
    const res = await fetchImpl(url, { cache: 'no-store' });
    if (!res?.ok || typeof res.json !== 'function') return '';
    const data = await res.json();
    return normalizeBuildId(data && typeof data === 'object' ? data.buildId : '');
  } catch {
    return '';
  }
}

/**
 * One reload per document build id. A failed or same-version check does not stick.
 * @param {{
 *   storage: Storage,
 *   documentBuildId: string,
 *   remoteBuildId?: string,
 *   fetchImpl?: (url: string, init?: RequestInit) => Promise<{ ok?: boolean, json?: () => Promise<unknown> }>,
 *   reload?: () => void,
 *   now?: () => number,
 * }} opts
 * @returns {Promise<'reload' | 'skip' | 'unknown'>}
 */
export async function maybeReloadForNewBuild(opts) {
  const storage = opts.storage;
  const local = normalizeBuildId(opts.documentBuildId);
  if (!local || !storage) return 'unknown';
  try {
    if (storage.getItem(staleTabReloadGuardKey(local)) === '1') return 'skip';
  } catch {
    return 'unknown';
  }
  if (!tryBeginStaleTabVersionCheck(storage)) return 'skip';
  try {
    const remote = opts.remoteBuildId != null
      ? normalizeBuildId(opts.remoteBuildId)
      : await fetchRemoteBuildId(
        opts.fetchImpl,
        versionJsonUrl(local, opts.now?.() ?? Date.now()),
      );
    const decision = decideStaleTabVersionReload(storage, local, remote);
    if (decision !== 'reload') return decision;
    if (!claimStaleTabReload(storage, local)) return 'unknown';
    (opts.reload ?? (() => {}))();
    return 'reload';
  } finally {
    endStaleTabVersionCheck(storage);
  }
}

/**
 * Runs from index.html itself, so a stale document still checks version.json
 * when the hashed recovery chunk 404s. Same guard keys as maybeReloadForNewBuild.
 */
export function staleTabVersionReloadBootstrapSource() {
  return `(function(){
var PREFIX=${JSON.stringify(STALE_TAB_RELOAD_GUARD_PREFIX)};
var LOCK=${JSON.stringify(STALE_TAB_RELOAD_LOCK_KEY)};
function asId(value){
  if(typeof value==='number'&&isFinite(value))return String(value);
  if(typeof value==='string')return value.trim();
  return '';
}
function localId(){
  var meta=document.querySelector('meta[name="gateo-build-id"]');
  return meta&&meta.content?asId(meta.content):'';
}
function maybe(){
  var local=localId();
  if(!local)return;
  var storage;
  try{storage=sessionStorage;}catch(e){return;}
  var guard=PREFIX+local;
  try{
    if(storage.getItem(guard)==='1')return;
    if(storage.getItem(LOCK)==='1')return;
    storage.setItem(LOCK,'1');
  }catch(e){return;}
  var url='/version.json?ts='+Date.now()+'&embedded='+encodeURIComponent(local);
  fetch(url,{cache:'no-store'}).then(function(res){
    if(!res||!res.ok)throw new Error('status');
    return res.json();
  }).then(function(data){
    var remote=asId(data&&data.buildId);
    if(!remote||remote===local)return;
    storage.setItem(guard,'1');
    if(storage.getItem(guard)!=='1')return;
    location.reload();
  }).catch(function(){}).then(function(){
    try{storage.removeItem(LOCK);}catch(e){}
  });
}
maybe();
document.addEventListener('visibilitychange',function(){
  if(document.visibilityState==='visible')maybe();
});
window.addEventListener('pageshow',function(){maybe();});
})();`;
}
