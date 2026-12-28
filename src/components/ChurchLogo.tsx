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
  const dim = size === 'sm' ? 'h-9 w-9' : size === 'lg' ? 'h-14 w-14' : 'h-11 w-11';
  const textColor = variant === 'light' ? 'text-white' : 'text-[#123254]';
  const subColor = variant === 'light' ? 'text-[#D7E5E1]' : 'text-[#146C43]';

  return (
    <div className="flex items-center gap-3 shrink-0">
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={churchName}
          referrerPolicy="no-referrer"
          className={`${dim} object-contain rounded-full border border-[#C5A45B]/40 bg-white/90 p-0.5 shrink-0`}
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
            fill={variant === 'light' ? '#2C1E12' : '#49331F'}
            stroke="#C5A45B"
            strokeWidth="2.5"
          />
          <circle
            cx="32"
            cy="32"
            r="25"
            fill="none"
            stroke="#C5A45B"
            strokeOpacity="0.4"
            strokeWidth="1"
          />
          {/* Flame of Revival */}
          <path
            d="M32 10C32 10 43 20 43 30C43 36.5 38.2 41.5 32 42.5C25.8 41.5 21 36.5 21 30C21 23 26.5 16.5 32 10Z"
            fill="#C5A45B"
          />
          <path
            d="M32 18C32 18 37.5 24 37.5 30C37.5 33.5 35 36.5 32 37.2C29 36.5 26.5 33.5 26.5 30C26.5 25.5 29.5 21.5 32 18Z"
            fill="#F7F4ED"
          />
          {/* Cross inside the flame */}
          <rect x="30.7" y="21" width="2.6" height="16" rx="1" fill="#49331F" />
          <rect x="26.5" y="25.8" width="11" height="2.4" rx="1" fill="#49331F" />
          {/* Open Word base */}
          <path
            d="M17 44.5C22 42.5 27.5 43.2 32 46C36.5 43.2 42 42.5 47 44.5V50C42 48.2 36.8 48.8 32 51.2C27.2 48.8 22 48.2 17 50V44.5Z"
            fill="#E9DDBB"
            stroke="#C5A45B"
            strokeWidth="1.2"
          />
        </svg>
      )}
      {showText && (
        <div className="min-w-0">
          <span
            className={`block font-serif font-semibold tracking-tight leading-tight whitespace-nowrap ${
              size === 'sm' ? 'text-base' : size === 'lg' ? 'text-xl' : 'text-lg'
            } ${textColor}`}
          >
            Ministério Reavivamento
          </span>
          <span
            className={`block text-[10px] uppercase tracking-[0.18em] whitespace-nowrap ${subColor}`}
          >
            Cura e Libertação
          </span>
        </div>
      )}
    </div>
  );
}
