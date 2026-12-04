import { useTranslation } from 'react-i18next';
import { logbookReviewRegionLabel } from '../../../logbookOfficialReviews/logbookReviewArchiveFacets.js';

function chipClass(active) {
  return `inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
    active
      ? 'border-indigo-200 bg-indigo-50 font-semibold text-indigo-700'
      : 'border-gray-200 bg-white text-gray-600 hover:border-indigo-200 hover:text-indigo-700'
  }`;
}

export default function LogbookReviewArchiveFilters({
  reviewers = [],
  regions = [],
  reviewer = '',
  countryKey = '',
  onReviewerChange,
  onCountryChange,
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('en') ? 'en' : 'ko';
  const regionIdle = t('logbook.officialReviewHub.archive.region');

  return (
    <div className="mb-3 min-w-0 space-y-2" data-testid="logbook-review-archive-filters">
      {reviewers.length > 0 ? (
        <div
          className="flex min-w-0 flex-wrap gap-2"
          role="group"
          aria-label={t('logbook.officialReviewHub.archive.reviewerAria')}
          data-testid="logbook-review-archive-reviewers"
        >
          {reviewers.map((item) => {
            const pressed = reviewer === item.label;
            return (
              <button
                key={item.label}
                type="button"
                data-testid="logbook-review-archive-reviewer"
                data-reviewer={item.label}
                data-count={item.count}
                aria-pressed={pressed}
                className={chipClass(pressed)}
                onClick={() => onReviewerChange?.(pressed ? '' : item.label)}
              >
                <span>{item.label}</span>
                <span className={`text-[10px] tabular-nums ${pressed ? 'text-indigo-600/80' : 'text-gray-400'}`}>
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}
      <label className={`inline-flex max-w-full items-center gap-1 ${chipClass(Boolean(countryKey))}`}>
        <select
          data-testid="logbook-review-region"
          aria-label={regionIdle}
          value={countryKey || ''}
          className="min-h-[24px] max-w-[14rem] cursor-pointer appearance-none bg-transparent py-0 pr-1 text-xs focus:outline-none"
          onChange={(event) => onCountryChange?.(event.target.value)}
        >
          <option value="">{regionIdle}</option>
          {regions.map((region) => (
            <option key={region.key} value={region.key} data-count={region.count}>
              {logbookReviewRegionLabel(region, lang)} {region.count}
            </option>
          ))}
        </select>
        <span aria-hidden="true" className="text-[10px] leading-none text-gray-500">
          ▾
        </span>
      </label>
    </div>
  );
}
