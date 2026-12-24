import React from 'react';
import { useTranslation } from 'react-i18next';
import { formatGateoReviewerBadge } from '../utils/placeReviewEditorial';
import { collectUniqueEditorialReviewImageCredits } from '../utils/editorialReviewImageCredit';
import { EditorialStockPhotoCreditLine } from '../components/PlaceCard/common/StockPhotoCreditLine';
import { EditorialReviewPhotoNote } from '../components/PlaceCard/common/EditorialReviewPhotoNote';
import { formatLogbookDisplayDate } from '../utils/logbookDisplayDate';
import { resolveLogbookReviewPlaceDisplayName } from './logbookReviewPlaceLabel.js';
import { pickEditorialReviewHubThumbPair } from './editorialReviewHubThumb.js';
import { LogbookOfficialReviewHubCardMedia } from './LogbookOfficialReviewHubCardMedia.jsx';
import { LogbookOfficialReviewPersonaPhotoBadge } from './LogbookOfficialReviewPersonaPhotoBadge.jsx';
import { EditorialReviewAiNotice } from '../components/PlaceCard/common/EditorialReviewAiNotice.jsx';
import { resolveLogbookReviewPersonaTagline } from './logbookReviewPersonaTagline.js';

function HeroImageCredits({ images }) {
  const credits = collectUniqueEditorialReviewImageCredits(images);
  if (credits.length === 0) return null;

  return (
    <p
      className="mt-1.5 text-[10px] text-gray-400 leading-snug"
      data-testid="logbook-editorial-review-detail-hero-credit"
      translate="no"
    >
      {credits.map((credit, index) => (
        <React.Fragment key={`${credit.type}-${index}`}>
          {index > 0 ? <span className="text-gray-300"> · </span> : null}
          {credit.type === 'plain' ? (
            credit.text
          ) : (
            <EditorialStockPhotoCreditLine credit={credit} allowAuthorWrap />
          )}
        </React.Fragment>
      ))}
    </p>
  );
}

export default function LogbookEditorialReviewDetailHero({ review, onImageClick }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('en') ? 'en' : 'ko';
  const thumbPair = pickEditorialReviewHubThumbPair(review);
  const thumb = thumbPair?.thumb ?? null;
  const heroImage = thumbPair?.img;
  const cityLabel = resolveLogbookReviewPlaceDisplayName(review, lang);
  const badgeLabel = formatGateoReviewerBadge(review.persona_label);
  const personaTagline = badgeLabel
    ? resolveLogbookReviewPersonaTagline(review, lang)
    : '';
  const dateLabel = formatLogbookDisplayDate(review.created_at, {
    locale: lang === 'en' ? 'en' : 'ko',
  });
  const preparingLabel = t('logbook.officialReviewHub.imagePreparing');
  const photoAlt = t('logbook.officialReviewHub.photoAlt', {
    city: cityLabel,
    reviewer: badgeLabel,
  });

  const openHero = () => {
    if (!heroImage || !onImageClick) return;
    const images = review.images || [];
    const idx = images.indexOf(heroImage);
    onImageClick(images, idx >= 0 ? idx : 0);
  };

  const photoFrame = (
    <div className="relative w-full aspect-[4/3] overflow-hidden rounded-xl border border-gray-100 bg-gray-50">
      <LogbookOfficialReviewHubCardMedia
        thumb={thumb}
        alt={photoAlt}
        cityLabel={cityLabel}
        personaLabel={review.persona_label}
        preparingLabel={preparingLabel}
        preferEager
        photoTestId="logbook-editorial-review-detail-hero-photo"
        fallbackTestId="logbook-editorial-review-detail-hero-fallback"
      />
      <LogbookOfficialReviewPersonaPhotoBadge testId="logbook-editorial-review-detail-hero-reviewer">
        {badgeLabel}
      </LogbookOfficialReviewPersonaPhotoBadge>
    </div>
  );

  return (
    <div className="mb-4" data-testid="logbook-editorial-review-detail-hero">
      <div className="w-full md:max-w-[min(44%,320px)]">
        {onImageClick && thumb?.src ? (
          <button type="button" className="block w-full text-left" onClick={openHero}>
            {photoFrame}
          </button>
        ) : (
          photoFrame
        )}
        {heroImage ? (
          <>
            <EditorialReviewPhotoNote image={heroImage} variant="hero" className="mt-1.5" />
            <HeroImageCredits images={[heroImage]} />
          </>
        ) : null}
        {badgeLabel ? (
          <div
            className="mt-3 min-w-0"
            data-testid="logbook-editorial-review-detail-hero-reviewer-byline"
          >
            <p className="text-[11px] font-semibold tracking-wide text-indigo-700">
              {t('place.facts.officialReviewerBadge')}
            </p>
            <p className="mt-0.5 text-lg font-bold leading-snug text-gray-900 md:text-xl">
              {badgeLabel}
            </p>
            <div className="mt-1.5">
              <EditorialReviewAiNotice />
            </div>
            {personaTagline ? (
              <p className="mt-1 text-sm leading-snug text-gray-600">{personaTagline}</p>
            ) : null}
          </div>
        ) : (
          <div className="mt-3">
            <EditorialReviewAiNotice />
          </div>
        )}
        {dateLabel ? (
          <p className="mt-2 text-xs text-gray-400">{dateLabel}</p>
        ) : null}
      </div>
    </div>
  );
}