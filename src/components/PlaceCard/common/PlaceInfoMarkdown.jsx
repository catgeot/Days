import React from 'react';
import { Link } from 'react-router-dom';
import { splitItineraryPlaceMentions } from '../../../data/placeVerifiedFacts/itineraryLinks.js';
import { TIME_RANGE_CLASS } from '../../../data/placeVerifiedFacts/cairoEn.js';
import {
  CONSULAR_CALL_CENTER_DISPLAY,
  CONSULAR_CALL_CENTER_TEL,
  splitConsularCallCenter,
} from '../../../data/placeVerifiedFacts/freshness.js';
import { splitFactTimeRanges } from '../../../data/placeVerifiedFacts/index.js';
import {
  buildStayRegionSearchUrl,
  parsePlaceInfoDocument,
} from '../../../utils/placeInfoMarkdown.js';
import HorizontalDragScrollRow from '../../common/HorizontalDragScrollRow.jsx';

function toneClasses(tone) {
  const light = tone === 'light';
  return {
    root: light
      ? 'min-w-0 max-w-full text-sm leading-[1.75] text-gray-800 break-keep'
      : 'min-w-0 max-w-full text-sm leading-[1.75] text-[#f3f4f6] break-keep',
    heading: light
      ? 'mt-4 mb-1.5 text-[15px] font-semibold leading-snug tracking-tight text-gray-950 first:mt-0'
      : 'mt-4 mb-1.5 text-[15px] font-semibold leading-snug tracking-tight text-white first:mt-0',
    paragraph: 'mb-3 last:mb-0',
    line: 'block',
    lineFollow: 'mt-2 block',
    list: light
      ? 'my-3 list-disc space-y-2 pl-5 text-gray-800 last:mb-0'
      : 'my-3 list-disc space-y-2 pl-5 text-[#f3f4f6] last:mb-0',
    ordered: light
      ? 'my-3 list-decimal space-y-2 pl-5 text-gray-800 last:mb-0'
      : 'my-3 list-decimal space-y-2 pl-5 text-[#f3f4f6] last:mb-0',
    item: 'leading-[1.7] pl-0.5',
    strong: light ? 'font-semibold text-gray-950' : 'font-semibold text-white',
    link: light
      ? 'font-semibold text-sky-800 underline decoration-sky-700/70 underline-offset-[3px] hover:text-sky-950'
      : 'font-semibold text-sky-200 underline decoration-sky-200/80 underline-offset-[3px] hover:text-sky-50',
    tableWrap: 'my-3 w-full min-w-0 max-w-full overflow-x-auto overscroll-x-contain',
    table: light
      ? 'w-max min-w-full border-collapse text-left text-[13px] leading-snug text-gray-800'
      : 'w-max min-w-full border-collapse text-left text-[13px] leading-snug text-[#f3f4f6]',
    th: light
      ? 'border border-gray-200 bg-gray-50 px-2.5 py-2 text-left align-top font-semibold text-gray-950'
      : 'border border-white/15 bg-white/[0.06] px-2.5 py-2 text-left align-top font-semibold text-white',
    td: light
      ? 'min-w-[7.5rem] border border-gray-200 px-2.5 py-2 align-top'
      : 'min-w-[7.5rem] border border-white/15 px-2.5 py-2 align-top',
  };
}

function groupLines(inlines) {
  const lines = [[]];
  for (const node of inlines || []) {
    if (node?.type === 'break') lines.push([]);
    else lines[lines.length - 1].push(node);
  }
  return lines;
}

function AnnotatedText({ text, light, linkItinerary, linkClass }) {
  const pieces = linkItinerary
    ? splitItineraryPlaceMentions(text)
    : [{ type: 'text', text }];
  return pieces.map((piece, index) => {
    if (piece.type === 'link' && piece.href) {
      return (
        <Link
          key={`place-${index}`}
          to={piece.href}
          data-itinerary-place={piece.href}
          className={linkClass}
          onClick={(event) => event.stopPropagation()}
        >
          {piece.text}
        </Link>
      );
    }
    return splitFactTimeRanges(piece.text).map((part, timeIndex) => {
      if (part.type === 'time') {
        return (
          <span key={`time-${index}-${timeIndex}`} className={TIME_RANGE_CLASS}>
            {part.text}
          </span>
        );
      }
      return splitConsularCallCenter(part.text).map((phonePart, phoneIndex) => (
        phonePart.type === 'phone' ? (
          <a
            key={`phone-${index}-${timeIndex}-${phoneIndex}`}
            href={CONSULAR_CALL_CENTER_TEL}
            data-fact-consular-phone=""
            className={light
              ? 'font-semibold text-sky-800 underline underline-offset-2'
              : 'font-semibold text-sky-200 underline underline-offset-2'}
            onClick={(event) => event.stopPropagation()}
          >
            {CONSULAR_CALL_CENTER_DISPLAY}
          </a>
        ) : (
          <React.Fragment key={`tx-${index}-${timeIndex}-${phoneIndex}`}>
            {phonePart.text}
          </React.Fragment>
        )
      ));
    });
  });
}

