/** GAT-394 — fixed TrustLinkBar clearance (keep in sync with index.css). */
export const TRUST_LINK_BAR_HEIGHT_REM = 1.875;
export const TRUST_LINK_BAR_GAP_REM = 1.25;
export const TRUST_LINK_BAR_BOTTOM_INSET_EXPR =
  'max(0.4rem, env(safe-area-inset-bottom, 0px))';
export const TRUST_LINK_BAR_CLEARANCE_EXPR = `calc(${TRUST_LINK_BAR_BOTTOM_INSET_EXPR} + ${TRUST_LINK_BAR_HEIGHT_REM}rem + ${TRUST_LINK_BAR_GAP_REM}rem)`;