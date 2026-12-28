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
    <div className="min-h-screen bg-[#F5F7FC] text-[#172033] flex flex-col">
      <header className="sticky top-0 z-30 bg-white border-b border-[#E2E8F0] h-14 px-4 sm:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg border border-[#E2E8F0] text-xs font-medium text-[#172033] hover:bg-[#F5F7FC] whitespace-nowrap shrink-0 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {t('common.back')}
          </button>
          <div className="hidden sm:block">
            <ChurchLogo logoUrl={settings.logoUrl} size="sm" variant="dark" />
          </div>
        </div>
        <div className="inline-flex items-center border border-[#E2E8F0] rounded-lg bg-[#F5F7FC] p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setLang('pt')}
            className={`px-2.5 py-1 text-[11px] font-semibold rounded-md min-h-[30px] ${
              lang === 'pt' ? 'bg-[#172033] text-white' : 'text-[#64748B]'
            }`}
          >
            PT
          </button>
          <button
            type="button"
            onClick={() => setLang('en')}
            className={`px-2.5 py-1 text-[11px] font-semibold rounded-md min-h-[30px] ${
              lang === 'en' ? 'bg-[#172033] text-white' : 'text-[#64748B]'
            }`}
          >
            EN
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 sm:p-7 space-y-4 shadow-xs">
          <div className="flex items-start gap-3 pb-3.5 border-b border-[#E2E8F0]">
            <div className="w-9 h-9 rounded-lg bg-[#EEF2FF] border border-[#C7D2FE] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4.5 h-4.5 text-[#1C4FD6]" />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#1C4FD6] font-semibold">
                {lang === 'en' ? 'Transparency & Confidentiality' : 'Transparência e Confidencialidade'}
              </p>
              <h1 className="text-xl sm:text-2xl font-semibold text-[#172033] mt-0.5">
                {lang === 'en' ? 'Privacy Policy' : 'Política de Privacidade'}
              </h1>
              <p className="text-xs text-[#64748B] mt-0.5">{settings.churchName}</p>
            </div>
          </div>

          <p className="text-sm text-[#172033] leading-relaxed whitespace-pre-line">
            <Tx text={settings.privacyPolicy} />
          </p>
        </div>
      </main>
    </div>
  );
}
