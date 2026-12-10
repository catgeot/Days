import React from 'react';

/** Shared 16:9 photo frame for home and explore monthly cards. */
export default function MonthlyPhotoFrame({ children, className = '', ...rest }) {
  return (
    <div
      data-monthly-photo-frame=""
      className={`relative aspect-video w-full shrink-0 overflow-hidden bg-slate-900 ${className}`.trim()}
      {...rest}
    >
      {children}
    </div>
  );
}
