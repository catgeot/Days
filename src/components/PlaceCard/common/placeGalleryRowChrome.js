/** Dark onepage gallery — local-info + «더 보기» text rows share this 1px border. */
export const PLACE_GALLERY_LOCAL_INFO_OPEN_BORDER_CLASS = 'border-amber-300/50';

export const PLACE_GALLERY_LOCAL_INFO_LIGHT_BORDER_CLASS = 'border-[#b45309]';

export const PLACE_GALLERY_TEXT_ROW_OUTER_CLASS = `rounded-xl border ${PLACE_GALLERY_LOCAL_INFO_OPEN_BORDER_CLASS} bg-white/[0.04]`;

export function placeGalleryLocalInfoRowShellClass(open, light) {
  const border = light
    ? PLACE_GALLERY_LOCAL_INFO_LIGHT_BORDER_CLASS
    : PLACE_GALLERY_LOCAL_INFO_OPEN_BORDER_CLASS;
  if (light) {
    return `rounded-xl border ${border} bg-white`;
  }
  return `rounded-xl border ${border} bg-white/[0.04]`;
}