import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export default function LogoHomeLink({ className, onClick, children }) {
  const { t } = useTranslation();
  return (
    <Link
      to="/"
      aria-label={t('layout.nav.logoHome')}
      className={className}
      onClick={onClick}
    >
      {children}
    </Link>
  );
}