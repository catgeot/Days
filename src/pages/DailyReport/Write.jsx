import React, { useEffect, useState } from 'react';
import { supabase } from '../../shared/api/supabase';
import { readSessionUser } from '../../shared/Auth/sessionUser.js';
import { Save, ArrowLeft, MapPin, Loader2, Image as ImageIcon, X, Sparkles, Undo2, Calendar, UserRoundPen } from 'lucide-react';
import { useParams, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { sanitizeAuthPostLoginPath } from '../../shared/Auth/authPostLoginPath.js';
import { stashAuthOAuthPostLoginPath } from '../../shared/Auth/authOAuthPostLoginStorage.js';
import { resolveGateCloseTo } from '../../shared/Auth/authCloseNavigation.js';
import { buildAuthLoginPath } from '../../shared/Auth/authReturnPath.js';
import { useTranslation } from 'react-i18next';

import { useLogbookMedia } from './hooks/useLogbookMedia';
import { useLogbookAI } from './hooks/useLogbookAI';
import { usePenNameContext } from './context/PenNameContext';
import {
  MOBILE_INPUT_TEXT_CLASS,
  useDeferredViewportSyncOnBlur,
} from '../../shared/hooks/useMobileInputViewport';
import LogbookStoryEditor from './components/LogbookStoryEditor';
import { canonicalPlaceWriteSlug } from '../Home/lib/placeSlugReadKeys.js';
import { resolveCanonicalPlace } from '../Home/lib/resolveCanonicalPlace.js';
import { gateCanonicalPlaceWriteKeyWithAlias } from '../../shared/place/placeWriteGateLookup.js';
import { uploadLogbookStorageImage } from './utils/uploadLogbookStorageImage.js';
import { signLogbookImageList } from './utils/logbookPrivateImages.js';

const Write = () => {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const isEditMode = Boolean(id);

  const getLocalDate = () => {
    const dateParam = searchParams.get('date');
    if (dateParam) return dateParam;

    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().split('T')[0];
  };

  const [date, setDate] = useState(getLocalDate());
  const [title, setTitle] = useState('');
  const [dek, setDek] = useState('');
  const [content, setContent] = useState('');
  const [mapLocation, setMapLocation] = useState('');
  const [existingPlaceSlug, setExistingPlaceSlug] = useState('');
  const [uploading, setUploading] = useState(false);
  const [reportIsPublic, setReportIsPublic] = useState(false);
  const [existingImagePreviews, setExistingImagePreviews] = useState([]);
  const [locationLoading, setLocationLoading] = useState(false);
  const [recentLocations, setRecentLocations] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [aiLoadingMsg, setAiLoadingMsg] = useState('');
  const { displayName: penName, setDisplayName: setPenName, loading: penLoading, saving: penSaving, save: savePenName, maxLen: penMaxLen, user: penUser } = usePenNameContext();
  const [penSaveHint, setPenSaveHint] = useState('');
  const handleFieldBlur = useDeferredViewportSyncOnBlur();

  const {
    imageFiles, previewUrls, existingImages, setExistingImages,
    handleImageChange, removeNewImage, removeExistingImage, heroImageUrl: mediaHeroUrl,
    isCompressing, compressProgress
  } = useLogbookMedia();
  const heroImageUrl = previewUrls[0] || existingImagePreviews[0] || mediaHeroUrl;

  const {
    isAILoading, backupData, handleAIPolish, handleRestoreBackup
  } = useLogbookAI(title, setTitle, content, setContent, date, mapLocation);

  useEffect(() => {
    const loadInitialData = async () => {
      const user = await readSessionUser();

      if (!user) {
        alert(t('logbook.common.loginRequired'));
        const returnTo = sanitizeAuthPostLoginPath(
          `${location.pathname}${location.search}`,
          '/blog/write',
        );
        stashAuthOAuthPostLoginPath(returnTo);
        navigate(buildAuthLoginPath(returnTo), {
          replace: true,
          state: { from: returnTo, closeTo: resolveGateCloseTo('/blog') },
        });
        return;
      }

      if (isEditMode && id) {
        const { data } = await supabase.from('reports').select('*').eq('id', id).eq('user_id', user.id).single();
        if (data) {
          setTitle(data.title);
          setDek(data.dek || '');
          setContent(data.content);
          setMapLocation(data.location);
          setExistingPlaceSlug(String(data.place_slug ?? '').trim());
          setDate(data.date);
          setExistingImages(data.images || []);
          setExistingImagePreviews(await signLogbookImageList(data.images || []));
          setReportIsPublic(Boolean(data.is_public));
        } else {
          alert(t('logbook.write.notFound'));
          navigate('/blog?tab=mine', { replace: true });
        }
      }

      if (user) {
        const { data: historyData } = await supabase.from('reports').select('location').eq('user_id', user.id).neq('location', null).neq('location', '').order('date', { ascending: false }).limit(20);
        if (historyData) {
          const uniqueLocs = [...new Set(historyData.map(item => item.location))].slice(0, 5);
          setRecentLocations(uniqueLocs);
        }
      }
    };
    loadInitialData();
  }, [id, isEditMode, setExistingImages, navigate]);

  useEffect(() => {
    if (isAILoading) {
      const msgs = [
        t('logbook.write.aiLoading.0'),
        t('logbook.write.aiLoading.1'),
        t('logbook.write.aiLoading.2'),
        t('logbook.write.aiLoading.3'),
      ];
      let i = 0;
      setAiLoadingMsg(msgs[0]);
      const timer = setInterval(() => {
        i = (i + 1) % msgs.length;
        setAiLoadingMsg(msgs[i]);
      }, 3000);
      return () => clearInterval(timer);
    }
  }, [isAILoading]);

  const handlePenNameSave = async () => {
    const { ok } = await savePenName();
    if (ok) {
      setPenSaveHint(t('logbook.write.penNameSaved'));
      setTimeout(() => setPenSaveHint(''), 2500);
      return;
    }
    alert(t('logbook.common.penNameSaveFail'));
  };

  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) return alert(t('logbook.write.geoUnsupported'));
    setLocationLoading(true);
    navigator.geolocation.getCurrentPosition(async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`);
          const data = await response.json();
          const addr = data.address;
          const displayAddress = [addr.city || addr.province || '', addr.borough || addr.district || '', addr.quarter || addr.neighbourhood || addr.suburb || ''].filter(Boolean).join(' ');
          setMapLocation(displayAddress || t('logbook.write.geoNone'));
        } catch { setMapLocation(t('logbook.write.geoFail')); } finally { setLocationLoading(false); }
      }, () => { setLocationLoading(false); alert(t('logbook.write.geoDenied')); }
    );
  };

  const handleSave = async () => {
    if (!title) return alert(t('logbook.write.titleRequired'));
    const user = await readSessionUser();
    if (!user) return alert(t('logbook.common.loginRequired'));

    setUploading(true);
    let finalImageUrls = [...existingImages];

    try {
      const uploadPromises = imageFiles.map((file) => uploadLogbookStorageImage(file, {
        isPublic: reportIsPublic,
        userId: user.id,
      }));

      const newUrls = await Promise.all(uploadPromises);
      finalImageUrls = [...finalImageUrls, ...newUrls];

      const trimmedDek = dek.trim();
      const locationLabel = mapLocation || t('logbook.common.locationUnknown');
      const canonical = resolveCanonicalPlace(locationLabel);
      const reportData = {
        title,
        dek: trimmedDek || null,
        content,
        location: locationLabel,
        place_slug: await (async () => {
          const raw = canonicalPlaceWriteSlug(canonical?.slug ? canonical : locationLabel) || '';
          const gated = raw ? await gateCanonicalPlaceWriteKeyWithAlias(supabase, raw) : { ok: false };
          if (gated.ok) return gated.slug;
          if (isEditMode && existingPlaceSlug) return existingPlaceSlug;
          return null;
        })(),
        date,
        images: finalImageUrls,
        weather: t('logbook.common.weatherSunny'),
        user_id: user.id,
      };

      if (isEditMode) {
        await supabase.from('reports').update(reportData).eq('id', id);
        navigate(`/blog/${id}`);
      } else {
        await supabase.from('reports').insert([reportData]);
        navigate('/blog?tab=mine');
      }
    } catch (error) {
      console.error("저장 실패:", error);
      alert(t('logbook.write.saveFail'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-gray-900 relative font-sans" onClick={() => setShowSuggestions(false)}>

      {heroImageUrl && (
        <div className="fixed inset-0 z-0 opacity-10 transition-opacity duration-1000 pointer-events-none">
          <img src={heroImageUrl} alt="Hero Background" className="w-full h-full object-cover blur-3xl scale-110" />
          <div className="absolute inset-0 bg-gradient-to-b from-white/40 via-white/80 to-white"></div>
        </div>
      )}

      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-2xl border-b border-gray-200 px-4 sm:px-8 py-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(isEditMode ? `/blog/${id}` : '/blog')} className="text-gray-500 hover:text-gray-900 transition-all p-2.5 bg-gray-100 rounded-xl border border-gray-200 hover:border-gray-300">
            <ArrowLeft size={20} />
          </button>
          <div>
            <h2 className="text-lg font-bold text-gray-900 tracking-tight">
              {isEditMode ? t('logbook.write.editTitle') : t('logbook.write.newTitle')}
            </h2>
            <p className="text-[10px] text-blue-500 font-mono uppercase tracking-widest mt-0.5">{t('logbook.write.terminal')}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {backupData && (
            <button onClick={handleRestoreBackup} className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-gray-600 bg-gray-100/80 rounded-full border border-gray-200 hover:bg-gray-200 transition-all">
              <Undo2 size={14} /> <span className="hidden sm:inline">{t('logbook.write.restore')}</span>
            </button>
          )}
          <button onClick={handleSave} disabled={uploading || isAILoading || isCompressing} className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-2.5 rounded-full font-black text-xs sm:text-sm flex items-center gap-2 shadow-[0_0_20px_rgba(37,99,235,0.4)] hover:shadow-blue-500/60 active:scale-95 transition-all disabled:opacity-50">
            {uploading ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            <span>{isEditMode ? t('logbook.write.update') : t('logbook.write.saveToGateo')}</span>
          </button>
        </div>
      </header>

      <main className="relative z-10 max-w-4xl mx-auto pt-10 pb-32 px-4 sm:px-8 flex flex-col gap-12">

        <section className="flex flex-col gap-6">
          <div className="flex items-center gap-3 mb-2">
            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-blue-100 border border-blue-200 text-[10px] font-black text-blue-600">01</span>
            <h3 className="text-xs font-black text-gray-500 uppercase tracking-[0.2em]">{t('logbook.write.sectionBasics')}</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-gray-50/80 backdrop-blur-md border border-gray-200 rounded-2xl p-5 hover:border-gray-300 transition-all focus-within:border-blue-400 focus-within:bg-blue-50/50">
              <label className="flex items-center gap-2 text-[10px] font-bold text-gray-500 mb-3 uppercase tracking-widest">
                <Calendar size={12} /> Travel Date
              </label>
              <input type="date" className="w-full bg-transparent outline-none text-xl font-bold text-gray-900 transition-colors" value={date} onChange={(e) => setDate(e.target.value)} disabled={isAILoading || isCompressing} />
            </div>

            <div className="bg-gray-50/80 backdrop-blur-md border border-gray-200 rounded-2xl p-5 hover:border-gray-300 transition-all focus-within:border-blue-400 focus-within:bg-blue-50/50 relative" onClick={(e) => e.stopPropagation()}>
              <div className="flex justify-between items-center mb-3">
                <label className="flex items-center gap-2 text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                  <MapPin size={12} /> Location
                </label>
                <button type="button" onClick={handleGetCurrentLocation} disabled={locationLoading} className="text-[10px] font-bold text-blue-500 hover:text-blue-600 transition-colors flex items-center gap-1">
                   {locationLoading ? <Loader2 size={10} className="animate-spin" /> : t('logbook.write.findLocation')}
                </button>
              </div>
              <input type="text" className="w-full bg-transparent outline-none text-xl font-bold text-gray-900 placeholder-gray-400 transition-colors" value={mapLocation} onChange={(e) => setMapLocation(e.target.value)} onFocus={() => setShowSuggestions(true)} onBlur={handleFieldBlur} placeholder={t('logbook.write.locationPlaceholder')} autoComplete="off" disabled={isAILoading || isCompressing} />
              {showSuggestions && recentLocations.length > 0 && (
                <div className="absolute z-50 left-0 right-0 top-full mt-2 bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden backdrop-blur-xl">
                   {recentLocations.map((loc, idx) => (<div key={idx} className="px-4 py-3 text-sm text-gray-700 hover:bg-gray-100 cursor-pointer flex items-center gap-3 transition-all" onClick={() => { setMapLocation(loc); setShowSuggestions(false); }}><MapPin size={14} className="opacity-50" />{loc}</div>))}
                </div>
              )}
            </div>
          </div>

          <div className="bg-gray-50/80 backdrop-blur-md border border-gray-200 rounded-2xl p-5 hover:border-gray-300 transition-all focus-within:border-blue-400 focus-within:bg-blue-50/50">
            <div className="flex items-center gap-2 mb-3">
              <UserRoundPen size={14} className="text-blue-500 shrink-0" />
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                {t('logbook.write.penNameLabel')}
              </label>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
              <input
                type="text"
                value={penName}
                onChange={(e) => setPenName(e.target.value.slice(0, penMaxLen))}
                disabled={penLoading}
                placeholder={penUser?.email ? t('logbook.write.penNamePlaceholder', { name: penUser.email.split('@')[0] }) : t('logbook.profile.nicknamePlaceholder')}
                className={`flex-1 min-w-0 ${MOBILE_INPUT_TEXT_CLASS} font-semibold text-gray-900 bg-transparent outline-none border border-gray-200 rounded-xl px-3 py-2 focus:border-blue-400 focus:ring-1 focus:ring-blue-200`}
                maxLength={penMaxLen}
                autoComplete="nickname"
                onBlur={handleFieldBlur}
              />
              <button
                type="button"
                onClick={handlePenNameSave}
                disabled={penLoading || penSaving}
                className="shrink-0 px-4 py-2 text-xs font-black bg-blue-600 text-white rounded-xl hover:bg-blue-500 disabled:opacity-50"
              >
                {penSaving ? t('logbook.write.penNameSaving') : t('logbook.write.penNameSave')}
              </button>
            </div>
            <p className="text-[10px] text-gray-400 mt-2 leading-relaxed break-keep">
              {t('logbook.write.penNameHint')}
            </p>
            {penSaveHint && <p className="text-[10px] font-bold text-emerald-600 mt-1.5">{penSaveHint}</p>}
          </div>
        </section>

        <section className="flex flex-col gap-6">
          <div className="flex items-center gap-3 mb-2">
            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-blue-100 border border-blue-200 text-[10px] font-black text-blue-600">02</span>
            <h3 className="text-xs font-black text-gray-500 uppercase tracking-[0.2em]">{t('logbook.write.sectionMoments')}</h3>
          </div>

          <div className="bg-gray-50/80 backdrop-blur-md border border-gray-200 rounded-3xl p-6 sm:p-8 hover:border-gray-300 transition-all relative">
            {isCompressing && (
              <div className="absolute inset-0 z-20 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center text-blue-600 rounded-3xl">
                <Loader2 size={36} className="animate-spin mb-4" />
                <p className="font-bold text-sm">{t('logbook.write.compressing')}</p>
                <p className="text-[10px] text-blue-500 mt-2 font-mono">{t('logbook.write.progress', { current: compressProgress.current, total: compressProgress.total })}</p>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-4">
              {existingImages.map((url, idx) => (
                <div key={`exist-${idx}`} className="relative aspect-square group">
                  <img src={existingImagePreviews[idx] || url} className="w-full h-full object-cover rounded-2xl border border-gray-200 group-hover:border-gray-300 transition-all" />
                  <button onClick={() => {
                    removeExistingImage(idx);
                    setExistingImagePreviews((prev) => prev.filter((_, i) => i !== idx));
                  }} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1.5 shadow-md scale-0 group-hover:scale-100 transition-transform"><X size={12} /></button>
                </div>
              ))}
              {previewUrls.map((url, idx) => (
                <div key={`new-${idx}`} className="relative aspect-square group">
                  <img src={url} className="w-full h-full object-cover rounded-2xl border border-blue-300 group-hover:border-blue-400 transition-all" />
                  <button onClick={() => removeNewImage(idx)} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1.5 shadow-md scale-0 group-hover:scale-100 transition-transform"><X size={12} /></button>
                </div>
              ))}
              {(existingImages.length + previewUrls.length) < 10 && (
                <label className="aspect-square border-2 border-dashed border-gray-300 rounded-2xl flex flex-col items-center justify-center cursor-pointer hover:border-blue-400 hover:bg-blue-50 text-gray-400 hover:text-blue-500 transition-all group">
                  <ImageIcon size={28} className="mb-2 group-hover:scale-110 transition-transform" />
                  <span className="text-[10px] font-black uppercase tracking-wider text-center">Add Moment</span>
                  <input type="file" accept="image/*" multiple onChange={(e) => handleImageChange(e, isAILoading)} className="hidden" disabled={isAILoading || isCompressing} />
                </label>
              )}
            </div>
            <p className="text-[10px] text-gray-500 mt-6 text-center font-bold tracking-widest uppercase">Max 10 images / High-Quality Compression Applied</p>
          </div>
        </section>

        <section className="flex flex-col gap-6">
          <div className="flex items-center gap-3 mb-2">
            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-blue-100 border border-blue-200 text-[10px] font-black text-blue-600">03</span>
            <h3 className="text-xs font-black text-gray-500 uppercase tracking-[0.2em]">{t('logbook.write.sectionStory')}</h3>
          </div>

          <div className="flex flex-col gap-4">
            <div className="bg-gray-50/80 backdrop-blur-md border border-gray-200 rounded-3xl p-6 sm:p-8 focus-within:border-blue-400 transition-all flex flex-col gap-4">
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2 block">
                  {t('logbook.write.titleFieldLabel')}
                </label>
                <input
                  type="text"
                  className={`w-full bg-transparent outline-none text-xl sm:text-2xl font-semibold text-gray-900 placeholder-gray-400 tracking-tight break-keep ${MOBILE_INPUT_TEXT_CLASS}`}
                  placeholder={t('logbook.write.titlePlaceholder')}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onBlur={handleFieldBlur}
                  disabled={isAILoading || isCompressing}
                />
                <p className="text-[11px] text-gray-500 mt-2 leading-relaxed break-keep">
                  {t('logbook.write.titleHint')}
                </p>
              </div>
              <div className="border-t border-gray-200/80 pt-4">
                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2 block">
                  {t('logbook.write.dekLabel')}
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  className={`w-full bg-transparent outline-none text-base font-normal text-gray-800 placeholder-gray-400 leading-relaxed resize-y min-h-[3.5rem] break-keep ${MOBILE_INPUT_TEXT_CLASS}`}
                  placeholder={t('logbook.write.dekPlaceholder')}
                  value={dek}
                  onChange={(e) => setDek(e.target.value)}
                  onBlur={handleFieldBlur}
                  disabled={isAILoading || isCompressing}
                />
                <p className="text-[10px] text-gray-400 mt-1.5 leading-relaxed break-keep">
                  {t('logbook.write.dekHint')}
                </p>
              </div>
            </div>

            <div className="bg-gray-50/80 backdrop-blur-md border border-gray-200 rounded-3xl p-6 sm:p-8 focus-within:border-blue-400 transition-all relative min-h-[500px] flex flex-col">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">Storytelling</label>

              {isAILoading && (
                <div className="absolute inset-0 z-20 bg-white/80 backdrop-blur-md flex flex-col items-center justify-center text-purple-600 rounded-3xl">
                  <Loader2 size={40} className="animate-spin mb-6" />
                  <p className="font-black text-sm animate-pulse text-center px-8 tracking-tight">{aiLoadingMsg}</p>
                </div>
              )}

              <LogbookStoryEditor
                content={content}
                onChange={setContent}
                onBlur={handleFieldBlur}
                disabled={isAILoading || isCompressing}
                galleryImages={[...existingImages, ...previewUrls]}
                previewImages={[...existingImagePreviews, ...previewUrls]}
                uploadIsPublic={reportIsPublic}
                aiToolbar={(
                  <div className="flex gap-2 shrink-0">
                    <button type="button" onClick={() => handleAIPolish('essay', imageFiles)} disabled={isAILoading || isCompressing} className="group flex items-center gap-2 px-4 py-2 bg-purple-50 border border-purple-200 text-purple-600 rounded-full text-[10px] font-black hover:bg-purple-100 hover:text-purple-700 transition-all">
                      <Sparkles size={12} className="group-hover:animate-spin" /> {t('logbook.write.aiEssay')}
                    </button>
                    <button type="button" onClick={() => handleAIPolish('sns', imageFiles)} disabled={isAILoading || isCompressing} className="group flex items-center gap-2 px-4 py-2 bg-pink-50 border border-pink-200 text-pink-600 rounded-full text-[10px] font-black hover:bg-pink-100 hover:text-pink-700 transition-all">
                      <Sparkles size={12} className="group-hover:animate-pulse" /> {t('logbook.write.aiSns')}
                    </button>
                  </div>
                )}
              />
            </div>
          </div>
        </section>

      </main>
    </div>
  );
};

export default Write;
