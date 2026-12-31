// src/pages/DailyReport/Detail.jsx
// 🚨 [Fix/Subtraction] 수동 URL 복사 및 복잡한 토글 로직 제거
// 🚨 [New] Web Share API (navigator.share) 전면 도입으로 모바일 네이티브 공유 경험(카카오톡/인스타 연동) 최적화
// 🚨 [Safe Path] Web Share 미지원 환경(PC 등)을 위한 Clipboard Fallback(대비책) 구축

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { supabase } from '../../shared/api/supabase';
import { readSessionUser } from '../../shared/Auth/sessionUser.js';
import { ArrowUp, Trash2, MapPin, Copy, CheckCircle2, Lock, Share2 } from 'lucide-react';
import LogbookOwnerEditButton from './components/LogbookOwnerEditButton';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import LogbookBody from './components/LogbookBody';
import HorizontalDragScrollRow from '../../components/common/HorizontalDragScrollRow.jsx';
import LogbookArticleHead from './components/LogbookArticleHead';
import { formatLogbookDisplayDate } from '../../utils/logbookDisplayDate';
import { contentHasLogbookPhotoPlaceholders } from './utils/logbookMarkdownSnippet';
import { resolveLogbookContentImageAlt } from '../../utils/logbookImageAlt.js';
import { logbookHeroImageUrl, logbookImageUrlList } from '../../utils/logbookImageSrc';
import { hydrateLogbookReportMedia, publishPrivateLogbookMedia } from './utils/logbookPrivateImages.js';
import { removeOwnedLogbookStorage } from './utils/logbookReportStorageCleanup.js';
import LogbookResolvedImage from '../../components/LogbookResolvedImage.jsx';
import { fetchSamePlaceCount, logbookPlaceKey, logbookReadingMinutes } from '../../utils/logbookReadingMeta';
import LogbookReadFacts from './components/LogbookReadFacts';
import AppOutlineBackButton from '../../shared/navigation/AppOutlineBackButton';
import { LOGBOOK_ARTICLE_PAGE_PAD } from './logbookArticleClearance.js';
import { hardNavigateAppBack } from '../../shared/navigation/hardAppBack';
import {
  ARTICLE_DASHBOARD_SCROLL_SELECTOR,
  consumeArticleNestedScroll,
  peekArticleNestedScroll,
} from '../../shared/navigation/logbookDetailBack.js';

function escapeHtmlAttr(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;');
}

function findScrollParent(el) {
  let node = el?.parentElement;
  while (node && node !== document.body) {
    const style = window.getComputedStyle(node);
    const overflowY = style.overflowY;
    if (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') {
      return node;
    }
    node = node.parentElement;
  }
  return null;
}

const detailToolbarBtnClass = 'shrink-0 whitespace-nowrap';

