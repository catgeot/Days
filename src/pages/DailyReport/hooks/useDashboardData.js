// 🚨 [New] Dashboard의 뇌(Logic)만 따로 떼어낸 Custom Hook입니다.
import { useState, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../../../shared/api/supabase';
import { readSessionUser } from '../../../shared/Auth/sessionUser.js';
import { attachAuthorLabels, reportAuthorLabel } from '../utils/reportAuthor';
import { fetchUserProfile } from '../../../shared/api/supabase';
import { hydrateLogbookReportList } from '../utils/logbookPrivateImages.js';
import { sortLogbookFeedRows } from '../../../utils/logbookEditorial';
import { filterPublicLogbookFeedRows } from '../../../utils/logbookPublicFeed';
import { isGateoLogbookMyRecordsEnabled } from '../../../shared/gateoFeatureFlags.js';
import { initialLogbookPublicMode } from './logbookPublicMode.js';

function browserLocalStorage() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export const useDashboardData = () => {
  const location = useLocation();
  const today = new Date();
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState([]);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [graphMode, setGraphMode] = useState('total');
  const [graphYear, setGraphYear] = useState(today.getFullYear());
  const [availableYears, setAvailableYears] = useState([today.getFullYear()]);
  const [isPublicMode, setIsPublicMode] = useState(() =>
    initialLogbookPublicMode(
      location.search,
      browserLocalStorage(),
      isGateoLogbookMyRecordsEnabled(),
    ),
  );
  const [user, setUser] = useState(null);
  // type/reviewer/country/region only filter the lists. Reloading on those flashes "동기화".
  const feedTab = new URLSearchParams(location.search).get('tab');

  // 데이터 로드
  const loadData = useCallback(async () => {
    setLoading(true);
    const user = await readSessionUser();
    setUser(user);

    // Explore feed unless a signed-in user opened ?tab=mine.
    // Do not read a record count before choosing the tab.
    // My-records flag: a logged-out ?tab=mine stays off the public feed.
    const tab = feedTab;
    if (isGateoLogbookMyRecordsEnabled() && tab === 'mine' && !user) {
      setIsPublicMode(false);
      setReports([]);
      setLoading(false);
      return;
    }
    const shouldBePublic = !user || tab !== 'mine';

    setIsPublicMode(shouldBePublic);

    let query = supabase.from('reports').select('*');

    if (shouldBePublic) {
      query = query.eq('is_public', true).eq('is_deleted', false);
    } else {
      query = query.eq('user_id', user.id).eq('is_deleted', false);
    }

    const { data, error } = await query.order('date', { ascending: false });

    let rows = data || [];
    if (!error && shouldBePublic) {
      rows = filterPublicLogbookFeedRows(rows);
      if (rows.length) {
        rows = await attachAuthorLabels(rows);
        if (user?.id) {
          const ownProfile = await fetchUserProfile(user.id);
          const ownName = typeof ownProfile?.display_name === 'string' ? ownProfile.display_name.trim() : '';
          if (ownName) {
            rows = rows.map((row) => (
              row.user_id === user.id
                ? { ...row, author_label: reportAuthorLabel(user.id, ownName) }
                : row
            ));
          }
        }
      }
    }

    if (!error && rows) {
      rows = await hydrateLogbookReportList(rows);
      setReports(sortLogbookFeedRows(rows));
      const dataYears = rows.map(r => new Date(r.date).getFullYear());
      const now = new Date();
      const baseYears = [now.getFullYear(), now.getFullYear() - 1];
      setAvailableYears([...new Set([...dataYears, ...baseYears])].sort((a, b) => b - a));
    }
    setLoading(false);
  }, [feedTab]);

  useEffect(() => { void loadData(); }, [loadData]);

  useEffect(() => {
    if (!user) return;
    const tab = feedTab;
    if (isGateoLogbookMyRecordsEnabled() && tab === 'mine') {
      setIsPublicMode(false);
      return;
    }
    setIsPublicMode(tab !== 'mine');
  }, [feedTab, user]);

  // 캘린더 및 통계 계산
  const displayCount = reports.filter(r =>
    new Date(r.date).getFullYear() === viewYear &&
    new Date(r.date).getMonth() === viewMonth
  ).length;

  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const lastDate = new Date(viewYear, viewMonth + 1, 0).getDate();
  const calendarDays = [];

  for (let i = 0; i < firstDay; i++) calendarDays.push({ day: null });
  for (let i = 1; i <= lastDate; i++) {
    const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
    const target = reports.find(r => r.date === dateStr);
    const isToday = today.getFullYear() === viewYear && today.getMonth() === viewMonth && today.getDate() === i;
    calendarDays.push({ day: i, active: !!target, reportId: target?.id, isToday });
  }

  // 그래프 트렌드 데이터 계산
  let trendData = [];
  if (graphMode === '6m') {
    for (let i = 5; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const count = reports.filter(r => new Date(r.date).getFullYear() === d.getFullYear() && new Date(r.date).getMonth() === d.getMonth()).length;
      trendData.push({ label: `${d.getMonth() + 1}월`, count });
    }
  } else {
    for (let m = 0; m < 12; m++) {
      const count = reports.filter(r => new Date(r.date).getFullYear() === graphYear && new Date(r.date).getMonth() === m).length;
      trendData.push({ label: `${m + 1}월`, count });
    }
  }

  const maxCount = Math.max(...trendData.map(t => t.count), 1);

  const handlePrevMonth = () => {
    if (viewMonth === 0) { setViewYear(viewYear - 1); setViewMonth(11); }
    else { setViewMonth(viewMonth - 1); }
  };
  const handleNextMonth = () => {
    if (viewMonth === 11) { setViewYear(viewYear + 1); setViewMonth(0); }
    else { setViewMonth(viewMonth + 1); }
  };

  return {
    loading, reports, viewYear, setViewYear, viewMonth, setViewMonth,
    displayCount, calendarDays, trendData, maxCount,
    graphMode, setGraphMode, graphYear, setGraphYear, availableYears,
    handlePrevMonth, handleNextMonth, isPublicMode, user
  };
};
