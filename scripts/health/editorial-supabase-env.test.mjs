import assert from 'node:assert/strict';
import test from 'node:test';

test('editorialSupabase — browser Vite env is used for fetchPublishedEditorialIndex', async () => {
  const urlKey = 'VITE_SUPABASE_URL';
  const anonKey = 'VITE_SUPABASE_ANON_KEY';
  const prevUrl = process.env[urlKey];
  const prevAnon = process.env[anonKey];
  const prevHarness = globalThis.__VITE_ENV__;

  delete process.env[urlKey];
  delete process.env[anonKey];
  globalThis.__VITE_ENV__ = {
    [urlKey]: 'https://browser-vite.supabase.co',
    [anonKey]: 'browser-anon-key',
  };

  const mod = await import(`../../src/edge/editorialSupabase.js?browser-env=${Date.now()}`);
  const cfg = mod.getEditorialSupabaseConfig();
  assert.deepEqual(cfg, {
    url: 'https://browser-vite.supabase.co',
    key: 'browser-anon-key',
  });

  let seenUrl = '';
  await mod.fetchPublishedEditorialIndex({
    fetchImpl: async (input) => {
      seenUrl = String(input);
      return new Response(JSON.stringify([{ slug: 'kobe-travelogue', published_at: '2026-01-01' }]), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    },
  });
  assert.ok(seenUrl.startsWith('https://browser-vite.supabase.co/rest/v1/reports'));

  if (prevUrl === undefined) delete process.env[urlKey];
  else process.env[urlKey] = prevUrl;
  if (prevAnon === undefined) delete process.env[anonKey];
  else process.env[anonKey] = prevAnon;
  globalThis.__VITE_ENV__ = prevHarness;
});

test('editorialSupabase — process.env fallback for edge and scripts', async () => {
  const urlKey = 'VITE_SUPABASE_URL';
  const anonKey = 'VITE_SUPABASE_ANON_KEY';
  const prevUrl = process.env[urlKey];
  const prevAnon = process.env[anonKey];
  const prevHarness = globalThis.__VITE_ENV__;

  delete globalThis.__VITE_ENV__;
  process.env[urlKey] = 'https://edge-process.supabase.co';
  process.env[anonKey] = 'edge-anon-key';

  const mod = await import(`../../src/edge/editorialSupabase.js?process-env=${Date.now()}`);
  assert.deepEqual(mod.getEditorialSupabaseConfig(), {
    url: 'https://edge-process.supabase.co',
    key: 'edge-anon-key',
  });

  if (prevUrl === undefined) delete process.env[urlKey];
  else process.env[urlKey] = prevUrl;
  if (prevAnon === undefined) delete process.env[anonKey];
  else process.env[anonKey] = prevAnon;
  globalThis.__VITE_ENV__ = prevHarness;
});