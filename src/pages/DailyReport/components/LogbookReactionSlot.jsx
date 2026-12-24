import React from 'react';
import { Heart, MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

function stop(event) {
  event.stopPropagation();
}

/** Card keeps compact icons. Article meta uses the action words. Pill is the editorial header/end control. */
export default function LogbookReactionSlot({
  likeCount = null,
  commentCount = null,
  liked = false,
  pending = false,
  commentHref = '',
  commentLabel = '',
  showCommentCount = true,
  onToggleLike,
  tone = 'card',
}) {
  const { t } = useTranslation();
  if (likeCount == null && commentCount == null) return null;

  const article = tone === 'article';
  const pill = tone === 'pill';
  const likeLabel = liked
    ? t('logbook.reactions.unlikeAria')
    : t('logbook.reactions.likeAria', { count: likeCount ?? 0 });
  const commentAria = t('logbook.reactions.commentAria', { count: commentCount ?? 0 });
  const iconClass = 'text-gray-400 shrink-0';
  const itemClass = article
    ? 'flex items-center gap-1 text-sm font-medium'
    : 'flex items-center gap-1 text-gray-500';
  const pillBase =
    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium leading-none';
  const likeClass = pill
    ? `${pillBase} ${
        liked
          ? 'border-red-300 bg-red-50 text-red-700'
          : 'border-gray-300 bg-white text-gray-800 hover:border-red-300 hover:text-red-700'
      } disabled:opacity-60`
    : article
      ? `${itemClass} ${liked ? 'text-red-600' : 'text-gray-700 hover:text-red-600'} disabled:opacity-60`
      : `${itemClass} hover:text-red-500 disabled:opacity-60`;
  const commentClass = pill
    ? `${pillBase} border-gray-300 bg-white text-gray-800 hover:border-blue-300 hover:text-blue-700`
    : article
      ? `${itemClass} text-gray-700 hover:text-blue-600`
      : `${itemClass} hover:text-blue-600`;
  const commentText = commentLabel || t('logbook.reactions.comment');

  return (
    <div className={`flex items-center gap-2.5 ${pill ? 'flex-wrap' : ''}`} onClick={stop}>
      {likeCount != null ? (
        <button
          type="button"
          className={likeClass}
          aria-pressed={liked}
          aria-label={likeLabel}
          title={likeLabel}
          disabled={pending}
          onClick={(event) => {
            stop(event);
            event.preventDefault();
            onToggleLike?.();
          }}
        >
          {pill ? (
            <Heart
              size={16}
              strokeWidth={2}
              className={liked ? 'fill-red-500 text-red-500 shrink-0' : 'fill-none text-current shrink-0'}
            />
          ) : article ? null : (
            <Heart
              size={12}
              strokeWidth={2}
              className={liked ? 'fill-red-500 text-red-500 shrink-0' : 'fill-none text-red-500 shrink-0'}
            />
          )}
          {pill || article ? t('logbook.reactions.like') : null}
          {likeCount.toLocaleString()}
        </button>
      ) : null}
      {commentCount != null ? (
        commentHref ? (
          <Link
            to={commentHref}
            className={commentClass}
            aria-label={commentAria}
            title={commentAria}
            onClick={stop}
          >
            {pill ? (
              <MessageCircle size={16} className="shrink-0" />
            ) : article ? null : (
              <MessageCircle size={12} className={iconClass} />
            )}
            {pill || article ? commentText : null}
            {showCommentCount ? commentCount.toLocaleString() : null}
          </Link>
        ) : (
          <span className={article ? `${itemClass} text-gray-700` : itemClass} aria-label={commentAria} title={commentAria}>
            {article ? commentText : <MessageCircle size={12} className={iconClass} />}
            {showCommentCount ? commentCount.toLocaleString() : null}
          </span>
        )
      ) : null}
    </div>
  );
}
