import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { GATEO_SITEMAP_MENU_QUICK_LINK_KEYS } from './gateoSitemapMenuQuickLinkKeys.js';

export function useGateoSitemapMenuExpandAriaLabel() {
  const { t } = useTranslation();
  return useMemo(() => {
    const labels = GATEO_SITEMAP_MENU_QUICK_LINK_KEYS.map((key) =>
      t(`home.quickLinks.${key}.label`),
    );
    return `${t('home.quickLinks.expandMenu')} — ${labels.join(', ')}`;
  }, [t]);
}