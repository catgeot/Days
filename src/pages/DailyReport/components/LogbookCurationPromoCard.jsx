import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';

export default function LogbookCurationPromoCard() {
  const { t } = useTranslation();
  return (
    <Link
      to="/blog/curation"
      data-testid="logbook-curation-promo-card"
      className="mt-4 flex flex-col gap-1 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3.5 text-left transition-colors hover:border-blue-300 hover:bg-blue-100/80 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
    >
      <span className="text-sm font-bold text-blue-800 break-keep">{t('logbook.curationPromo.title')}</span>
      <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold text-blue-600">
        <Sparkles size={16} aria-hidden />
        {t('logbook.curationPromo.cta')}
      </span>
    </Link>
  );
}