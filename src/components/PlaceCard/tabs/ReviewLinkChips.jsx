import React from 'react';
import { useTranslation } from 'react-i18next';
import ContentAffiliateMark from '../../../shared/affiliate/ContentAffiliateMark.jsx';
import {
  CONTENT_AFFILIATE_LINK_REL,
  resolveContentAffiliateLink,
} from '../../../utils/contentAffiliateHref.js';
import {
  formatReviewPlaceChipLabel,
  prepareReviewMapLinkChipItems,
  rewriteReviewPlaceMapHref,
} from '../../../utils/reviewPlaceMapSearchUrl.js';

export function ReviewLinkChips({ items, affiliateSubTag = '', destinationName = '' }) {
  const { t } = useTranslation();
  const chipItems = prepareReviewMapLinkChipItems(items, { destinationName, translate: t });
  const chips = chipItems.map((item) => {
    const mapHref = item.kind === 'map'
      ? rewriteReviewPlaceMapHref(item, { cityName: destinationName })
      : '';
    const resolved = resolveContentAffiliateLink(mapHref || item.url, { subTag: affiliateSubTag });
    const tel = String(resolved.href).startsWith('tel:');
    const label = item.kind === 'map'
      ? formatReviewPlaceChipLabel(item.label, t, { url: item.url })
      : item.label;
    if (item.kind === 'map' && !label) return null;
    return (
      <a
        key={`${item.kind}:${item.url}`}
        href={resolved.href}
        title={label}
        aria-label={label}
        target={tel ? undefined : '_blank'}
        rel={tel ? undefined : resolved.affiliated ? CONTENT_AFFILIATE_LINK_REL : 'noopener noreferrer nofollow'}
        data-content-affiliate={resolved.partner || undefined}
        data-review-map-chip={item.kind === 'map' ? '' : undefined}
        onClick={(event) => event.stopPropagation()}
        className="inline-flex max-w-[16rem] items-center rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-xs font-semibold text-stone-800"
      >
        <span className="truncate">{label}</span>
        {resolved.affiliated ? <ContentAffiliateMark /> : null}
      </a>
    );
  }).filter(Boolean);
  if (chips.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2" data-review-link-chips="">
      {chips}
    </div>
  );
}
