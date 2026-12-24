import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  editorialReviewAiChipCopy,
  editorialReviewAiNoticeCopy,
} from '../../../shared/reviews/editorialReviewDisclosure.js';

const NOTICE_LIGHT =
  'inline-flex max-w-full items-center rounded-md border border-amber-800/30 bg-amber-100 px-2 py-0.5 text-xs font-semibold leading-5 text-amber-950';
const NOTICE_DARK =
  'inline-flex max-w-full items-center rounded-md border border-amber-200/50 bg-amber-200 px-2 py-0.5 text-xs font-semibold leading-5 text-amber-950';
const CHIP_LIGHT =
  'inline-flex shrink-0 items-center rounded-md border border-amber-800/30 bg-amber-100 px-1.5 py-0.5 text-xs font-semibold leading-5 text-amber-950';
const CHIP_DARK =
  'inline-flex shrink-0 items-center rounded-md border border-amber-200/50 bg-amber-200 px-1.5 py-0.5 text-xs font-semibold leading-5 text-amber-950';

export function EditorialReviewAiNotice({ tone = 'light', className = '' }) {
  const { i18n } = useTranslation();
  const text = editorialReviewAiNoticeCopy(i18n.language);
  return (
    <span
      className={`${tone === 'dark' ? NOTICE_DARK : NOTICE_LIGHT}${className ? ` ${className}` : ''}`}
      data-testid="editorial-review-ai-notice"
      data-editorial-review-ai-notice=""
    >
      {text}
    </span>
  );
}

export function EditorialReviewAiChip({ tone = 'light', className = '' }) {
  const { i18n } = useTranslation();
  const text = editorialReviewAiChipCopy(i18n.language);
  return (
    <span
      className={`${tone === 'dark' ? CHIP_DARK : CHIP_LIGHT}${className ? ` ${className}` : ''}`}
      data-testid="editorial-review-ai-chip"
      data-editorial-review-ai-chip=""
    >
      {text}
    </span>
  );
}
