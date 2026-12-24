import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatLogbookDisplayDate } from '../../../utils/logbookDisplayDate';
import { trackEvent } from '../../../shared/analytics/trackEvent.js';
import {
  buildPlaceReviewKeyLinesByPlace,
  formatGateoReviewerBadge,
  normalizePersonaLabel,
} from '../../../utils/placeReviewEditorial';
import { getCollapsedPreviewText } from '../../../utils/placeReviewContentBlocks.js';
import { stripReviewInlineMarkdown } from '../../../utils/reviewInlineMarkdown.js';
import { buildPlaceReviewsHref } from '../../../utils/placeReviewFocus.js';
import { resolveLogbookReviewPlaceDisplayName } from '../../../logbookOfficialReviews/logbookReviewPlaceLabel.js';
import { pickEditorialReviewHubThumb } from '../../../logbookOfficialReviews/editorialReviewHubThumb.js';
import { LogbookOfficialReviewHubCardMedia } from '../../../logbookOfficialReviews/LogbookOfficialReviewHubCardMedia.jsx';
import { LogbookOfficialReviewPersonaPhotoBadge } from '../../../logbookOfficialReviews/LogbookOfficialReviewPersonaPhotoBadge.jsx';
import {
  EditorialReviewAiChip,
  EditorialReviewAiNotice,
} from '../../../components/PlaceCard/common/EditorialReviewAiNotice.jsx';

const CARD_TITLE_MAX = 72;

function editorialReviewCardTitle(review) {
  const [titled] = buildPlaceReviewKeyLinesByPlace([review], {
    maxLen: CARD_TITLE_MAX,
    namesFor: (row) => [row?.place_name, row?.place_name_en],
    placeKey: (row) => String(row?.place_slug || ''),
  });
  if (titled) return titled;
  const raw = getCollapsedPreviewText(review);
  const plain = stripReviewInlineMarkdown(raw).replace(/\s+/g, ' ').trim();
  if (!plain) return '';
  if (plain.length <= CARD_TITLE_MAX) return plain;
  return `${plain.slice(0, CARD_TITLE_MAX).trim()}…`;
}

export default function LogbookOfficialReviewCardGrid({
  reviews,
  hubLinkState,
  onHubReviewNavigate,
}) {
  const { t, i18n } = useTranslation();
  const preparingLabel = t('logbook.officialReviewHub.imagePreparing');
  const lang = i18n.language?.startsWith('en') ? 'en' : 'ko';
  const keyLines = buildPlaceReviewKeyLinesByPlace(reviews, {
    maxLen: CARD_TITLE_MAX,
    namesFor: (row) => [row?.place_name, row?.place_name_en],
    placeKey: (row) => String(row?.place_slug || ''),
  });

  return (
    <ul
      className="grid grid-cols-2 gap-3 xl:grid-cols-3 xl:gap-4"
      data-testid="logbook-official-review-hub-card-grid"
    >
      {reviews.map((review, index) => {
        const slug = String(review.place_slug || '').trim();
        const placePath = slug ? `/place/${slug}` : '';
        const href = placePath ? buildPlaceReviewsHref(placePath, review.id) : '#';
        const thumb = pickEditorialReviewHubThumb(review);
        const thumbSrc = thumb?.src ?? null;
        const title = keyLines[index] || editorialReviewCardTitle(review);
        const cityLabel = resolveLogbookReviewPlaceDisplayName(review, lang);
        const dateLabel = formatLogbookDisplayDate(review.created_at, {
          locale: lang === 'en' ? 'en' : 'ko',
        });
        const badgeLabel = formatGateoReviewerBadge(review.persona_label);
        const photoAlt = t('logbook.officialReviewHub.photoAlt', {
          city: cityLabel,
          reviewer: badgeLabel,
        });

        return (
          <li key={review.id} className="min-w-0">
            <Link
              to={href}
              state={hubLinkState}
              onPointerDown={(event) => {
                if (event.button !== 0) return;
                onHubReviewNavigate?.();
              }}
              onClick={() => {
                onHubReviewNavigate?.();
                trackEvent('logbook_review_card_click', {
                  reviewer: normalizePersonaLabel(review.persona_label),
                  place_slug: slug,
                  position: index + 1,
                });
              }}
              className="group flex h-full flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition-colors hover:border-indigo-100 hover:bg-gray-50/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
              data-testid="logbook-official-review-hub-item"
              data-hub-place-slug={slug || undefined}
              data-review-id={review.id}
              data-hub-has-thumb={thumbSrc ? 'true' : 'false'}
              data-hub-thumb-src={thumbSrc || undefined}
              data-hub-persona-badge={badgeLabel}
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden">
                <LogbookOfficialReviewHubCardMedia
                  thumb={thumb}
                  alt={photoAlt}
                  cityLabel={cityLabel}
                  personaLabel={review.persona_label}
                  preparingLabel={preparingLabel}
                  preferEager={index < 3}
                />
                <LogbookOfficialReviewPersonaPhotoBadge>{badgeLabel}</LogbookOfficialReviewPersonaPhotoBadge>
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-1 px-2.5 py-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <EditorialReviewAiChip />
                  <EditorialReviewAiNotice />
                </div>
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  {cityLabel ? (
                    <span className="text-xs font-semibold text-gray-800">{cityLabel}</span>
                  ) : null}
                  {dateLabel ? (
                    <span className="text-[11px] text-gray-400">{dateLabel}</span>
                  ) : null}
                </div>
                {title ? (
                  <p
                    className="min-w-0 text-sm font-medium leading-snug text-gray-800 line-clamp-2 break-keep"
                    data-testid="logbook-official-review-hub-card-title"
                  >
                    {title}
                  </p>
                ) : null}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}