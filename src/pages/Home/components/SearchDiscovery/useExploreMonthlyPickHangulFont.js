import { useEffect } from 'react';

const STYLESHEET_ID = 'gateo-explore-monthly-noto-sans-kr';

export default function useExploreMonthlyPickHangulFont() {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (document.getElementById(STYLESHEET_ID)) return;
    const link = document.createElement('link');
    link.id = STYLESHEET_ID;
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;700&display=swap';
    document.head.appendChild(link);
  }, []);
}