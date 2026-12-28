import React from 'react';
import { Loader2 } from 'lucide-react';

interface GoogleSignInButtonProps {
  label: string;
  loadingLabel: string;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'member' | 'admin';
  onClick: () => void;
}

export function GoogleSignInButton({
  label,
  loadingLabel,
  loading = false,
  disabled = false,
  variant: _variant = 'member',
  onClick,
}: GoogleSignInButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      onClick={onClick}
      className="w-full inline-flex items-center justify-center gap-2.5 py-2.5 px-4 border border-[#E8E1D2] bg-white hover:bg-[#FBF7EE] hover:border-[#C69736] text-[#1F1B16] disabled:opacity-60 disabled:cursor-not-allowed text-xs font-semibold rounded-lg min-h-[42px] transition-colors shadow-xs"
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin text-[#9A6F18] shrink-0" />
      ) : (
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.27 14.29A7.18 7.18 0 0 1 4.9 12c0-.79.14-1.57.37-2.29V6.62H1.29A11.98 11.98 0 0 0 0 12c0 1.92.46 3.74 1.29 5.38l3.98-3.09Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
          />
        </svg>
      )}
      <span>{loading ? loadingLabel : label}</span>
    </button>
  );
}