const Detail = () => {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();

  const [report, setReport] = useState(null);
  const [isCopied, setIsCopied] = useState(false);
  const [isPublic, setIsPublic] = useState(false);
  const [placeCount, setPlaceCount] = useState(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [failedGallerySrcs, setFailedGallerySrcs] = useState(() => new Set());
  const rootRef = useRef(null);
  const scrollParentRef = useRef(null);
  const articleScrollHoldRef = useRef(false);
  if (typeof window !== 'undefined' && !articleScrollHoldRef.current) {
    const articlePath = `${window.location.pathname}${window.location.search}`;
    if (peekArticleNestedScroll(articlePath)?.kind === 'logbook-dashboard') {
      articleScrollHoldRef.current = true;
    }
  }

  useLayoutEffect(() => {
    if (!report || !articleScrollHoldRef.current) return undefined;
    const articlePath = `${window.location.pathname}${window.location.search}`;
    const nested = peekArticleNestedScroll(articlePath);
    if (!nested || nested.kind !== 'logbook-dashboard') return undefined;
    let frame = 0;
    let raf = 0;
    const tick = () => {
      const el = document.querySelector(ARTICLE_DASHBOARD_SCROLL_SELECTOR);
      if (el instanceof HTMLElement) el.scrollTop = nested.top;
      frame += 1;
      if (frame < 8) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const timer = window.setTimeout(() => {
      consumeArticleNestedScroll(articlePath);
    }, 1500);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [report]);

  const handleBack = useCallback(() => {
    hardNavigateAppBack({ fallback: '/blog?tab=mine' });
  }, []);

  useEffect(() => {
    setFailedGallerySrcs(new Set());
  }, [id]);

  useEffect(() => {
    const getOneReport = async () => {
      if (!id) {
        navigate('/blog?tab=mine', { replace: true });
        return;
      }

      const user = await readSessionUser();
      if (!user) {
        navigate('/', { replace: true });
        return;
      }

      const { data, error } = await supabase.from('reports').select('*').eq('id', id).eq('user_id', user.id).single();

      if (error || !data) {
        console.warn("[Safe Path] 존재하지 않거나 권한이 없는 기록입니다.");
        navigate('/blog?tab=mine', { replace: true });
      } else {
        const hydrated = await hydrateLogbookReportMedia(data);
        setReport({
          ...hydrated,
          storedImages: data.images,
          storedContent: data.content,
        });
        setIsPublic(data.is_public || false);
      }
    };
    getOneReport();
  }, [id, navigate]);

  useEffect(() => {
    if (!report?.user_id || !report.location) return undefined;
    let cancelled = false;
    setPlaceCount(null);
    void fetchSamePlaceCount(supabase, { location: report.location, userId: report.user_id }).then((count) => {
      if (!cancelled) setPlaceCount(count);
    });
    return () => {
      cancelled = true;
    };
  }, [report]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const scrollEl = findScrollParent(root) || document.documentElement;
    scrollParentRef.current = scrollEl;

    const readTop = () =>
      scrollEl === document.documentElement
        ? window.scrollY || document.documentElement.scrollTop || 0
        : scrollEl.scrollTop;

    const onScroll = () => setShowScrollTop(readTop() > 280);
    onScroll();

    const target = scrollEl === document.documentElement ? window : scrollEl;
    target.addEventListener('scroll', onScroll, { passive: true });
    return () => target.removeEventListener('scroll', onScroll);
  }, [report]);

  const scrollToTop = () => {
    const el = scrollParentRef.current;
    if (!el || el === document.documentElement) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    el.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async () => {
    if (window.confirm(t('logbook.detail.deleteConfirm'))) {
      const user = await readSessionUser();
      if (!user) return;

      const imagesForCleanup = report?.storedImages ?? report?.images;
      const contentForCleanup = report?.storedContent ?? report?.content;

      const { error } = await supabase.from('reports').delete().eq('id', id).eq('user_id', user.id);

      if(error) {
         console.error("삭제 실패:", error);
         alert(t('logbook.detail.deleteFail'));
         return;
      }

      void removeOwnedLogbookStorage(supabase, {
        images: imagesForCleanup,
        content: contentForCleanup,
        userId: user.id,
      });

      navigate('/blog?tab=mine', { replace: true });
    }
  };

  // 🚨 [New] 비공개(Lock) 강제 전환 핸들러
  const handleMakePrivate = async () => {
    if (window.confirm(t('logbook.detail.privateConfirm'))) {
      const user = await readSessionUser();
      if (!user) return;
      const { error } = await supabase.from('reports').update({ is_public: false }).eq('id', id).eq('user_id', user.id);
      if (!error) {
        setIsPublic(false);
      } else {
        alert(t('logbook.detail.privateFail'));
      }
    }
  };

  // 🚨 [New] 스마트 공유 핸들러 (Web Share API + Fallback)
  const handleSmartShare = async () => {
    const user = await readSessionUser();
    if (!user) return;

    // 1. [Pessimistic First] 비공개 상태면 DB부터 공개로 업데이트
    if (!isPublic) {
      const published = await publishPrivateLogbookMedia({
        ...report,
        images: report.storedImages || report.images,
        content: report.storedContent || report.content,
      });
      const { error } = await supabase.from('reports').update({
        is_public: true,
        images: published.images,
        content: published.content,
      }).eq('id', id).eq('user_id', user.id);
      if (error) return alert(t('logbook.detail.shareFail'));
      const hydrated = await hydrateLogbookReportMedia({ ...report, ...published, is_public: true });
      setReport({
        ...hydrated,
        storedImages: published.images,
        storedContent: published.content,
      });
      setIsPublic(true);
    }

    const shareUrl = `${window.location.origin}/p/${id}`;
    const shareData = {
      title: t('logbook.detail.shareTitle', { title: report.title }),
      text: t('logbook.detail.shareText'),
      url: shareUrl,
    };

    // 2. [Fact Check] 브라우저가 Web Share API를 지원하는가? (주로 모바일 환경)
    if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
      try {
        await navigator.share(shareData);
        // 공유 모달이 성공적으로 닫힘
      } catch (error) {
        // 사용자가 모달을 띄웠다가 그냥 닫은 경우(AbortError)는 에러창을 띄우지 않음 (UX 배려)
        if (error.name !== 'AbortError') {
          fallbackCopy(shareUrl);
        }
      }
    } else {
      // 3. 지원하지 않는 환경 (PC 브라우저 등) -> 클립보드 강제 복사
      fallbackCopy(shareUrl);
    }
  };

  // 🚨 [Safe Path] 복사 우회 로직
  const fallbackCopy = async (url) => {
    try {
      await navigator.clipboard.writeText(url);
      alert(t('logbook.detail.shareCopied', { url }));
    } catch {
      alert(t('logbook.detail.copyFail'));
    }
  };

  const handleExportBlog = async () => {
    if (!report) return;

    try {
      const images = report.images || [];
      const titleHtml = `<h2 style="color: #333; font-size: 24px; font-weight: bold;">${report.title}</h2>`;
      const metaHtml = `<p style="color: #666; font-size: 14px; margin-bottom: 20px;"><strong>${t('logbook.detail.exportDate')}</strong> ${report.date} | <strong>${t('logbook.detail.exportLocation')}</strong> ${report.location}</p><hr style="border: 0; border-top: 1px solid #eee; margin-bottom: 20px;" />`;

      let bodyHtml = '';
      const parts = report.content.split(/(\[사진\s*\d+\])/g);

      parts.forEach(part => {
        const match = part.match(/\[사진\s*(\d+)\]/);
        if (match) {
          const imgIndex = parseInt(match[1], 10) - 1;
          if (images[imgIndex]) {
            const exportAlt = escapeHtmlAttr(resolveLogbookContentImageAlt(
              report.content,
              images,
              imgIndex,
              t('logbook.detail.exportPhoto', { n: match[1] }),
            ));
            bodyHtml += `<div style="margin: 30px 0; text-align: center;"><img src="${images[imgIndex]}" alt="${exportAlt}" style="max-width: 100%; height: auto; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);" /></div>`;
          }
        } else if (part.trim()) {
          bodyHtml += `<p style="line-height: 1.8; color: #444; font-size: 16px; margin-bottom: 15px; white-space: pre-wrap;">${part}</p>`;
        }
      });

      const publicLinkHtml = isPublic ? `<p style="margin-top: 10px;"><a href="${window.location.origin}/p/${id}" style="color: #3b82f6; text-decoration: none;">${t('logbook.detail.exportViewWeb')}</a></p>` : '';
      const footerHtml = `<br/><blockquote style="border-left: 4px solid #3b82f6; padding-left: 14px; margin-top: 40px; color: #888; font-style: italic; background: #f8fafc; padding: 16px; border-radius: 0 8px 8px 0;">${t('logbook.detail.exportFooter')}<br/>🌐 https://gateo.kr${publicLinkHtml}</blockquote>`;

      const finalHtml = `<div style="font-family: sans-serif; max-width: 800px; margin: 0 auto;">${titleHtml}${metaHtml}${bodyHtml}${footerHtml}</div>`;
      const plainText = `${report.title}\n${t('logbook.detail.exportDate')} ${report.date} | ${t('logbook.detail.exportLocation')} ${report.location}\n\n${report.content}\n\n> ${t('logbook.detail.exportFooter')}\n> https://gateo.kr`;

      if (window.ClipboardItem) {
        const blobHtml = new Blob([finalHtml], { type: 'text/html' });
        const blobText = new Blob([plainText], { type: 'text/plain' });
        const clipboardItem = new window.ClipboardItem({ 'text/html': blobHtml, 'text/plain': blobText });
        await navigator.clipboard.write([clipboardItem]);
      } else {
        await navigator.clipboard.writeText(plainText);
      }

      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 3000);
    } catch (error) {
      console.error("클립보드 복사 실패:", error);
      alert(t('logbook.detail.clipboardFail'));
    }
  };

  if (!report) return <div className="min-h-screen bg-white p-10 flex justify-center items-center text-gray-400 animate-pulse">{t('logbook.common.syncingMemory')}</div>;

  const images = report.images || [];
  const galleryUrls = logbookImageUrlList(images);
  const heroImageUrl = logbookHeroImageUrl(images);
  const hasPlaceholders = contentHasLogbookPhotoPlaceholders(report.content);
  const visibleGalleryUrls = galleryUrls.filter((src) => !failedGallerySrcs.has(src));
  const placeKey = logbookPlaceKey(report.location);

  return (
    <div ref={rootRef} className={`min-h-screen bg-white text-gray-900 relative overflow-hidden font-sans ${LOGBOOK_ARTICLE_PAGE_PAD}`}>

      <AppOutlineBackButton
        onClick={handleBack}
        ariaLabel={t('logbook.public.backTitle')}
        title={t('logbook.public.backTitle')}
        logbookDetailBack
      />

      {heroImageUrl && (
        <div className="absolute inset-0 z-0 opacity-10 transition-opacity duration-700 pointer-events-none">
          <img src={heroImageUrl} alt="Hero" className="w-full h-full object-cover blur-3xl scale-110" />
          <div className="absolute inset-0 bg-gradient-to-b from-white/40 via-white/80 to-white"></div>
        </div>
      )}

      <div className="relative z-10 max-w-3xl mx-auto max-md:pt-[max(3rem,env(safe-area-inset-top,0px))] pt-8 sm:pt-12 px-4 sm:px-6">

        <HorizontalDragScrollRow
          data-logbook-detail-toolbar
          className="mb-8 flex max-[389px]:flex-wrap min-[390px]:flex-nowrap items-center justify-start gap-1.5 sm:gap-3 max-[389px]:overflow-x-visible min-[390px]:overflow-x-auto overflow-y-hidden max-w-full max-[389px]:pr-[3.75rem] min-[390px]:pr-[calc(2.75rem+max(1.25rem,env(safe-area-inset-right,0px))+0.5rem)] sm:pr-[calc(3rem+2rem+0.5rem)] sm:max-w-[calc(100%-3.5rem)]"
        >

            {/* 🚨 [New] 직관적인 공유하기 버튼 (가장 돋보이게 처리) */}
            <button
              type="button"
              data-logbook-detail-share
              onClick={handleSmartShare}
              className={`flex items-center gap-1.5 px-3 sm:px-5 py-2 rounded-full transition-all border text-sm font-bold bg-blue-600 hover:bg-blue-500 text-white shadow-sm hover:shadow-md border-transparent ${detailToolbarBtnClass}`}
            >
              <Share2 size={16} />
              <span className="hidden sm:inline">{t('logbook.detail.share')}</span>
              <span className="sm:hidden">{t('logbook.detail.shareShort')}</span>
            </button>

            {/* 🚨 [New] 비공개 전환 버튼 (공개 상태일 때만 슬쩍 나타나는 Safe Path) */}
            {isPublic && (
              <button
                type="button"
                onClick={handleMakePrivate}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-full transition-all text-xs font-medium text-gray-500 hover:text-red-500 hover:bg-red-50 ${detailToolbarBtnClass}`}
                title={t('logbook.detail.makePrivateTitle')}
              >
                <Lock size={14} />
                <span className="hidden sm:inline">{t('logbook.detail.makePrivate')}</span>
              </button>
            )}

            <div className="w-px h-6 bg-gray-200 my-auto mx-1 hidden md:block"></div>

            <button
              type="button"
              onClick={handleExportBlog}
              className={`flex items-center gap-1.5 px-2.5 sm:px-4 py-2 rounded-full transition-all border text-sm font-medium backdrop-blur-md ${detailToolbarBtnClass}
                ${isCopied
                  ? 'bg-green-50 text-green-600 border-green-200 shadow-sm'
                  : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100 hover:text-gray-900'}
              `}
            >
              {isCopied ? <CheckCircle2 size={16} /> : <Copy size={16} />}
              <span className="hidden sm:inline">{isCopied ? t('logbook.detail.copied') : t('logbook.detail.export')}</span>
            </button>

            <LogbookOwnerEditButton reportId={id} variant="compact" className={detailToolbarBtnClass} />
            <button
              type="button"
              data-logbook-detail-delete
              onClick={handleDelete}
              className={`flex items-center gap-1.5 bg-red-50 backdrop-blur-md text-red-500 px-2.5 sm:px-4 py-2 rounded-full hover:bg-red-100 transition-colors border border-red-100 text-sm font-medium ${detailToolbarBtnClass}`}
            >
              <Trash2 size={16} /> <span className="hidden sm:inline">{t('logbook.detail.delete')}</span>
            </button>
        </HorizontalDragScrollRow>

        <div className="bg-white/60 backdrop-blur-xl border border-gray-200 p-6 sm:p-10 rounded-3xl shadow-sm">
          <div className="flex flex-wrap items-center gap-3 mb-6">
            <span className="text-xs font-bold text-blue-600 bg-blue-50 border border-blue-100 px-3 py-1.5 rounded-full uppercase tracking-wider">{formatLogbookDisplayDate(report)}</span>
            <span className="text-gray-500 text-sm flex items-center gap-1 font-medium"><MapPin size={14} className="text-gray-400"/> {report.location}</span>
            <LogbookReadFacts
              tone="article"
              minutes={logbookReadingMinutes(report.content)}
              placeCount={placeCount}
              placeHref={placeKey ? `/blog?tab=mine&location=${encodeURIComponent(placeKey)}` : ''}
            />
          </div>

          <LogbookArticleHead report={report} includeContentLeadDek={false} />

          {!hasPlaceholders && visibleGalleryUrls.length > 0 && (
            <div className={`mb-10 grid gap-3 rounded-2xl overflow-hidden
              ${visibleGalleryUrls.length === 1 ? 'grid-cols-1' : ''}
              ${visibleGalleryUrls.length === 2 ? 'grid-cols-2' : ''}
              ${visibleGalleryUrls.length === 3 ? 'grid-cols-3' : ''}
              ${visibleGalleryUrls.length >= 4 ? 'grid-cols-2' : ''}
            `}>
              {visibleGalleryUrls.map((img, idx) => (
                <div key={img} className={`relative group ${visibleGalleryUrls.length === 1 ? 'aspect-video' : 'aspect-square'}`}>
                  <LogbookResolvedImage
                    src={img}
                    alt={resolveLogbookContentImageAlt(report.content, images, idx, t('logbook.common.attachment', { n: idx + 1 }))}
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-700 cursor-pointer border border-gray-200"
                    onClick={() => window.open(img, '_blank')}
                    onError={() => {
                      setFailedGallerySrcs((prev) => {
                        const next = new Set(prev);
                        next.add(img);
                        return next;
                      });
                    }}
                  />
                  <div className="absolute inset-0 bg-white/0 group-hover:bg-white/10 transition-colors pointer-events-none"></div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-8">
            <LogbookBody content={report.content} images={images} />
          </div>
        </div>

      </div>

      <button
        type="button"
        aria-label={t('logbook.curationPage.scrollTop')}
        onClick={scrollToTop}
        className={`fixed bottom-[max(1.25rem,calc(env(safe-area-inset-bottom)+0.75rem))] right-3 z-40 flex h-11 items-center gap-1 rounded-full border border-blue-500/50 bg-blue-600 px-3.5 text-white shadow-[0_4px_18px_rgba(37,99,235,0.4)] transition-all duration-300 ${
          showScrollTop
            ? 'pointer-events-auto translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-3 opacity-0'
        }`}
      >
        <ArrowUp size={18} strokeWidth={2.5} className="shrink-0" aria-hidden="true" />
        <span className="text-xs font-bold">{t('logbook.curationPage.scrollUp')}</span>
      </button>
    </div>
  );
};

export default Detail;
