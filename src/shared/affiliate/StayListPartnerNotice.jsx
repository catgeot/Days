import React from 'react';
import { useTranslation } from 'react-i18next';

const THEME = {
  light: {
    shell: 'border-stone-200/90 bg-stone-50/90',
    notice: 'text-[11px] leading-snug text-stone-600',
    partner: 'text-[10px] text-stone-500',
    link: 'text-[13px] font-bold text-amber-950 underline decoration-amber-700/80 underline-offset-2',
  },
  dark: {
    shell: 'border-amber-300/35 bg-amber-500/10',
    notice: 'text-[11px] leading-snug text-amber-50/90',
    partner: 'text-[10px] text-amber-100/70',
    link: 'text-[13px] font-bold text-amber-50 underline decoration-amber-100 underline-offset-2',
  },
};

/**
 * 숙소·투어 목록 상단 1회 — 제휴 링크 고지(MRT 등).
 * `partnerHref`가 있으면 둘째 줄은 해당 장소 제휴 홈으로 가는 링크다.
 * @param {{ theme?: 'light' | 'dark', className?: string, partnerHref?: string, onPartnerClick?: (url: string) => void, affiliateLine?: string }} props
 */
export default function StayListPartnerNotice({
  theme = 'dark',
  className = '',
  partnerHref = '',
  onPartnerClick = null,
  affiliateLine = '',
}) {
  const { t } = useTranslation();
  const styles = THEME[theme] || THEME.dark;
  const partner = t('partnerBookingHandoff.partnerMyRealTrip', { defaultValue: '마이리얼트립' });
  const href = String(partnerHref || '').trim();
  const partnerLine =
    String(affiliateLine || '').trim() ||
    t('partnerBookingHandoff.affiliatePartner', { partner });

  return (
    <div
      className={`mb-2.5 rounded-xl border px-3 py-2 ${styles.shell} ${className}`.trim()}
      data-stay-list-partner-notice=""
    >
      <p className={`${styles.notice} sm:hidden`}>{t('partnerBookingHandoff.noticeNarrow')}</p>
      <p className={`${styles.notice} hidden sm:block`}>{t('partnerBookingHandoff.noticeDefault')}</p>
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          data-stay-list-partner-home=""
          className={`mt-1.5 inline-flex items-center gap-1 ${styles.link}`}
          onClick={(event) => {
            event.stopPropagation();
            onPartnerClick?.(href);
          }}
        >
          <span>{t('partnerBookingHandoff.affiliatePartnerLink', { partner })}</span>
          <span aria-hidden className="text-base font-bold leading-none">›</span>
        </a>
      ) : (
        <p className={`mt-1 ${styles.partner}`}>
          {partnerLine}
        </p>
      )}
    </div>
  );
}
