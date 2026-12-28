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
    <div className="min-h-screen bg-[#F4F8F7] text-[#102438] flex flex-col">
      <header className="sticky top-0 z-30 bg-white border-b border-[#D7E5E1] h-14 px-4 sm:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 px-2.5 min-h-[40px] rounded-lg border border-[#D7E5E1] text-xs font-semibold text-[#123254] hover:bg-[#F4F8F7] whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            {t('common.back')}
          </button>
          <div className="hidden sm:block">
            <ChurchLogo logoUrl={settings.logoUrl} size="sm" variant="dark" />
          </div>
        </div>
        <div className="inline-flex items-center border border-[#D7E5E1] rounded-lg bg-[#F4F8F7] p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setLang('pt')}
            className={`px-2.5 py-1 text-[11px] font-bold rounded-md min-h-[32px] ${
              lang === 'pt' ? 'bg-[#123254] text-white' : 'text-[#4B6378]'
            }`}
          >
            PT
          </button>
          <button
            type="button"
            onClick={() => setLang('en')}
            className={`px-2.5 py-1 text-[11px] font-bold rounded-md min-h-[32px] ${
              lang === 'en' ? 'bg-[#123254] text-white' : 'text-[#4B6378]'
            }`}
          >
            EN
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="bg-white border border-[#D7E5E1] rounded-xl p-5 sm:p-8 space-y-5">
          <div className="flex items-start gap-3 pb-4 border-b border-[#D7E5E1]">
            <div className="w-10 h-10 rounded-lg bg-[#F4F8F7] border border-[#D7E5E1] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-[#146C43]" />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#146C43] font-semibold">
                {lang === 'en' ? 'Transparency & Confidentiality' : 'Transparência e Confidencialidade'}
              </p>
              <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#123254] mt-0.5">
                {lang === 'en' ? 'Privacy Policy' : 'Política de Privacidade'}
              </h1>
              <p className="text-xs text-[#4B6378] mt-1">{settings.churchName}</p>
            </div>
          </div>

          <p className="text-sm sm:text-base text-[#123254] leading-relaxed whitespace-pre-line">
            <Tx text={settings.privacyPolicy} />
          </p>
        </div>
      </main>
    </div>
  );
}
