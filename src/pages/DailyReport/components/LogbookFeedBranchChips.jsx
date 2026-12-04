import { useTranslation } from 'react-i18next';
import { LOGBOOK_FEED_TYPE } from '../../../logbookOfficialReviews/logbookFeedBranch.js';

function branchChipClass(active) {
  return `inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
    active
      ? 'border-indigo-200 bg-indigo-50 font-semibold text-indigo-700'
      : 'border-gray-200 bg-white text-gray-700 hover:border-indigo-200 hover:text-indigo-700'
  }`;
}

function BranchCount({ pending, count }) {
  if (pending) return null;
  return <span className="text-xs tabular-nums">{count}</span>;
}

export default function LogbookFeedBranchChips({
  active = '',
  reviewCount = 0,
  travelogueCount = 0,
  reviewsPending = false,
  traveloguesPending = false,
  onChange,
}) {
  const { t } = useTranslation();
  const options = [
    {
      id: LOGBOOK_FEED_TYPE.REVIEW,
      label: t('logbook.feedBranch.review'),
      count: reviewCount,
      pending: reviewsPending,
      testId: 'logbook-feed-branch-review',
    },
    {
      id: LOGBOOK_FEED_TYPE.TRAVELOGUE,
      label: t('logbook.feedBranch.travelogue'),
      count: travelogueCount,
      pending: traveloguesPending,
      testId: 'logbook-feed-branch-travelogue',
    },
  ];

  return (
    <div
      className="mb-4 flex min-w-0 flex-wrap gap-2"
      role="group"
      aria-label={t('logbook.feedBranch.aria')}
      data-testid="logbook-feed-branch"
    >
      {options.map((opt) => {
        const pressed = active === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            data-testid={opt.testId}
            aria-pressed={pressed}
            className={branchChipClass(pressed)}
            onClick={() => onChange?.(pressed ? '' : opt.id)}
          >
            <span>{opt.label}</span>
            <BranchCount pending={opt.pending} count={opt.count} />
          </button>
        );
      })}
    </div>
  );
}
