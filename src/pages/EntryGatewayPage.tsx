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
    <div className="min-h-screen bg-[#F5F7FC] text-[#172033] flex flex-col">
      {/* Clean Corporate Top Bar */}
      <header className="w-full bg-white border-b border-[#E2E8F0]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <span className="text-xs font-medium text-[#64748B] truncate">
            {t('gateway.badge')}
          </span>

          <div
            className="inline-flex items-center gap-0.5 border border-[#E2E8F0] rounded-lg bg-[#F5F7FC] p-0.5 shrink-0"
            role="group"
            aria-label="Language"
          >
            <Globe className="w-3.5 h-3.5 text-[#64748B] ml-1.5 mr-0.5" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setLang('pt')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors min-h-[30px] min-w-[34px] ${
                lang === 'pt'
                  ? 'bg-[#1C4FD6] text-white'
                  : 'text-[#64748B] hover:text-[#172033]'
              }`}
            >
              PT
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors min-h-[30px] min-w-[34px] ${
                lang === 'en'
                  ? 'bg-[#1C4FD6] text-white'
                  : 'text-[#64748B] hover:text-[#172033]'
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </header>

      {/* Centered Corporate SaaS Access Gateway */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-6 sm:py-10">
        <div className="w-full max-w-2xl space-y-6">
          {/* Compact Identity Block */}
          <div className="text-center space-y-2.5">
            <div className="flex justify-center">
              <ChurchLogo
                logoUrl={settings.logoUrl}
                churchName={settings.churchName}
                size="lg"
                variant="dark"
                showText={false}
              />
            </div>

            <div className="space-y-1 max-w-lg mx-auto">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1C4FD6]">
                <Tx text={settings.slogan} />
              </p>
              <h1 className="text-2xl sm:text-3xl font-semibold text-[#172033] leading-tight tracking-tight">
                <Tx text={settings.churchName} />
              </h1>
              <p className="text-xs sm:text-sm text-[#64748B] leading-relaxed">
                {t('gateway.welcome')}
              </p>
            </div>
          </div>

          {/* Exactly TWO Balanced White Corporate Access Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* OPTION 1: Entrar como Membro — Orange CTA exclusively for key conversion */}
            <button
              type="button"
              onClick={() => navigate('/area-dos-membros')}
              className="group bg-white hover:border-[#1C4FD6] border border-[#E2E8F0] rounded-xl p-5 text-left flex flex-col justify-between gap-5 shadow-[0_1px_3px_rgba(23,32,51,0.06)] transition-all hover:shadow-[0_4px_12px_rgba(28,79,214,0.08)] focus:outline-none focus:ring-2 focus:ring-[#1C4FD6]/35 min-h-[172px]"
            >
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-lg bg-[#EEF2FF] border border-[#C7D2FE] flex items-center justify-center text-[#1C4FD6]">
                  <Users className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base sm:text-lg font-semibold text-[#172033] leading-snug">
                    {t('gateway.memberTitle')}
                  </h2>
                  <p className="text-xs text-[#64748B] leading-relaxed">
                    {t('gateway.memberDesc')}
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center justify-center gap-2 w-full min-h-[42px] px-4 rounded-lg bg-[#FF7B22] group-hover:bg-[#EA6B15] text-[#172033] text-xs font-semibold transition-colors shadow-xs">
                <span>{t('gateway.memberAction')}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </div>
            </button>

            {/* OPTION 2: Acesso Administrativo — Brand Blue primary action */}
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="group bg-white hover:border-[#1C4FD6] border border-[#E2E8F0] rounded-xl p-5 text-left flex flex-col justify-between gap-5 shadow-[0_1px_3px_rgba(23,32,51,0.06)] transition-all hover:shadow-[0_4px_12px_rgba(28,79,214,0.08)] focus:outline-none focus:ring-2 focus:ring-[#1C4FD6]/35 min-h-[172px]"
            >
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-lg bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center text-[#172033]">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base sm:text-lg font-semibold text-[#172033] leading-snug">
                    {t('gateway.adminTitle')}
                  </h2>
                  <p className="text-xs text-[#64748B] leading-relaxed">
                    {t('gateway.adminDesc')}
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center justify-center gap-2 w-full min-h-[42px] px-4 rounded-lg bg-[#1C4FD6] group-hover:bg-[#163FB0] text-white text-xs font-semibold transition-colors shadow-xs">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>{t('gateway.adminAction')}</span>
              </div>
            </button>
          </div>
        </div>
      </main>

      {/* Discreet Corporate Footer */}
      <footer className="w-full px-4 sm:px-6 py-3.5 text-center text-[11px] text-[#64748B] max-w-4xl mx-auto flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
        <span>© {new Date().getFullYear()} {settings.churchName}</span>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={() => navigate('/privacidade')}
          className="text-[#1C4FD6] hover:text-[#163FB0] font-medium hover:underline"
        >
          {t('nav.privacy')}
        </button>
      </footer>
    </div>
  );
}
