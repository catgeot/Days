import React from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink } from 'lucide-react';
import { officialVisaLinkLabel } from '../../../data/countryEntryExtra.js';
import { getOfficialVisaLinkItems } from '../tabs/planner/officialPreTravelUrl.js';

function locationVisaQuery(location) {
  return {
    slug: location?.slug || location?.id,
    country: location?.country,
    countryEn: location?.countryEn ?? location?.country_en,
  };
}

/**
 * 장소 현지 정보 «입국» — 플래너 비자 카드와 같은 국가 키 공식 버튼.
 * 링크가 없으면 영역을 그리지 않는다.
 * @param {{ location?: object | null, light?: boolean, className?: string }} props
 */
export default function OfficialVisaLinkButtons({ location, light = false, className = '' }) {
  const { i18n } = useTranslation();
  const items = getOfficialVisaLinkItems(locationVisaQuery(location));
  if (!items.length) return null;

  const linkClass = light
    ? 'inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-left text-[12px] font-semibold leading-snug text-blue-800 break-keep whitespace-normal hover:bg-blue-100'
    : 'inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-xl border border-sky-300/45 bg-sky-500/20 px-3 py-2 text-left text-[12px] font-semibold leading-snug text-sky-50 break-keep whitespace-normal hover:bg-sky-500/30';

  return (
    <div
      data-official-visa-links=""
      className={`mt-3 flex flex-wrap gap-2 ${className}`.trim()}
    >
      {items.map((item) => {
        const label = officialVisaLinkLabel(item, i18n?.language);
        return (
          <a
            key={`${item.url}-${item.label}`}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            data-official-visa-link={item.url}
            className={linkClass}
            onClick={(event) => event.stopPropagation()}
          >
            <span className="min-w-0">{label}</span>
            <ExternalLink size={12} className="shrink-0" aria-hidden />
          </a>
        );
      })}
    </div>
  );
}
