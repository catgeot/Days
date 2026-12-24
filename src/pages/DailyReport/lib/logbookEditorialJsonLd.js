import { editorialLogbookDisclosure, isEditorialLogbookPublished } from '../../../utils/logbookEditorial.js';
import { logbookHeroImageUrl } from '../../../utils/logbookImageSrc.js';
import { editorialBodyPlainText } from '../../../shared/seo/editorialArticleBody.js';
import { resolveLogbookFeedExcerpt } from '../../../utils/logbookDek.js';
import {
  buildEditorialBlogPostingJsonLd,
  buildEditorialSearchDescription,
  buildEditorialSearchKeywords,
} from '../../../shared/seo/editorialSearchMeta.js';
import { resolveLogbookReviewPlaceDisplayName } from '../../../logbookOfficialReviews/logbookReviewPlaceLabel.js';

function mappedPlaceNameFromSlug(placeSlug, locale) {
  const slug = String(placeSlug || '').trim();
  if (!slug) return '';
  const mapped = String(
    resolveLogbookReviewPlaceDisplayName({ place_slug: slug }, locale) || '',
  ).trim();
  if (!mapped) return '';
  const slugFold = slug.toLowerCase();
  const mappedFold = mapped.toLowerCase();
  if (mappedFold === slugFold || mappedFold === slugFold.replace(/-/g, ' ')) return '';
  return mapped;
}

export function editorialPlaceNameFromReport(report) {
  const location = String(report?.location || '').trim();
  if (location) return location;
  const locale = String(report?.locale || 'ko').toLowerCase().startsWith('en') ? 'en' : 'ko';
  return mappedPlaceNameFromSlug(report?.place_slug, locale);
}

export function buildEditorialLogbookJsonLd(report, pageUrl) {
  if (!report || !isEditorialLogbookPublished(report)) return null;

  const headline = String(report.title || '').trim();
  const locale = String(report.locale || 'ko').toLowerCase().startsWith('en') ? 'en' : 'ko';
  const placeName = editorialPlaceNameFromReport(report);
  const description = buildEditorialSearchDescription({
    description: resolveLogbookFeedExcerpt(report, 150) || editorialLogbookDisclosure(report),
    placeName,
  });
  const published = report.published_at || report.date;
  const hero = logbookHeroImageUrl(report.images);

  return buildEditorialBlogPostingJsonLd({
    headline,
    description,
    pageUrl,
    image: hero,
    datePublished: published,
    dateModified: report.updated_at || published,
    inLanguage: locale,
    keywords: buildEditorialSearchKeywords({
      placeName,
      headline,
      locale,
    }),
    articleBody: editorialBodyPlainText(report.content),
  });
}
