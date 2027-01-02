import React from 'react';
import { Link } from 'react-router-dom';

const INLINE_LINK_RE = /\[([^\]]+)\]\((\/calendar\?item=ann-\d+)\)/g;

/**
 * @param {{ text: string, className?: string, 'data-testid'?: string }} props
 */
export function AnniversaryBodyText({ text, className = '', 'data-testid': testId }) {
  const source = String(text || '');
  if (!source) return null;

  const nodes = [];
  let lastIndex = 0;
  for (const match of source.matchAll(INLINE_LINK_RE)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      nodes.push(source.slice(lastIndex, index));
    }
    nodes.push(
      <Link
        key={`${match[2]}-${index}`}
        to={match[2]}
        className="font-bold text-amber-800 underline-offset-2 hover:underline"
      >
        {match[1]}
      </Link>,
    );
    lastIndex = index + match[0].length;
  }
  if (lastIndex < source.length) {
    nodes.push(source.slice(lastIndex));
  }

  return (
    <p
      className={`text-sm leading-relaxed text-stone-700 whitespace-pre-wrap ${className}`.trim()}
      data-testid={testId}
    >
      {nodes}
    </p>
  );
}