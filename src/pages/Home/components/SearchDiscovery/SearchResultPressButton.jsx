import useClickWithDragPrevention from '../../../../hooks/useClickWithDragPrevention';

/** 이 거리보다 움직이거나 목록이 스크롤되면 장소로 열지 않는다. */
export const SEARCH_RESULT_TAP_THRESHOLD_PX = 10;

/**
 * 검색 결과·칩·MOONi 행. pointerdown에서 열지 않고,
 * pointerup에서만 연다. 이동이 임계값을 넘거나 스크롤이면 그 탭은 취소한다.
 * 키보드 click(Enter)은 pointer 없이 그대로 연다.
 */
export default function SearchResultPressButton({
  pressPayload,
  onPress,
  children,
  type = 'button',
  ...rest
}) {
  const { handleStart, handleMove, handleEnd, handleCancel, handleClick } = useClickWithDragPrevention(
    onPress,
    {
      threshold: SEARCH_RESULT_TAP_THRESHOLD_PX,
      timeThreshold: Number.POSITIVE_INFINITY,
      minTime: 0,
      releaseAnywhere: true,
      cancelIfScrollMoved: true,
    },
  );

  return (
    <button
      type={type}
      {...rest}
      onPointerDown={(event) => handleStart(event, pressPayload)}
      onPointerMove={handleMove}
      onPointerUp={(event) => handleEnd(event, pressPayload)}
      onPointerCancel={handleCancel}
      onClick={(event) => handleClick(event, pressPayload)}
    >
      {children}
    </button>
  );
}
