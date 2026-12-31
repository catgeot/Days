import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

/**
 * Login/signup switch. `replace` keeps #1231 close/back from bouncing between auth screens.
 */
export default function AuthModeTabs({ mode, from, closeTo }) {
  const { t } = useTranslation();
  const location = useLocation();
  const search = location.search || '';
  const state = { from, closeTo };

  const tabClass = (active) =>
    `flex-1 border-b-2 px-2 py-2.5 text-center text-sm font-bold transition-colors ${
      active
        ? 'border-blue-600 text-blue-600'
        : 'border-transparent text-gray-500 hover:text-gray-800'
    }`;

  return (
    <div
      role="tablist"
      aria-label={t('authPage.tabs.label')}
      data-testid="auth-mode-tabs"
      className="mb-4 grid grid-cols-2 border-b border-gray-200"
    >
      <Link
        role="tab"
        aria-selected={mode === 'login'}
        data-testid="auth-mode-tab-login"
        to={{ pathname: '/auth/login', search }}
        replace
        state={state}
        className={tabClass(mode === 'login')}
        onClick={(event) => {
          if (mode === 'login') event.preventDefault();
        }}
      >
        {t('layout.auth.signIn')}
      </Link>
      <Link
        role="tab"
        aria-selected={mode === 'signup'}
        data-testid="auth-mode-tab-signup"
        to={{ pathname: '/auth/signup', search }}
        replace
        state={state}
        className={tabClass(mode === 'signup')}
        onClick={(event) => {
          if (mode === 'signup') event.preventDefault();
        }}
      >
        {t('layout.auth.signUp')}
      </Link>
    </div>
  );
}
