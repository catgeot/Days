import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../api/supabase';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, Check, X } from 'lucide-react';
import PasswordInput from './PasswordInput';
import Logo from '../../pages/Home/components/Logo';
import LogoHomeLink from '../layout/LogoHomeLink';
import AuthFieldHint from './AuthFieldHint';
import { MOBILE_INPUT_TEXT_CLASS } from '../hooks/useMobileInputViewport';
import { resetIosZoomAfterInput } from '../lib/mobileViewport';
import { mapAuthErrorMessage } from './authErrorMessage.js';
import {
  PASSWORD_MIN_LENGTH,
  koreanPasswordUpdateError,
  validateNewPassword,
} from './passwordChange.js';

function readRecoveryLinkError() {
  if (typeof window === 'undefined') return false;
  const hash = new URLSearchParams(String(window.location.hash || '').replace(/^#/, ''));
  const search = new URLSearchParams(window.location.search || '');
  const error = `${hash.get('error') || ''} ${hash.get('error_code') || ''} ${search.get('error') || ''} ${search.get('error_code') || ''} ${hash.get('error_description') || ''}`;
  return /otp_expired|access_denied|expired|invalid/i.test(error);
}

const UpdatePassword = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [ok, setOk] = useState(false);
  const [expired, setExpired] = useState(() => readRecoveryLinkError());
  const recoveryRef = useRef(false);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') recoveryRef.current = true;
    });

    let cancelled = false;
    const ensureSession = async () => {
      if (readRecoveryLinkError()) {
        if (!cancelled) setExpired(true);
        return;
      }
      const first = await supabase.auth.getSession();
      if (cancelled) return;
      if (first.data.session) return;
      await new Promise((resolve) => setTimeout(resolve, 600));
      if (cancelled) return;
      const second = await supabase.auth.getSession();
      if (cancelled) return;
      if (!second.data.session) {
        setExpired(true);
      }
    };
    void ensureSession();

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  const handleUpdate = async (e) => {
    e.preventDefault();
    setError('');
    setPasswordError('');
    setConfirmError('');
    const checked = validateNewPassword(password, confirm);
    if (!checked.ok) {
      if (checked.code === 'blank') {
        if (!String(password ?? '').trim()) setPasswordError(t('authPage.validation.passwordRequired'));
        if (!String(confirm ?? '').trim()) setConfirmError(t('authPage.validation.passwordRequired'));
        setError(t('authPage.updatePassword.blank'));
      } else if (checked.code === 'short') {
        setPasswordError(t('authPage.validation.passwordShort'));
        setError(t('authPage.updatePassword.tooShort'));
      } else {
        setConfirmError(t('authPage.updatePassword.mismatch'));
        setError(t('authPage.updatePassword.mismatch'));
      }
      return;
    }
    setLoading(true);

    try {
      const { error: updateError } = await supabase.auth.updateUser({ password: checked.password });
      if (updateError) throw updateError;

      resetIosZoomAfterInput();
      if (recoveryRef.current) {
        await supabase.auth.signOut();
        navigate('/auth/login', {
          replace: true,
          state: { passwordUpdated: true },
        });
        return;
      }
      setOk(true);
      window.setTimeout(() => navigate('/'), 1200);
    } catch (err) {
      const mapped = koreanPasswordUpdateError(err, t);
      setError(mapped === t('authPage.updatePassword.fail') ? mapAuthErrorMessage(err, t, 'authPage.updatePassword.fail') : mapped);
    } finally {
      setLoading(false);
    }
  };

  if (expired) {
    return (
      <div className="min-h-screen bg-slate-800 flex items-center justify-center p-4 font-sans relative overflow-hidden">
        <div className="absolute top-[-20%] right-[-10%] w-[400px] h-[400px] bg-purple-500/20 rounded-full blur-[100px] pointer-events-none"></div>
        <div className="w-full max-w-sm bg-white/95 backdrop-blur-xl border border-gray-200 p-6 rounded-3xl shadow-2xl relative z-10">
          <button
            type="button"
            onClick={() => navigate('/auth/login')}
            className="absolute top-3 right-3 p-1.5 text-gray-400 hover:text-gray-800 hover:bg-gray-100/50 rounded-full transition-all z-50"
            title={t('authPage.login.backTitle')}
          >
            <X size={18} />
          </button>
          <div className="text-center mb-5">
            <div className="flex justify-center mb-2 scale-110">
              <LogoHomeLink>
                <Logo />
              </LogoHomeLink>
            </div>
            <h2 className="text-xl font-bold text-gray-900">{t('authPage.updatePassword.title')}</h2>
            <p className="text-xs text-gray-500 mt-1 break-keep">{t('authPage.updatePassword.needReauth')}</p>
          </div>
          <p className="text-xs text-red-600 font-medium break-keep text-center mb-4">
            {t('authPage.updatePassword.expiredNotice')}
          </p>
          <Link
            to="/auth/forgot-password"
            className="w-full bg-blue-600 border border-transparent text-white text-sm font-bold py-2.5 rounded-lg shadow-sm hover:bg-blue-500 transition-all duration-300 flex items-center justify-center"
          >
            {t('authPage.updatePassword.resendMail')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-800 flex items-center justify-center p-4 font-sans relative overflow-hidden">
      <div className="absolute top-[-20%] right-[-10%] w-[400px] h-[400px] bg-purple-500/20 rounded-full blur-[100px] pointer-events-none"></div>

      <div className="w-full max-w-sm bg-white/95 backdrop-blur-xl border border-gray-200 p-6 rounded-3xl shadow-2xl relative z-10">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="absolute top-3 right-3 p-1.5 text-gray-400 hover:text-gray-800 hover:bg-gray-100/50 rounded-full transition-all z-50"
          title={t('authPage.login.backTitle')}
        >
          <X size={18} />
        </button>

        <div className="text-center mb-5">
          <div className="flex justify-center mb-2 scale-110">
            <LogoHomeLink>
              <Logo />
            </LogoHomeLink>
          </div>
          <h2 className="text-xl font-bold text-gray-900">{t('authPage.updatePassword.title')}</h2>
          <p className="text-xs text-gray-500 mt-1">{t('authPage.updatePassword.signedInSubtitle')}</p>
        </div>

        <form onSubmit={handleUpdate} className="space-y-4" noValidate>
          <div className="space-y-1">
            <label htmlFor="auth-update-password" className="text-[10px] font-bold text-gray-500 ml-1">{t('authPage.updatePassword.newPassword')}</label>
            <PasswordInput
              id="auth-update-password"
              minLength={PASSWORD_MIN_LENGTH}
              className={`w-full bg-white/80 border border-gray-200 rounded-lg py-2.5 pl-9 pr-3 ${MOBILE_INPUT_TEXT_CLASS} text-gray-900 placeholder-gray-400 focus:outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-400 transition-all`}
              placeholder={t('authPage.updatePassword.placeholder')}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              aria-invalid={passwordError ? 'true' : 'false'}
              aria-describedby={passwordError ? 'auth-update-password-error' : undefined}
            />
            <AuthFieldHint id="auth-update-password-error">{passwordError}</AuthFieldHint>
          </div>

          <div className="space-y-1">
            <label htmlFor="auth-update-password-confirm" className="text-[10px] font-bold text-gray-500 ml-1">{t('authPage.updatePassword.confirmPassword')}</label>
            <PasswordInput
              id="auth-update-password-confirm"
              minLength={PASSWORD_MIN_LENGTH}
              className={`w-full bg-white/80 border border-gray-200 rounded-lg py-2.5 pl-9 pr-3 ${MOBILE_INPUT_TEXT_CLASS} text-gray-900 placeholder-gray-400 focus:outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-400 transition-all`}
              placeholder={t('authPage.updatePassword.confirmPlaceholder')}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              aria-invalid={confirmError ? 'true' : 'false'}
              aria-describedby={confirmError ? 'auth-update-password-confirm-error' : undefined}
            />
            <AuthFieldHint id="auth-update-password-confirm-error">{confirmError}</AuthFieldHint>
          </div>

          {error ? (
            <p className="text-xs text-red-600 font-medium break-keep px-0.5">{error}</p>
          ) : null}
          {ok ? (
            <p className="text-xs text-emerald-600 font-medium break-keep px-0.5">
              {t('authPage.updatePassword.successStay')}
            </p>
          ) : null}

          <button type="submit" disabled={loading || ok} className="w-full bg-gradient-to-r from-blue-500 to-purple-500 text-white text-sm font-bold py-2.5 rounded-lg shadow-sm hover:scale-[1.02] transition-all flex items-center justify-center gap-1.5 disabled:opacity-50">
            {loading ? <Loader2 size={16} className="animate-spin" /> : <>{t('authPage.updatePassword.submit')} <Check size={14} /></>}
          </button>
        </form>
      </div>
    </div>
  );
};

export default UpdatePassword;
