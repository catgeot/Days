/**
 * Fixed top-right back control on blog articles.
 * Bottom padding lets the last block scroll clear of that control.
 * The article column stays symmetrically padded. A one-sided padding-right
 * on the card (PR #910) shoved every line left at 390.
 * Only the credit line and the centered end block shrink below md, so their
 * boxes still clear the control.
 */
export const LOGBOOK_ARTICLE_PAGE_PAD =
  'pb-[calc(max(6.5rem,env(safe-area-inset-bottom,0px)+5.5rem))]';

export const LOGBOOK_ARTICLE_CREDIT_CLEARANCE =
  'max-md:mr-[calc(2.75rem+max(0.75rem,env(safe-area-inset-right,0px)))]';

export const LOGBOOK_ARTICLE_END_CLEARANCE =
  'max-md:mx-[calc(2.75rem+max(0.75rem,env(safe-area-inset-right,0px)))]';

/** Editorial travelogue narrow: solid back plate over long-scrolled body copy. */
export const LOGBOOK_EDITORIAL_TRAVELOGUE_BACK_CLASS =
  'max-md:!border-stone-200 max-md:!bg-white max-md:!text-stone-800 max-md:hover:!bg-stone-50 max-md:shadow-[0_2px_10px_rgba(28,25,23,0.22)] max-md:backdrop-blur-none';

/**
 * Body column below md: line boxes stop before the fixed back without card-wide !pr
 * (symmetric mx-auto; lines still read to the column’s right edge).
 */
export const LOGBOOK_EDITORIAL_BODY_COLUMN_MAX_MD =
  'max-md:[&_.logbook-body]:mx-auto max-md:[&_.logbook-body]:w-full max-md:[&_.logbook-body]:max-w-[calc(100%-(2.75rem+max(1.25rem,env(safe-area-inset-right,0px))+1.25rem))]';
