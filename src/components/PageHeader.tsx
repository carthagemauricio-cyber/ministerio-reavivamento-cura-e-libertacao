import React from 'react';

interface PageHeaderProps {
  kicker: string;
  title: string;
  subtitle?: string;
}

export function PageHeader({ kicker, title, subtitle }: PageHeaderProps) {
  return (
    <section className="bg-[#1F1B16] text-white border-b border-[#9A6F18]/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-11">
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#9A6F18] font-semibold mb-1.5">
          {kicker}
        </p>
        <h1 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight text-white max-w-3xl leading-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-2.5 text-sm sm:text-base text-[#E8E1D2] max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
    </section>
  );
}
