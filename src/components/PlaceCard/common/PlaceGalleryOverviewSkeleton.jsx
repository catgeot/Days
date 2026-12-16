import React from 'react';

export default function PlaceGalleryOverviewSkeleton({ minPx = 0 } = {}) {
  const bars = minPx > 0 ? Math.min(6, Math.max(5, Math.round(minPx / 25))) : 4;
  return (
    <div
      data-testid="place-gallery-overview-skeleton"
      data-place-gallery-overview-skeleton=""
      data-overview-skeleton-min={minPx > 0 ? String(minPx) : undefined}
      aria-busy="true"
      aria-label="개요 불러오는 중"
      className="space-y-3 py-0.5"
      style={minPx > 0 ? { minHeight: `${minPx}px` } : undefined}
    >
      {Array.from({ length: bars }, (_, index) => (
        <div
          key={`sk-${index}`}
          className="h-4 rounded-md bg-white/10 animate-pulse"
          style={{ width: `${100 - (index % 4) * 8}%` }}
        />
      ))}
    </div>
  );
}
