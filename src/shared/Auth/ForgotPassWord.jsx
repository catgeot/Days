import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../api/supabase';
import { Link } from 'react-router-dom';
import { Mail, Loader2, ArrowLeft, Send } from 'lucide-react';
import Logo from '../../pages/Home/components/Logo';
import LogoHomeLink from '../layout/LogoHomeLink';
import { MOBILE_INPUT_TEXT_CLASS } from '../hooks/useMobileInputViewport';
import AuthFieldHint from './AuthFieldHint';
import { mapAuthErrorMessage } from './authErrorMessage.js';
import { validateAuthEmail } from './authFormValidation.js';

const ForgotPassword = () => {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [emailError, setEmailError] = useState('');

  const handleResetPassword = async (e) => {
    e.preventDefault();
    const emailCode = validateAuthEmail(email);
    if (emailCode === 'required') {
      setEmailError(t('authPage.validation.emailRequired'));
      setMessage(null);
      return;
    }
    if (emailCode === 'invalid') {
      setEmailError(t('authPage.validation.emailInvalid'));
      setMessage(null);
      return;
    }
    setEmailError('');
    setLoading(true);
    setMessage(null);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/update-password`,
      });

      if (error) throw error;
      setMessage({ type: 'success', text: t('authPage.forgot.success') });
    } catch (error) {
      setMessage({ type: 'error', text: mapAuthErrorMessage(error, t) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-800 flex items-center justify-center p-4 font-sans relative overflow-hidden">
      <div className="absolute top-[-20%] left-[-10%] w-[400px] h-[400px] bg-blue-500/20 rounded-full blur-[100px] pointer-events-none"></div>

      <div className="w-full max-w-sm bg-white/95 backdrop-blur-xl border border-gray-200 p-6 rounded-3xl shadow-2xl relative z-10">

        <div className="text-center mb-5">
          <div className="flex justify-center mb-2 scale-110">
            <LogoHomeLink>
              <Logo />
            </LogoHomeLink>
          </div>
          <h2 className="text-xl font-bold text-gray-900">{t('authPage.forgot.title')}</h2>
          <p className="text-xs text-gray-500 mt-1">{t('authPage.forgot.subtitle')}</p>
        </div>

        {message && (
          <div className={`p-3 rounded-xl mb-5 text-xs font-bold text-center ${message.type === 'success' ? 'bg-blue-50 text-blue-600 border border-blue-200' : 'bg-red-50 text-red-600 border border-red-200'}`}>
            {message.text}
          </div>
        )}

        <form onSubmit={handleResetPassword} className="space-y-4" noValidate>
          <div className="space-y-1">
            <label htmlFor="auth-forgot-email" className="text-[10px] font-bold text-gray-500 ml-1">{t('authPage.common.email')}</label>
            <div className="relative group">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Mail size={16} className="text-gray-400 group-focus-within:text-blue-500 transition-colors" />
              </div>
              <input
                id="auth-forgot-email"
                type="email"
                className={`w-full bg-white/80 border border-gray-200 rounded-lg py-2.5 pl-9 pr-3 ${MOBILE_INPUT_TEXT_CLASS} text-gray-900 placeholder-gray-400 focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 transition-all`}
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={emailError ? 'true' : 'false'}
                aria-describedby={emailError ? 'auth-forgot-email-error' : undefined}
              />
            </div>
            <AuthFieldHint id="auth-forgot-email-error">{emailError}</AuthFieldHint>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 border border-transparent text-white text-sm font-bold py-2.5 rounded-lg shadow-sm hover:bg-blue-500 hover:shadow-[0_0_15px_rgba(59,130,246,0.3)] transition-all duration-300 flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed group"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <>{t('authPage.forgot.submit')} <Send size={14} className="group-hover:translate-x-1 transition-transform" /></>}
          </button>
        </form>

        <div className="mt-6 text-center">
          <Link to="/auth/login" className="text-gray-500 hover:text-gray-900 text-xs flex items-center justify-center gap-1.5 transition-colors font-medium">
            <ArrowLeft size={14} /> {t('authPage.forgot.backToLogin')}
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
