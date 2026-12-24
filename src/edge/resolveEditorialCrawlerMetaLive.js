import crawlerEditorialMeta from './crawlerEditorialMeta.generated.js';
import { buildEditorialCrawlerMetaLiveBundle } from './editorialCrawlerMetaLive.js';
import { fetchPublishedEditorialBySlug } from './editorialSupabase.js';
import { finalizeEditorialCrawlerMeta } from './resolveCrawlerMeta.js';

/**
 * Build-time bundle first; else live Supabase read for newly published posts.
 *
 * @param {string} slug
 * @param {'ko'|'en'} [locale]
 * @param {{ timeoutMs?: number, fetchImpl?: typeof fetch, row?: object }} [options]
 */
export async function resolveEditorialCrawlerMetaLive(slug, locale = 'ko', options = {}) {
  const loc = locale === 'en' ? 'en' : 'ko';
  const bundled = crawlerEditorialMeta?.[slug]?.[loc];
  if (bundled) {
    const articleBody =
      bundled.articleBody || crawlerEditorialMeta?.[slug]?.ko?.articleBody || '';
    return finalizeEditorialCrawlerMeta({ ...bundled, articleBody }, loc);
  }

  const row = options.row || (await fetchPublishedEditorialBySlug(slug, options));
  if (!row) return null;

  const bundle = buildEditorialCrawlerMetaLiveBundle(row);
  return finalizeEditorialCrawlerMeta(bundle[loc], loc);
}
