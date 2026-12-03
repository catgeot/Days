#!/usr/bin/env node
/**
 * Production dist must not contain the Vite env name VITE_VERCEL_GIT_COMMIT_MESSAGE
 * or a non-trivial commit message from that var / VERCEL_GIT_COMMIT_MESSAGE.
 * Dynamic import.meta.env access inlines the whole env object, which ships the message.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const COMMIT_MESSAGE_ENV_NAME = 'VITE_VERCEL_GIT_COMMIT_MESSAGE';
const VALUE_ENV_KEYS = [COMMIT_MESSAGE_ENV_NAME, 'VERCEL_GIT_COMMIT_MESSAGE'];
const MIN_VALUE_LENGTH = 8;

/** @param {NodeJS.ProcessEnv} [env] */
export function commitMessageValueNeedles(env = process.env) {
  const needles = [];
  for (const key of VALUE_ENV_KEYS) {
    const value = env[key];
    if (typeof value !== 'string') continue;
    const trimmed = value.trim();
    if (trimmed.length < MIN_VALUE_LENGTH) continue;
    needles.push({ key, value: trimmed });
  }
  return needles;
}

/**
 * @param {{ name: string, content: string }[]} files
 * @param {NodeJS.ProcessEnv} [env]
 */
export function findInlinedCommitMessageHits(files, env = process.env) {
  const hits = [];
  const valueNeedles = commitMessageValueNeedles(env);
  for (const { name, content } of files) {
    if (content.includes(COMMIT_MESSAGE_ENV_NAME)) {
      hits.push({ file: name, kind: 'name' });
    }
    for (const { key, value } of valueNeedles) {
      if (content.includes(value)) {
        hits.push({ file: name, kind: 'value', key, length: value.length });
      }
    }
  }
  return hits;
}

export function readDistAssetJs(assetsDir) {
  if (!existsSync(assetsDir)) return null;
  const files = [];
  for (const name of readdirSync(assetsDir)) {
    if (!name.endsWith('.js')) continue;
    files.push({ name, content: readFileSync(join(assetsDir, name), 'utf8') });
  }
  return files;
}

function isDirectRun() {
  const entry = process.argv[1];
  if (!entry) return false;
  return import.meta.url === pathToFileURL(resolve(entry)).href;
}

function main() {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const assetsDir = join(root, 'dist/assets');
  const files = readDistAssetJs(assetsDir);
  if (!files) {
    console.error('FAIL  dist/assets missing — run vite build first');
    process.exit(1);
  }
  const hits = findInlinedCommitMessageHits(files);
  if (hits.length > 0) {
    console.error('FAIL  inlined Vercel git commit message in dist/assets:');
    for (const hit of hits) {
      if (hit.kind === 'name') {
        console.error(`  ${hit.file}: env name ${COMMIT_MESSAGE_ENV_NAME}`);
      } else {
        console.error(`  ${hit.file}: inlined ${hit.key} value (length ${hit.length})`);
      }
    }
    process.exit(1);
  }
  console.log(`OK  ${COMMIT_MESSAGE_ENV_NAME} absent from dist/assets`);
}

if (isDirectRun()) main();
