import React from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { ChurchLogo } from '../components/ChurchLogo';
import { useLanguage, Tx } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';

export function PrivacyPage() {
  const { settings } = useSiteData();
  const { lang, setLang, t } = useLanguage();
  const { navigate } = useRouter();

  return (
    <div className="min-h-screen bg-transparent text-[#1F1B16] flex flex-col">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-[#E8E1D2] h-16 px-4 sm:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg border border-[#E8E1D2] bg-[#FAF8F4] text-xs font-medium text-[#1F1B16] hover:border-[#C69736] whitespace-nowrap shrink-0 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#9A6F18]" />
            {t('common.back')}
          </button>
          <div className="hidden sm:block">
            <ChurchLogo logoUrl={settings.logoUrl} size="sm" variant="dark" />
          </div>
        </div>
        <div className="inline-flex items-center border border-[#E5D4AC] rounded-lg bg-[#FAF8F4] p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setLang('pt')}
            className={`px-2.5 py-1 text-[11px] font-semibold rounded-md min-h-[30px] ${
              lang === 'pt' ? 'bg-[#9A6F18] text-white' : 'text-[#5E5649]'
            }`}
          >
            PT
          </button>
          <button
            type="button"
            onClick={() => setLang('en')}
            className={`px-2.5 py-1 text-[11px] font-semibold rounded-md min-h-[30px] ${
              lang === 'en' ? 'bg-[#9A6F18] text-white' : 'text-[#5E5649]'
            }`}
          >
            EN
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10">
        <div className="bg-white/93 backdrop-blur-[1px] border border-[#E8E1D2] rounded-xl p-5 sm:p-7 space-y-4 shadow-[0_4px_16px_rgba(31,27,22,0.05)]">
          <div className="flex items-start gap-3 pb-3.5 border-b border-[#E8E1D2]">
            <div className="w-9 h-9 rounded-lg bg-[#FBF7EE] border border-[#E5D4AC] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4.5 h-4.5 text-[#9A6F18]" />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#9A6F18] font-semibold">
                {lang === 'en' ? 'Transparency & Confidentiality' : 'Transparência e Confidencialidade'}
              </p>
              <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#1F1B16] mt-0.5">
                {lang === 'en' ? 'Privacy Policy' : 'Política de Privacidade'}
              </h1>
              <p className="text-xs text-[#5E5649] mt-0.5">{settings.churchName}</p>
            </div>
          </div>

          <p className="text-sm text-[#1F1B16] leading-relaxed whitespace-pre-line">
            <Tx text={settings.privacyPolicy} />
          </p>
        </div>
      </main>
    </div>
  );
}
