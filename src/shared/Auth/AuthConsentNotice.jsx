import { useTranslation } from 'react-i18next';

function ConsentSentence({ template, termsLabel, privacyLabel, onOpenTerms, onOpenPrivacy }) {
  const termsToken = '[[terms]]';
  const privacyToken = '[[privacy]]';
  const parts = template.split(/(\[\[terms\]\]|\[\[privacy\]\])/g);

  return (
    <p className="text-xs text-gray-500 text-center break-keep leading-relaxed">
      {parts.map((part, index) => {
        if (part === termsToken) {
          return (
            <button
              key={`terms-${index}`}
              type="button"
              data-testid="auth-consent-terms"
              className="underline underline-offset-2 text-gray-600 hover:text-gray-800"
              onClick={onOpenTerms}
            >
              {termsLabel}
            </button>
          );
        }
        if (part === privacyToken) {
          return (
            <button
              key={`privacy-${index}`}
              type="button"
              data-testid="auth-consent-privacy"
              className="underline underline-offset-2 text-gray-600 hover:text-gray-800"
              onClick={onOpenPrivacy}
            >
              {privacyLabel}
            </button>
          );
        }
        return <span key={`text-${index}`}>{part}</span>;
      })}
    </p>
  );
}

export default function AuthConsentNotice({ variant, onOpenTerms, onOpenPrivacy, showAgeNotice = false }) {
  const { t } = useTranslation();
  const template = variant === 'social'
    ? t('authPage.consent.social')
    : t('authPage.consent.email');

  return (
    <div className="mt-3 space-y-1" data-testid={variant === 'social' ? 'auth-consent-social' : 'auth-consent-email'}>
      <ConsentSentence
        template={template}
        termsLabel={t('authPage.consent.terms')}
        privacyLabel={t('authPage.consent.privacy')}
        onOpenTerms={onOpenTerms}
        onOpenPrivacy={onOpenPrivacy}
      />
      {showAgeNotice ? (
        <p className="text-xs text-gray-500 text-center break-keep leading-relaxed" data-testid="auth-consent-age">
          {t('authPage.consent.age')}
        </p>
      ) : null}
    </div>
  );
}
