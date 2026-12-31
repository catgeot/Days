import React from 'react';
import HorizontalDragScrollRow from '../../components/common/HorizontalDragScrollRow.jsx';

export default function FestivalHeroThumbsScroller({ locked, className, style, children, ...rest }) {
  if (locked) {
    return (
      <div className={className} style={style} {...rest}>
        {children}
      </div>
    );
  }
  return (
    <HorizontalDragScrollRow className={className} style={style} {...rest}>
      {children}
    </HorizontalDragScrollRow>
  );
}