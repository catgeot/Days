import React from 'react';
import { ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { GATEO_SOCIAL_ACCOUNTS } from './socialAccounts.js';

const LINK_CLASS =
  'inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm font-semibold text-white transition-colors hover:border-white/30 hover:bg-white/10';

/**
 * Header / inline links to verified GATEO social profiles (no analytics beacons).
 */
export default function SocialAccountOutboundLinks({ className = '', linkClassName = LINK_CLASS }) {
  const { t } = useTranslation();
  return (
    <div
      className={className}
      data-testid="social-account-outbound-links"
    >
      {GATEO_SOCIAL_ACCOUNTS.map((account) => {
        const label = t(`home.sitemapMenu.items.${account.labelKey}.label`);
        return (
          <a
            key={account.id}
            href={account.href}
            target="_blank"
            rel="noopener noreferrer"
            className={linkClassName}
            data-testid={`social-account-link-${account.id}`}
          >
            <span>{label}</span>
            <ExternalLink size={14} className="shrink-0 opacity-80" aria-hidden="true" />
          </a>
        );
      })}
    </div>
  );
}