import React from 'react';
import { LogIn } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const LogoPanelGuestSignInCard = ({ onSignIn, onSignUp }) => {
  const { t } = useTranslation();

  return (
    <section
      className="flex flex-col gap-3 rounded-2xl border border-amber-500/55 bg-gradient-to-br from-[#151d2e] to-[#101521] p-5"
      data-testid="logo-panel-guest-sign-in-card"
    >
      <h3 className="text-xl font-bold tracking-tight text-white">{t('home.logoPanel.signInTitle')}</h3>
      <p className="text-sm leading-relaxed text-gray-300">{t('home.logoPanel.signInBody')}</p>
      <button
        type="button"
        onClick={onSignIn}
        className="group flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-base font-bold text-white shadow-lg shadow-blue-900/30 transition-colors hover:bg-blue-500"
      >
        <LogIn size={18} className="transition-transform group-hover:-translate-x-0.5" />
        {t('home.logoPanel.signIn')}
      </button>
      <p className="text-center text-sm text-gray-300">
        {t('home.logoPanel.signUpPrompt')}{' '}
        <button
          type="button"
          onClick={onSignUp}
          data-testid="logo-panel-guest-sign-up"
          className="font-bold text-white underline underline-offset-2 hover:text-blue-200"
        >
          {t('home.logoPanel.signUp')}
        </button>
      </p>
    </section>
  );
};

export default LogoPanelGuestSignInCard;
