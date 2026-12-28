import React from 'react';

interface ChurchLogoProps {
  logoUrl?: string;
  churchName?: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'light' | 'dark';
  showText?: boolean;
}

export function ChurchLogo({
  logoUrl,
  churchName = 'Ministério Reavivamento, Cura e Libertação',
  size = 'md',
  variant = 'dark',
  showText = true,
}: ChurchLogoProps) {
  const dim = size === 'sm' ? 'h-9 w-9' : size === 'lg' ? 'h-14 w-14' : 'h-10 w-10';
  const textColor = variant === 'light' ? 'text-white' : 'text-[#172033]';
  const subColor = variant === 'light' ? 'text-[#BFD0FB]' : 'text-[#1C4FD6]';

  return (
    <div className="flex items-center gap-2.5 shrink-0 min-w-0">
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={churchName}
          referrerPolicy="no-referrer"
          className={`${dim} object-contain rounded-full border border-[#E2E8F0] bg-white p-0.5 shrink-0 shadow-xs`}
        />
      ) : (
        <svg
          viewBox="0 0 64 64"
          className={`${dim} shrink-0`}
          aria-hidden="true"
        >
          <circle
            cx="32"
            cy="32"
            r="30"
            fill="#1C4FD6"
            stroke="#172033"
            strokeWidth="2"
          />
          <circle
            cx="32"
            cy="32"
            r="25"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.3"
            strokeWidth="1"
          />
          {/* Flame of Revival */}
          <path
            d="M32 10C32 10 43 20 43 30C43 36.5 38.2 41.5 32 42.5C25.8 41.5 21 36.5 21 30C21 23 26.5 16.5 32 10Z"
            fill="#FF7B22"
          />
          <path
            d="M32 18C32 18 37.5 24 37.5 30C37.5 33.5 35 36.5 32 37.2C29 36.5 26.5 33.5 26.5 30C26.5 25.5 29.5 21.5 32 18Z"
            fill="#FFFFFF"
          />
          {/* Cross inside the flame */}
          <rect x="30.7" y="21" width="2.6" height="16" rx="1" fill="#172033" />
          <rect x="26.5" y="25.8" width="11" height="2.4" rx="1" fill="#172033" />
          {/* Open Word base */}
          <path
            d="M17 44.5C22 42.5 27.5 43.2 32 46C36.5 43.2 42 42.5 47 44.5V50C42 48.2 36.8 48.8 32 51.2C27.2 48.8 22 48.2 17 50V44.5Z"
            fill="#FFFFFF"
            stroke="#BFD0FB"
            strokeWidth="1.2"
          />
        </svg>
      )}
      {showText && (
        <div className="min-w-0">
          <span
            className={`block font-semibold tracking-tight leading-tight truncate ${
              size === 'sm' ? 'text-[13px]' : size === 'lg' ? 'text-lg' : 'text-sm'
            } ${textColor}`}
          >
            Ministério Reavivamento
          </span>
          <span
            className={`block text-[10px] font-medium uppercase tracking-[0.14em] truncate ${subColor}`}
          >
            Cura e Libertação
          </span>
        </div>
      )}
    </div>
  );
}
