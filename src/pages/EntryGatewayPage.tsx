import React from 'react';
import { ArrowRight, Globe, Lock, ShieldCheck, Users } from 'lucide-react';
import { ChurchLogo } from '../components/ChurchLogo';
import { useLanguage, Tx } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';

export function EntryGatewayPage() {
  const { settings } = useSiteData();
  const { lang, setLang, t } = useLanguage();
  const { navigate } = useRouter();

  return (
    <div className="min-h-screen bg-[#F4F8F7] text-[#102438] flex flex-col">
      {/* Compact top bar with language switch only */}
      <header className="w-full px-4 sm:px-6 pt-4 pb-2 flex items-center justify-between max-w-4xl mx-auto">
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#4B6378] truncate">
          {t('gateway.badge')}
        </span>

        <div
          className="inline-flex items-center gap-0.5 border border-[#D7E5E1] rounded-lg bg-white p-0.5 shrink-0"
          role="group"
          aria-label="Language"
        >
          <Globe className="w-3.5 h-3.5 text-[#4B6378] ml-1.5 mr-0.5" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setLang('pt')}
            className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors min-h-[32px] min-w-[36px] ${
              lang === 'pt'
                ? 'bg-[#123254] text-white'
                : 'text-[#4B6378] hover:text-[#123254]'
            }`}
          >
            PT
          </button>
          <button
            type="button"
            onClick={() => setLang('en')}
            className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors min-h-[32px] min-w-[36px] ${
              lang === 'en'
                ? 'bg-[#123254] text-white'
                : 'text-[#4B6378] hover:text-[#123254]'
            }`}
          >
            EN
          </button>
        </div>
      </header>

      {/* Main Centered SaaS Access Gateway */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-6 sm:py-10">
        <div className="w-full max-w-3xl space-y-6">
          {/* Identity Block */}
          <div className="text-center space-y-3">
            <div className="flex justify-center">
              <ChurchLogo
                logoUrl={settings.logoUrl}
                churchName={settings.churchName}
                size="lg"
                variant="dark"
                showText={false}
              />
            </div>

            <div className="space-y-1.5 max-w-xl mx-auto">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#146C43]">
                <Tx text={settings.slogan} />
              </p>
              <h1 className="font-serif text-2xl sm:text-4xl font-semibold text-[#123254] leading-tight">
                <Tx text={settings.churchName} />
              </h1>
              <p className="text-sm text-[#4B6378] leading-relaxed">
                {t('gateway.welcome')}
              </p>
            </div>
          </div>

          {/* Exactly TWO Primary Access Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
            {/* OPTION 1: Entrar como Membro */}
            <button
              type="button"
              onClick={() => navigate('/area-dos-membros')}
              className="group bg-white hover:bg-[#FAFDFC] border border-[#D7E5E1] hover:border-[#146C43] rounded-xl p-5 sm:p-6 text-left flex flex-col justify-between gap-5 transition-colors focus:outline-none focus:ring-2 focus:ring-[#146C43]/40 min-h-[180px]"
            >
              <div className="space-y-3">
                <div className="w-11 h-11 rounded-lg bg-[#E9F5EE] border border-[#CBE6D7] flex items-center justify-center text-[#146C43]">
                  <Users className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#123254]">
                    {t('gateway.memberTitle')}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#4B6378] leading-relaxed">
                    {t('gateway.memberDesc')}
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center justify-center gap-2 w-full min-h-[44px] px-4 rounded-lg bg-[#146C43] group-hover:bg-[#0D4B2E] text-white text-xs font-bold uppercase tracking-wider transition-colors">
                <span>{t('gateway.memberAction')}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </div>
            </button>

            {/* OPTION 2: Acesso Administrativo */}
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="group bg-[#123254] hover:bg-[#0E2945] border border-[#123254] rounded-xl p-5 sm:p-6 text-left flex flex-col justify-between gap-5 transition-colors focus:outline-none focus:ring-2 focus:ring-[#123254]/40 min-h-[180px]"
            >
              <div className="space-y-3">
                <div className="w-11 h-11 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center text-[#7FE0B0]">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-serif text-xl sm:text-2xl font-semibold text-white">
                    {t('gateway.adminTitle')}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#D7E5E1] leading-relaxed">
                    {t('gateway.adminDesc')}
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center justify-center gap-2 w-full min-h-[44px] px-4 rounded-lg bg-white group-hover:bg-[#F4F8F7] text-[#123254] text-xs font-bold uppercase tracking-wider transition-colors">
                <Lock className="w-3.5 h-3.5 text-[#146C43] shrink-0" />
                <span>{t('gateway.adminAction')}</span>
              </div>
            </button>
          </div>
        </div>
      </main>

      {/* Minimal Discreet Footer */}
      <footer className="w-full px-4 sm:px-6 py-4 text-center text-[11px] text-[#4B6378] max-w-4xl mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <span>© {new Date().getFullYear()} {settings.churchName}</span>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={() => navigate('/privacidade')}
          className="hover:text-[#123254] underline"
        >
          {t('nav.privacy')}
        </button>
      </footer>
    </div>
  );
}
