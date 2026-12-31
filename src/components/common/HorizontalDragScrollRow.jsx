import React, { forwardRef, useCallback } from 'react';
import useHorizontalPointerDragScroll from '../../hooks/useHorizontalPointerDragScroll.js';

function assignRef(ref, node) {
  if (typeof ref === 'function') ref(node);
  else if (ref) ref.current = node;
}

const HorizontalDragScrollRow = forwardRef(function HorizontalDragScrollRow(
  {
    as: Component = 'div',
    className = '',
    scrollSpeed,
    dragDisabled = false,
    children,
    ...rest
  },
  forwardedRef,
) {
  const { ref: dragRef, props: dragProps, classNames } = useHorizontalPointerDragScroll({
    scrollSpeed,
    disabled: dragDisabled,
  });

  const setRef = useCallback(
    (node) => {
      assignRef(dragRef, node);
      assignRef(forwardedRef, node);
    },
    [dragRef, forwardedRef],
  );

  const mergedClass = [className, classNames].filter(Boolean).join(' ');

  return (
    <Component ref={setRef} className={mergedClass || undefined} {...dragProps} {...rest}>
      {children}
    </Component>
  );
});

export default HorizontalDragScrollRow;