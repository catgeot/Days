/**
 * One-page «이 도시의 행사» uses the same surface weight as «현지 정보»:
 * no heavy black shell, base title, quiet cards, quiet chips.
 */
export const WORLD_EVENTS_FACTS_TONE = {
  shell: '',
  header:
    'flex w-full min-h-11 items-center gap-2.5 rounded-lg px-1 py-2 text-left transition-colors hover:bg-white/[0.04] active:bg-white/[0.08]',
  title: 'min-w-0 flex-1 text-base font-bold tracking-tight text-white',
  count: 'shrink-0 text-xs font-semibold text-white/45',
  body: 'mt-2 space-y-2.5 px-0.5',
  card: 'rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-3 space-y-2',
  cardTitle: 'text-[15px] font-semibold leading-snug text-[#f3f4f6]',
  meta: 'text-xs leading-relaxed text-white/65',
  note: 'text-xs leading-relaxed text-white/50',
  cta: 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-white/85 hover:bg-white/[0.08]',
};
