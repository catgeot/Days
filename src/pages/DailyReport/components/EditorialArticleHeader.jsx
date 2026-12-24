import React from 'react';
import { useTranslation } from 'react-i18next';
import LogbookArticleHead from './LogbookArticleHead';
import LogbookReactionSlot from './LogbookReactionSlot';

function MetaItem({ children }) {
  return <span className="whitespace-nowrap">{children}</span>;
}

export default function EditorialArticleHeader({
  report,
  displayDate,
  readingMinutes,
  viewCount,
  likeCount,
  commentCount,
  liked,
  pending,
  commentHref,
  onToggleLike,
}) {
  const { t } = useTranslation();
  const items = [];
  if (report?.location) items.push({ key: 'location', label: report.location });
  if (displayDate) items.push({ key: 'date', label: displayDate });
  if (readingMinutes != null) {
    items.push({
      key: 'read',
      label: t('logbook.meta.readingMinutes', { count: readingMinutes }),
    });
  }
  if (viewCount != null) {
    items.push({
      key: 'views',
      label: t('logbook.recentList.readCount', { count: viewCount }),
    });
  }

  return (
    <div data-editorial-article-header className="mb-6 sm:mb-8">
      <div className="max-md:pr-[calc(2.75rem+max(1.25rem,env(safe-area-inset-right,0px))+0.5rem)]">
        <LogbookArticleHead report={report} readerDek editorialTitle />
      </div>
      {items.length ? (
        <p
          data-editorial-article-meta
          className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-gray-600 leading-snug break-keep"
        >
          {items.map((item, index) => (
            <React.Fragment key={item.key}>
              {index > 0 ? <span aria-hidden="true">·</span> : null}
              <MetaItem>{item.label}</MetaItem>
            </React.Fragment>
          ))}
        </p>
      ) : null}
      <div data-editorial-article-actions className="mt-3">
        <LogbookReactionSlot
          tone="pill"
          likeCount={likeCount}
          commentCount={commentCount}
          liked={liked}
          pending={pending}
          commentHref={commentHref}
          onToggleLike={onToggleLike}
        />
      </div>
    </div>
  );
}