function InlineNodes({
  nodes,
  classes,
  light,
  stayMode,
  location,
  staySuffix,
  annotateFacts,
  linkItinerary,
  renderSmartText,
}) {
  return (nodes || []).map((node, index) => {
    if (!node) return null;
    if (node.type === 'text') {
      const renderPiece = (piece, pieceIndex) => {
        if (typeof piece !== 'string') {
          return <React.Fragment key={`e-${index}-${pieceIndex}`}>{piece}</React.Fragment>;
        }
        if (annotateFacts || linkItinerary) {
          return (
            <AnnotatedText
              key={`a-${index}-${pieceIndex}`}
              text={piece}
              light={light}
              linkItinerary={linkItinerary}
              linkClass={classes.link}
            />
          );
        }
        return <React.Fragment key={`tx-${index}-${pieceIndex}`}>{piece}</React.Fragment>;
      };
      if (renderSmartText) {
        const rendered = renderSmartText(node.text);
        const pieces = Array.isArray(rendered) ? rendered : [rendered];
        return (
          <React.Fragment key={`t-${index}`}>
            {pieces.map((piece, pieceIndex) => renderPiece(piece, pieceIndex))}
          </React.Fragment>
        );
      }
      return renderPiece(node.text, 0);
    }
    if (node.type === 'strong') {
      return (
        <strong key={`s-${index}`} className={classes.strong}>
          <InlineNodes
            nodes={node.inlines}
            classes={classes}
            light={light}
            stayMode={stayMode}
            location={location}
            staySuffix={staySuffix}
            annotateFacts={annotateFacts}
            linkItinerary={linkItinerary}
            renderSmartText={renderSmartText}
          />
        </strong>
      );
    }
    if (node.type === 'link') {
      return (
        <a
          key={`a-${index}`}
          href={node.href}
          target="_blank"
          rel="noopener noreferrer"
          className={classes.link}
          onClick={(event) => event.stopPropagation()}
        >
          <InlineNodes
            nodes={node.inlines}
            classes={classes}
            light={light}
            stayMode={stayMode}
            location={location}
            staySuffix={staySuffix}
            annotateFacts={annotateFacts}
            linkItinerary={linkItinerary}
            renderSmartText={renderSmartText}
          />
        </a>
      );
    }
    if (node.type === 'stay') {
      if (stayMode !== 'search') {
        return <React.Fragment key={`stay-${index}`}>{node.label}</React.Fragment>;
      }
      const href = buildStayRegionSearchUrl(location, node.label, staySuffix);
      if (!href) return <React.Fragment key={`stay-${index}`}>{node.label}</React.Fragment>;
      return (
        <a
          key={`stay-${index}`}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          data-stay-region={node.label}
          className={classes.link}
          onClick={(event) => event.stopPropagation()}
        >
          {node.label}
        </a>
      );
    }
    return null;
  });
}

function Paragraph({ inlines, classes, inlineProps }) {
  const lines = groupLines(inlines);
  return (
    <p className={classes.paragraph}>
      {lines.map((line, index) => (
        <span key={index} className={index === 0 ? classes.line : classes.lineFollow}>
          <InlineNodes nodes={line} classes={classes} {...inlineProps} />
        </span>
      ))}
    </p>
  );
}

/**
 * Shared local-info and planner prose: paragraphs, headings, lists, safe links, tables.
 */
export default function PlaceInfoMarkdown({
  text,
  tone = 'dark',
  stayMode = 'plain',
  location = null,
  staySuffix = '숙소',
  annotateFacts = false,
  linkItinerary = false,
  renderSmartText = null,
  extractStayMarkers = stayMode === 'search',
  keepStaySyntax = stayMode === 'smart',
}) {
  const classes = toneClasses(tone);
  const blocks = parsePlaceInfoDocument(text, { extractStayMarkers, keepStaySyntax });
  if (!blocks.length) return null;
  const inlineProps = {
    light: tone === 'light',
    stayMode,
    location,
    staySuffix,
    annotateFacts,
    linkItinerary,
    renderSmartText,
  };

  return (
    <div data-place-info-markdown="" className={classes.root}>
      {blocks.map((block, index) => {
        if (block.type === 'heading') {
          return (
            <h3 key={`h-${index}`} className={classes.heading}>
              <InlineNodes nodes={block.inlines} classes={classes} {...inlineProps} />
            </h3>
          );
        }
        if (block.type === 'ul' || block.type === 'ol') {
          const ListTag = block.type === 'ol' ? 'ol' : 'ul';
          return (
            <ListTag key={`list-${index}`} className={block.type === 'ol' ? classes.ordered : classes.list}>
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex} className={classes.item}>
                  <InlineNodes nodes={item} classes={classes} {...inlineProps} />
                </li>
              ))}
            </ListTag>
          );
        }
        if (block.type === 'table') {
          return (
            <HorizontalDragScrollRow key={`table-${index}`} className={classes.tableWrap} data-place-info-table="">
              <table className={classes.table}>
                <thead>
                  <tr>
                    {block.headers.map((cell, cellIndex) => (
                      <th key={cellIndex} className={classes.th}>
                        <InlineNodes nodes={cell} classes={classes} {...inlineProps} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {row.map((cell, cellIndex) => (
                        <td key={cellIndex} className={classes.td}>
                          <InlineNodes nodes={cell} classes={classes} {...inlineProps} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </HorizontalDragScrollRow>
          );
        }
        return (
          <Paragraph
            key={`p-${index}`}
            inlines={block.inlines}
            classes={classes}
            inlineProps={inlineProps}
          />
        );
      })}
    </div>
  );
}
