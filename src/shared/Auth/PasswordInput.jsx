import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, Lock } from 'lucide-react';

export default function PasswordInput({
  className = '',
  iconFocusClassName = 'group-focus-within:text-purple-500',
  ...inputProps
}) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const showLabel = t('authPage.common.showPassword');
  const hideLabel = t('authPage.common.hidePassword');
  const inputClassName = className.replace(/\bpr-3\b/g, 'pr-11').trim();
  const resolvedClassName = /\bpr-\d+\b/.test(inputClassName) ? inputClassName : `${inputClassName} pr-11`.trim();

  return (
    <div className="relative group">
      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
        <Lock size={16} className={`text-gray-400 transition-colors ${iconFocusClassName}`} />
      </div>
      <input
        {...inputProps}
        type={visible ? 'text' : 'password'}
        className={resolvedClassName}
      />
      <button
        type="button"
        className="absolute inset-y-0 right-0 flex items-center justify-center min-w-[40px] min-h-[40px] px-2 text-gray-400 hover:text-gray-600 focus:outline-none focus-visible:text-gray-700"
        aria-label={visible ? hideLabel : showLabel}
        aria-pressed={visible}
        onClick={() => setVisible((v) => !v)}
      >
        {visible ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
      </button>
    </div>
  );
}