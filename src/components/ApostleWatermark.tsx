import React from 'react';

interface ApostleWatermarkProps {
  /** Slightly stronger visibility on open gateway/auth pages vs dense dashboards */
  intensity?: 'hero' | 'workspace';
}

/**
 * Non-interactive responsive background watermark displaying the Apostle's
 * original photograph with multiply blending on soft ivory surfaces.
 */
export function ApostleWatermark({ intensity = 'workspace' }: ApostleWatermarkProps) {
  const opacityClass =
    intensity === 'hero'
      ? 'opacity-[0.13] sm:opacity-[0.14]'
      : 'opacity-[0.09] sm:opacity-[0.11]';

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden"
    >
      {/* Subtle right-anchored portrait on desktop, balanced bottom-right/center portrait on mobile */}
      <div
        className={`apostle-watermark-bg absolute bottom-0 right-0 sm:right-[1%] lg:right-[2%] w-[78vw] max-w-[340px] sm:w-[44vw] sm:max-w-[460px] lg:w-[38vw] lg:max-w-[540px] aspect-[843/1264] max-h-[88vh] transition-opacity duration-300 ${opacityClass}`}
      />
      {/* Delicate top-left gold atmospheric tint (very faint, never blocks text) */}
      <div className="absolute -top-24 -left-24 w-80 h-80 rounded-full bg-[#C69736]/[0.05] blur-3xl" />
    </div>
  );
}
