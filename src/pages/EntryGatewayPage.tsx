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
    <div className="min-h-screen text-[#1F1B16] flex flex-col bg-transparent">
      {/* Elegant Light Ivory Header with Official Logo & Language Switcher */}
      <header className="w-full bg-white/92 backdrop-blur-xs border-b border-[#E8E1D2]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <ChurchLogo
              logoUrl={settings.logoUrl}
              churchName={settings.churchName}
              size="sm"
              variant="dark"
            />
            <span className="hidden md:inline text-xs font-medium text-[#7D7465] pl-2 border-l border-[#E8E1D2] truncate">
              {t('gateway.badge')}
            </span>
          </div>

          <div
            className="inline-flex items-center gap-0.5 border border-[#E5D4AC] rounded-lg bg-[#FAF8F4] p-0.5 shrink-0"
            role="group"
            aria-label="Language"
          >
            <Globe className="w-3.5 h-3.5 text-[#9A6F18] ml-1.5 mr-0.5" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setLang('pt')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors min-h-[30px] min-w-[34px] ${
                lang === 'pt'
                  ? 'bg-[#9A6F18] text-white'
                  : 'text-[#5E5649] hover:text-[#1F1B16]'
              }`}
            >
              PT
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors min-h-[30px] min-w-[34px] ${
                lang === 'en'
                  ? 'bg-[#9A6F18] text-white'
                  : 'text-[#5E5649] hover:text-[#1F1B16]'
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </header>

      {/* Centered Premium Ministry Access Gateway — Apostle Watermark shines behind */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-8 sm:py-12">
        <div className="w-full max-w-2xl space-y-6">
          {/* Prominent Official Ministry Emblem & Title */}
          <div className="text-center space-y-3">
            <div className="flex justify-center">
              <ChurchLogo
                logoUrl={settings.logoUrl}
                churchName={settings.churchName}
                size="xl"
                variant="dark"
                showText={false}
              />
            </div>

            <div className="space-y-1.5 max-w-xl mx-auto">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#9A6F18]">
                <Tx text={settings.slogan} />
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#1F1B16] leading-tight">
                <Tx text={settings.churchName} />
              </h1>
              <div className="gold-rule mx-auto my-2" />
              <p className="text-xs sm:text-sm text-[#5E5649] leading-relaxed">
                {t('gateway.welcome')}
              </p>
            </div>
          </div>

          {/* Exactly TWO Balanced Elegant White Access Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* OPTION 1: Entrar como Membro — Warm Metallic Gold Primary CTA */}
            <button
              type="button"
              onClick={() => navigate('/area-dos-membros')}
              className="group bg-white/92 backdrop-blur-[1px] hover:border-[#C69736] border border-[#E8E1D2] rounded-xl p-5 text-left flex flex-col justify-between gap-5 shadow-[0_4px_18px_rgba(31,27,22,0.06)] transition-all hover:shadow-[0_8px_24px_rgba(154,111,24,0.12)] focus:outline-none focus:ring-2 focus:ring-[#C69736]/45 min-h-[172px]"
            >
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-lg bg-[#FBF7EE] border border-[#E5D4AC] flex items-center justify-center text-[#9A6F18]">
                  <Users className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-serif text-xl sm:text-[22px] font-bold text-[#1F1B16] leading-snug">
                    {t('gateway.memberTitle')}
                  </h2>
                  <p className="text-xs text-[#5E5649] leading-relaxed">
                    {t('gateway.memberDesc')}
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center justify-center gap-2 w-full min-h-[42px] px-4 rounded-lg bg-[#9A6F18] group-hover:bg-[#7F5A10] text-white text-xs font-semibold tracking-wide transition-colors shadow-xs">
                <span>{t('gateway.memberAction')}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </div>
            </button>

            {/* OPTION 2: Acesso Administrativo — Deep Charcoal with Gold Accent */}
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="group bg-white/92 backdrop-blur-[1px] hover:border-[#C69736] border border-[#E8E1D2] rounded-xl p-5 text-left flex flex-col justify-between gap-5 shadow-[0_4px_18px_rgba(31,27,22,0.06)] transition-all hover:shadow-[0_8px_24px_rgba(31,27,22,0.10)] focus:outline-none focus:ring-2 focus:ring-[#C69736]/45 min-h-[172px]"
            >
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-lg bg-[#F3EFE6] border border-[#E8E1D2] flex items-center justify-center text-[#1F1B16]">
                  <ShieldCheck className="w-5 h-5 text-[#9A6F18]" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-serif text-xl sm:text-[22px] font-bold text-[#1F1B16] leading-snug">
                    {t('gateway.adminTitle')}
                  </h2>
                  <p className="text-xs text-[#5E5649] leading-relaxed">
                    {t('gateway.adminDesc')}
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center justify-center gap-2 w-full min-h-[42px] px-4 rounded-lg bg-[#1F1B16] group-hover:bg-[#332C24] text-white text-xs font-semibold tracking-wide transition-colors shadow-xs">
                <Lock className="w-3.5 h-3.5 text-[#E5C97B] shrink-0" />
                <span>{t('gateway.adminAction')}</span>
              </div>
            </button>
          </div>
        </div>
      </main>

      {/* Discreet Ivory & Gold Footer */}
      <footer className="w-full px-4 sm:px-6 py-4 text-center text-[11px] text-[#7D7465] max-w-4xl mx-auto flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
        <span>© {new Date().getFullYear()} {settings.churchName}</span>
        <span aria-hidden="true" className="text-[#C69736]">•</span>
        <button
          type="button"
          onClick={() => navigate('/privacidade')}
          className="text-[#9A6F18] hover:text-[#7F5A10] font-medium hover:underline"
        >
          {t('nav.privacy')}
        </button>
      </footer>
    </div>
  );
}
