import React from 'react';
import { useTranslation } from 'react-i18next';

export default function AppRouteLoading() {
  const { t } = useTranslation();
  const label = t('layout.routeLoading');
  return (
    <div
      className="fixed inset-0 z-[180] flex flex-col bg-[#f4f4f5]"
      data-testid="app-route-loading"
      aria-busy="true"
      aria-live="polite"
      aria-label={label}
      role="status"
    >
      <div className="flex items-center gap-2 border-b border-gray-200 bg-white px-4 py-3">
        <div className="h-8 w-8 animate-pulse rounded-full bg-gray-200" />
        <div className="h-4 w-36 animate-pulse rounded bg-gray-200" />
      </div>
      <div className="flex-1 space-y-4 p-4">
        <div className="h-40 w-full animate-pulse rounded-2xl bg-gray-200/80" />
        <div className="h-6 w-3/4 max-w-xs animate-pulse rounded bg-gray-200" />
        <div className="h-4 w-full animate-pulse rounded bg-gray-100" />
        <div className="h-4 w-5/6 animate-pulse rounded bg-gray-100" />
        <p className="pt-2 text-sm font-medium text-gray-500">{label}</p>
      </div>
    </div>
  );
}
