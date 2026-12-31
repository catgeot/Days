import React from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft } from 'lucide-react';
import { withGroupChipCaret } from '../../pages/Home/lib/mooniQuickReplies';
import HorizontalDragScrollRow from '../common/HorizontalDragScrollRow.jsx';

/**
 * MOONi bound slug — 1단·2단 주제 칩 (§2.11 S8-1)
 */
export default function MooniQuickReplyChips({
  slug,
  chips,
  onSelect,
  onDrillDown,
  onBack,
  onOpenPlanner,
  onFocusInput,
  disabled,
  prompt,
  showPrompt = true,
  dock = false,
  backLabel,
  parentL1Label = null,
  tone = 'default',
}) {
  const { t } = useTranslation();
  const resolvedPrompt = prompt ?? t('mooni.chat.topicPrompt');
  const resolvedBackLabel = backLabel ?? t('mooni.chat.backTopic');
  const items = chips ?? [];
  if (!items.length) return null;
  const fresh = tone === 'fresh';

  const chipClass = fresh
    ? 'inline-flex shrink-0 items-center justify-center gap-1 min-h-[36px] rounded-full border border-cyan-200 bg-white px-3 py-1.5 text-xs font-medium text-cyan-700 touch-manipulation hover:border-cyan-300 hover:bg-cyan-50 transition-colors disabled:opacity-50 disabled:pointer-events-none'
    : 'inline-flex shrink-0 items-center justify-center gap-1 min-h-[36px] rounded-full border border-cyan-500/35 bg-cyan-950/30 px-3 py-1.5 text-xs font-medium text-cyan-100 touch-manipulation hover:border-cyan-400/60 hover:bg-cyan-900/40 transition-colors disabled:opacity-50 disabled:pointer-events-none';

  const backLabelText = resolvedBackLabel.replace(/^←\s*/, '');

  const chipRowClass = dock
    ? 'flex w-full max-w-full gap-2 flex-nowrap overflow-x-auto overscroll-x-contain touch-pan-x pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
    : 'flex flex-wrap gap-2';

  return (
    <div className={dock ? 'space-y-1' : 'mt-3 space-y-2'} data-testid="mooni-quick-replies">
      {onBack ? (
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <button
            type="button"
            disabled={disabled}
            onClick={onBack}
            className={
              fresh
                ? 'inline-flex shrink-0 items-center gap-0.5 min-h-[32px] rounded-full border border-cyan-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 touch-manipulation hover:border-cyan-300 hover:bg-cyan-50 transition-colors disabled:opacity-50 disabled:pointer-events-none'
                : 'inline-flex shrink-0 items-center gap-0.5 min-h-[32px] rounded-full border border-gray-500/55 bg-gray-800/90 px-2.5 py-1 text-[11px] font-semibold text-gray-100 touch-manipulation hover:border-gray-400 hover:bg-gray-700/90 transition-colors disabled:opacity-50 disabled:pointer-events-none'
            }
          >
            <ChevronLeft size={14} className="shrink-0 -ml-0.5" aria-hidden />
            {backLabelText}
          </button>
          {parentL1Label ? (
            <span className={`text-[11px] font-medium break-keep min-w-0 ${fresh ? 'text-cyan-800' : 'text-cyan-200'}`}>
              {parentL1Label}
            </span>
          ) : null}
        </div>
      ) : null}
      {showPrompt && resolvedPrompt ? (
        <p className={`text-xs px-0.5 ${fresh ? 'text-slate-500' : 'text-gray-400'}`}>{resolvedPrompt}</p>
      ) : null}
      <div className={dock ? 'relative min-w-0 w-full max-w-full overflow-hidden' : undefined}>
        <HorizontalDragScrollRow className={chipRowClass} dragDisabled={!dock}>
          {items.map((chip) => (
            <button
              key={chip.id}
              type="button"
              disabled={disabled}
              onClick={() => {
                if (chip.action === 'planner' && slug && onOpenPlanner) {
                  onOpenPlanner(`/place/${slug}/planner`);
                  return;
                }
                if (chip.drillDown && onDrillDown) {
                  onDrillDown(chip.id);
                  return;
                }
                if (chip.action === 'focus_input' && onFocusInput) {
                  onFocusInput(chip);
                  return;
                }
                if (chip.sendText) onSelect?.(chip.sendText, chip.persona, chip);
              }}
              className={chipClass}
            >
              {chip.mobileLabel ? (
                <>
                  <span className="md:hidden">{withGroupChipCaret(chip.mobileLabel, chip.drillDown)}</span>
                  <span className="max-md:hidden">{withGroupChipCaret(chip.label, chip.drillDown)}</span>
                </>
              ) : (
                withGroupChipCaret(chip.label, chip.drillDown)
              )}
            </button>
          ))}
        </HorizontalDragScrollRow>
        {dock ? (
          <div
            className={`pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l ${fresh ? 'from-white' : 'from-gray-900'} to-transparent`}
            aria-hidden
          />
        ) : null}
      </div>
    </div>
  );
}
