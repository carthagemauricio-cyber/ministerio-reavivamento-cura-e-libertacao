import React, { useState } from 'react';

export const OFFICIAL_LOGO_URL = '/assets/aistudio/image_3b6ba529.png';
export const APOSTLE_WATERMARK_URL = '/assets/aistudio/apostolo_dc3a8f8b.jpeg';

interface ChurchLogoProps {
  logoUrl?: string;
  churchName?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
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
  const [fallbackActive, setFallbackActive] = useState(false);

  const src = !fallbackActive && logoUrl ? logoUrl : OFFICIAL_LOGO_URL;

  const boxClass =
    size === 'sm'
      ? 'h-10 w-10 p-0.5 rounded-lg'
      : size === 'lg'
      ? 'h-20 w-20 sm:h-24 sm:w-24 p-1 rounded-xl'
      : size === 'xl'
      ? 'h-28 w-28 sm:h-32 sm:w-32 p-1.5 rounded-2xl'
      : 'h-12 w-12 p-0.5 rounded-lg';

  const textColor = variant === 'light' ? 'text-white' : 'text-[#1F1B16]';
  const subColor = variant === 'light' ? 'text-[#E5C97B]' : 'text-[#9A6F18]';

  return (
    <div className="flex items-center gap-2.5 shrink-0 min-w-0">
      <div
        className={`${boxClass} bg-white border border-[#E5D4AC] shadow-[0_2px_8px_rgba(154,111,24,0.12)] shrink-0 flex items-center justify-center overflow-hidden`}
      >
        <img
          src={src}
          alt={churchName}
          referrerPolicy="no-referrer"
          onError={() => {
            if (!fallbackActive) setFallbackActive(true);
          }}
          className="w-full h-full object-contain"
        />
      </div>
      {showText && (
        <div className="min-w-0">
          <span
            className={`block font-serif font-bold tracking-tight leading-tight truncate ${
              size === 'sm'
                ? 'text-[15px]'
                : size === 'lg' || size === 'xl'
                ? 'text-xl'
                : 'text-base'
            } ${textColor}`}
          >
            Ministério Reavivamento
          </span>
          <span
            className={`block text-[10px] font-semibold uppercase tracking-[0.16em] truncate ${subColor}`}
          >
            Cura e Libertação
          </span>
        </div>
      )}
    </div>
  );
}
