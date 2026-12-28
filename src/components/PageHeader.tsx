import React from 'react';

interface PageHeaderProps {
  kicker: string;
  title: string;
  subtitle?: string;
}

export function PageHeader({ kicker, title, subtitle }: PageHeaderProps) {
  return (
    <section className="bg-[#123254] text-white border-b border-[#146C43]/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <p className="text-xs uppercase tracking-[0.22em] text-[#7FE0B0] font-semibold mb-3">
          {kicker}
        </p>
        <h1 className="font-serif text-3xl sm:text-5xl font-semibold tracking-tight text-white max-w-3xl leading-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-4 text-base sm:text-lg text-[#D7E5E1] max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
    </section>
  );
}
