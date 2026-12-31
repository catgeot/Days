import React, { useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkCjkFriendly from 'remark-cjk-friendly/parseOnly';
import rehypeSanitize from 'rehype-sanitize';
import mooniRemarkGfm from './mooniRemarkGfm.js';
import HorizontalDragScrollRow from '../common/HorizontalDragScrollRow.jsx';
import { mooniChatMarkdownSanitizeSchema } from './mooniChatMarkdownSchema.js';
import { rehypeMooniWrapAccessNumberTokens } from './mooniAccessNumberToken.js';
import {
  isUnsafeMooniLinkUrl,
  shouldStripMooniMarkdownLink,
} from '../../utils/mooniPlaceholderUrls.js';
import { mooniMarkdownLinkLabelText } from './mooniMarkdownLinkLabel.js';
import {
  FESTIVAL_LODGING_EVENT,
  FESTIVAL_PAGE_EVENT,
  festivalContentIdFromGateoHref,
  festivalLodgingContentIdFromHref,
} from '../../shared/korea/mooniKoreaFestivalAssist.js';
import { resolveMooniChatDetailNavigation } from '../../shared/lib/mooniChatDetailHref.js';

function isKoreaFestivalPath(pathname) {
  const path = String(pathname || '').replace(/\/$/, '');
  return path === '/korea' || path.endsWith('/korea');
}

function mooniChatUrlTransform(url) {
  const value = String(url).trim();
  if (isUnsafeMooniLinkUrl(value)) return '';
  if (value.startsWith('https://') || value.startsWith('http://')) return value;
  if (value.startsWith('/') && resolveMooniChatDetailNavigation(value)) return value;
  return '';
}

const headingClass =
  'text-[1.0625rem] font-bold leading-snug mt-3 mb-1.5 first:mt-0 break-keep';

function createMooniMarkdownComponents(variant, onInAppDetailNavigate) {
  const isDark = variant === 'dark';
  const linkClass = isDark
    ? 'text-blue-400 hover:text-blue-300 underline underline-offset-2 break-words'
    : 'text-blue-600 hover:text-blue-700 underline underline-offset-2 break-words';
  const hrClass = isDark ? 'my-3 border-0 border-t border-gray-600/80' : 'my-3 border-0 border-t border-cyan-200';
  const listClass = isDark ? 'text-gray-200' : 'text-slate-700';

  const Heading = ({ children }) => <p className={headingClass}>{children}</p>;

  return {
    h1: Heading,
    h2: Heading,
    h3: Heading,
    h4: Heading,
    p: ({ children }) => (
      <p className="mb-2 last:mb-0 leading-relaxed break-keep">{children}</p>
    ),
    strong: ({ children }) => <strong className="font-bold">{children}</strong>,
    em: ({ children }) => <em className="italic">{children}</em>,
    hr: () => <hr className={hrClass} />,
    ul: ({ children }) => (
      <ul className={`list-disc pl-5 mb-2 space-y-1.5 last:mb-0 ${listClass}`}>{children}</ul>
    ),
    ol: ({ children, start }) => (
      <ol
        start={typeof start === 'number' && start > 1 ? start : undefined}
        className={`list-decimal pl-5 mb-2 space-y-1.5 last:mb-0 ${listClass}`}
      >
        {children}
      </ol>
    ),
    li: ({ children }) => <li className="leading-relaxed break-keep">{children}</li>,
    table: ({ children }) => (
      <HorizontalDragScrollRow className="my-2 max-w-full overflow-x-auto">
        <table className={`w-full text-sm border-collapse ${isDark ? 'text-gray-200' : 'text-slate-700'}`}>
          {children}
        </table>
      </HorizontalDragScrollRow>
    ),
    thead: ({ children }) => (
      <thead className={isDark ? 'bg-gray-700/40' : 'bg-cyan-50/80'}>{children}</thead>
    ),
    th: ({ children }) => (
      <th
        className={`border px-2 py-1.5 text-left font-semibold align-top ${
          isDark ? 'border-gray-600' : 'border-cyan-200'
        }`}
      >
        {children}
      </th>
    ),
    td: ({ children }) => (
      <td
        className={`border px-2 py-1.5 align-top ${isDark ? 'border-gray-600/80' : 'border-cyan-100'}`}
      >
        {children}
      </td>
    ),
    tr: ({ children }) => <tr>{children}</tr>,
    tbody: ({ children }) => <tbody>{children}</tbody>,
    a: ({ href, children }) => {
      const label = mooniMarkdownLinkLabelText(children);
      if (!href || shouldStripMooniMarkdownLink(href, label)) {
        return <span className="break-keep">{children}</span>;
      }
      const lodgingId = festivalLodgingContentIdFromHref(href);
      const festivalPageId = festivalContentIdFromGateoHref(href);
      const here = typeof window !== 'undefined' ? window.location : null;
      const onKorea = here && isKoreaFestivalPath(here.pathname);
      const sameFestivalLodging =
        lodgingId &&
        onKorea &&
        new URLSearchParams(here.search || '').get('festival') === lodgingId;
      const inAppFestivalPage = festivalPageId && onKorea && !lodgingId;
      const detailNav =
        typeof onInAppDetailNavigate === 'function'
          ? resolveMooniChatDetailNavigation(href)
          : null;
      const inApp = sameFestivalLodging || inAppFestivalPage || Boolean(detailNav);
      return (
        <a
          href={href}
          target={inApp ? undefined : '_blank'}
          rel={inApp ? undefined : 'noopener noreferrer'}
          className={linkClass}
          onClick={
            sameFestivalLodging
              ? (event) => {
                  event.preventDefault();
                  window.dispatchEvent(
                    new CustomEvent(FESTIVAL_LODGING_EVENT, { detail: { contentId: lodgingId } }),
                  );
                }
              : inAppFestivalPage
                ? (event) => {
                    event.preventDefault();
                    window.dispatchEvent(
                      new CustomEvent(FESTIVAL_PAGE_EVENT, {
                        detail: { contentId: festivalPageId, nationwide: true },
                      }),
                    );
                  }
                : detailNav
                  ? (event) => {
                      event.preventDefault();
                      onInAppDetailNavigate(detailNav.path);
                    }
                  : undefined
          }
        >
          {children}
        </a>
      );
    },
  };
}

/**
 * @param {{ text: string, variant?: 'dark' | 'light' }} props
 */
export default function MooniChatMarkdown({
  text,
  variant = 'dark',
  onInAppDetailNavigate = null,
}) {
  const markdown = typeof text === 'string' ? text : '';
  const components = useMemo(
    () => createMooniMarkdownComponents(variant, onInAppDetailNavigate),
    [variant, onInAppDetailNavigate],
  );

  if (!markdown) return null;

  return (
    <div className="mooni-chat-markdown min-w-0 break-words [word-break:keep-all]">
      <ReactMarkdown
        remarkPlugins={[[mooniRemarkGfm, { singleTilde: false }], remarkCjkFriendly]}
        rehypePlugins={[
          rehypeMooniWrapAccessNumberTokens,
          [rehypeSanitize, mooniChatMarkdownSanitizeSchema],
        ]}
        urlTransform={mooniChatUrlTransform}
        components={components}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
