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
 * One in-flight /version.json read per document, shared with the inline script.
 * `force` is a later resume (bfcache or visible again), not the first paint.
 * @param {Window | null | undefined} win
 * @param {{
 *   force?: boolean,
 *   fetchImpl?: (url: string, init?: RequestInit) => Promise<{ ok?: boolean, json?: () => Promise<unknown> }>,
 *   documentBuildId: string,
 *   now?: () => number,
 * }} opts
 * @returns {Promise<string>}
 */
export function loadSharedRemoteBuildId(win, opts) {
  const force = Boolean(opts.force);
  const finish = (id) => {
    const remote = normalizeBuildId(id);
    if (win) {
      win.__gateoRemoteBuildId = remote;
      win.__gateoVersionState = remote ? 'ready' : 'error';
    }
    return remote;
  };
  const start = () => {
    if (win) win.__gateoVersionState = 'pending';
    const run = fetchRemoteBuildId(
      opts.fetchImpl,
      versionJsonUrl(opts.documentBuildId, opts.now?.() ?? Date.now()),
    ).then(finish, () => finish(''));
    if (win) win.__gateoVersionCheck = run;
    return run;
  };
  if (win && force) {
    if (win.__gateoVersionForce) return win.__gateoVersionForce;
    const run = start();
    win.__gateoVersionForce = run.finally(() => {
      if (win.__gateoVersionForce === run) win.__gateoVersionForce = null;
    });
    win.__gateoVersionCheck = win.__gateoVersionForce;
    return win.__gateoVersionForce;
  }
  if (win && !force) {
    if (win.__gateoVersionState === 'ready' || win.__gateoVersionState === 'error') {
      return Promise.resolve(normalizeBuildId(win.__gateoRemoteBuildId));
    }
    if (win.__gateoVersionCheck) return win.__gateoVersionCheck;
  }
  return start();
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
 *   fresh?: boolean,
 *   sharedWindow?: Window | null,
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
      : await loadSharedRemoteBuildId(opts.sharedWindow, {
        force: Boolean(opts.fresh),
        fetchImpl: opts.fetchImpl,
        documentBuildId: local,
        now: opts.now,
      });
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
function asId(value){
  if(typeof value==='number'&&isFinite(value))return String(value);
  if(typeof value==='string')return value.trim();
  return '';
}
function localId(){
  var meta=document.querySelector('meta[name="gateo-build-id"]');
  return meta&&meta.content?asId(meta.content):'';
}
function remember(remote, failed){
  window.__gateoRemoteBuildId=failed?'':remote;
  window.__gateoVersionState=failed?'error':'ready';
  return failed?'':remote;
}
function begin(force){
  if(force){
    if(window.__gateoVersionForce)return window.__gateoVersionForce;
  }else if(window.__gateoVersionState==='ready'||window.__gateoVersionState==='error'){
    return Promise.resolve(window.__gateoRemoteBuildId||'');
  }else if(window.__gateoVersionCheck){
    return window.__gateoVersionCheck;
  }
  var local=localId();
  window.__gateoVersionState='pending';
  var run=fetch('/version.json?ts='+Date.now()+'&embedded='+encodeURIComponent(local),{cache:'no-store'}).then(function(res){
    if(!res||!res.ok)throw new Error('status');
    return res.json();
  }).then(function(data){
    return remember(asId(data&&data.buildId),!asId(data&&data.buildId));
  }).catch(function(){
    return remember('',true);
  });
  window.__gateoVersionCheck=run;
  if(force){
    window.__gateoVersionForce=run.then(function(id){
      window.__gateoVersionForce=null;
      return id;
    },function(){
      window.__gateoVersionForce=null;
      return '';
    });
    window.__gateoVersionCheck=window.__gateoVersionForce;
    return window.__gateoVersionForce;
  }
  return run;
}
function maybe(force){
  var local=localId();
  if(!local)return;
  var storage;
  try{storage=sessionStorage;}catch(e){return;}
  var guard=PREFIX+local;
  try{if(storage.getItem(guard)==='1')return;}catch(e){return;}
  begin(force).then(function(remote){
    try{if(storage.getItem(guard)==='1')return;}catch(e){return;}
    if(!remote||remote===local)return;
    try{
      storage.setItem(guard,'1');
      if(storage.getItem(guard)!=='1')return;
    }catch(e){return;}
    location.reload();
  });
}
function showNotice(){
  if(window.__GATEO_APP_BOOTED__)return;
  if(document.getElementById('gateo-stale-bundle-fallback'))return;
  var root=document.body||document.documentElement;
  if(!root)return;
  var wrap=document.createElement('div');
  wrap.id='gateo-stale-bundle-fallback';
  wrap.setAttribute('role','dialog');
  wrap.style.cssText='position:fixed;top:16px;left:0;right:0;z-index:2147483646;display:flex;justify-content:center;padding:0 16px;pointer-events:none;';
  var card=document.createElement('div');
  card.setAttribute('data-site-update-notice','');
  card.style.cssText='pointer-events:auto;width:100%;max-width:28rem;border-radius:24px;background:#020617;color:#fff;border:1px solid rgba(191,219,254,.25);padding:16px 20px;font-family:system-ui,-apple-system,sans-serif;text-align:left;box-shadow:0 20px 56px rgba(0,0,0,.72);';
  var title=document.createElement('p');
  title.id='site-update-notice-title';
  title.textContent='사이트가 업데이트됐어요';
  title.style.cssText='margin:0;font-size:16px;font-weight:700;line-height:1.4;color:#fff;';
  var body=document.createElement('p');
  body.textContent='새로고침하면 최신 기능을 사용할 수 있어요.';
  body.style.cssText='margin:8px 0 0;font-size:14px;line-height:1.5;color:#cbd5e1;';
  var btn=document.createElement('button');
  btn.id='gateo-stale-bundle-fallback-btn';
  btn.type='button';
  btn.textContent='새로고침';
  btn.style.cssText='margin-top:16px;box-sizing:border-box;min-height:44px;min-width:44px;padding:0 20px;border:0;border-radius:12px;background:#2563eb;color:#fff;font-size:14px;font-weight:600;';
  btn.addEventListener('click',function(){location.reload();});
  card.appendChild(title);
  card.appendChild(body);
  card.appendChild(btn);
  wrap.appendChild(card);
  root.appendChild(wrap);
}
function shouldNotice(local){
  var storage;
  try{storage=sessionStorage;}catch(e){storage=null;}
  var guard=Boolean(local&&storage&&storage.getItem(PREFIX+local)==='1');
  var remote=window.__gateoRemoteBuildId||'';
  var failed=window.__gateoVersionState==='error'||!remote;
  var newer=Boolean(remote&&local&&remote!==local);
  if(newer&&!guard)return false;
  return guard||remote===local||failed;
}
function onAssetFail(){
  if(window.__GATEO_APP_BOOTED__)return;
  var local=localId();
  var paint=function(){if(shouldNotice(local))showNotice();};
  if(window.__gateoVersionState==='pending'&&window.__gateoVersionCheck&&window.__gateoVersionCheck.then){
    window.__gateoVersionCheck.then(paint,paint);
    return;
  }
  paint();
}
function isAssetScript(target){
  if(!target||target.tagName!=='SCRIPT')return false;
  var src=target.src||(target.getAttribute&&target.getAttribute('src'))||'';
  return src.indexOf('/assets/')!==-1&&/\\.js(\\?|#|$)/.test(src);
}
function isAssetModuleMessage(message){
  if(!message||message.indexOf('/assets/')===-1)return false;
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(message);
}
window.addEventListener('error',function(event){
  if(isAssetScript(event&&event.target))onAssetFail();
},true);
window.addEventListener('unhandledrejection',function(event){
  var reason=event&&event.reason;
  var message=reason&&reason.message?reason.message:String(reason||'');
  if(isAssetModuleMessage(message))onAssetFail();
});
maybe(false);
document.addEventListener('visibilitychange',function(){
  if(document.visibilityState==='visible')maybe(true);
});
window.addEventListener('pageshow',function(event){
  if(event&&event.persisted)maybe(true);
});
})();`;
}
