import React, { useState } from 'react';
import {
  Facebook,
  HeartHandshake,
  Instagram,
  Lock,
  Mail,
  MapPin,
  Menu,
  Phone,
  UserCheck,
  X,
  Youtube,
} from 'lucide-react';
import { Tx, useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';
import { sanitizeExternalUrl } from '../services/firestoreService';
import { ChurchLogo } from './ChurchLogo';

interface NavItem {
  key: string;
  route: string;
}

const MAIN_NAV_ITEMS: NavItem[] = [
  { key: 'nav.home', route: '/' },
  { key: 'nav.about', route: '/sobre-nos' },
  { key: 'nav.history', route: '/nossa-historia' },
  { key: 'nav.sermons', route: '/pregacoes' },
  { key: 'nav.events', route: '/cultos-e-eventos' },
  { key: 'nav.library', route: '/biblioteca-digital' },
  { key: 'nav.gallery', route: '/galeria' },
  { key: 'nav.contact', route: '/contactos' },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const { route, navigate } = useRouter();
  const { settings } = useSiteData();
  const { lang, setLang, t } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (to: string) => {
    navigate(to);
    setMobileMenuOpen(false);
  };

  const facebookHref = sanitizeExternalUrl(settings.facebookUrl);
  const instagramHref = sanitizeExternalUrl(settings.instagramUrl);
  const youtubeHref = sanitizeExternalUrl(settings.youtubeUrl);

  return (
    <div className="min-h-screen flex flex-col bg-church-cream text-church-ink overflow-x-hidden">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-church-beige">
        <div className="max-w-[1440px] mx-auto px-3.5 sm:px-5 lg:px-6 h-14 sm:h-16 flex items-center justify-between gap-2.5">
          {/* Brand Zone */}
          <button
            type="button"
            onClick={() => handleNav('/')}
            className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-church-gold rounded-lg shrink-0"
          >
            <ChurchLogo
              logoUrl={settings.logoUrl}
              churchName={settings.churchName}
              size="sm"
              variant="dark"
            />
          </button>

          {/* Desktop Navigation */}
          <nav
            aria-label={t('footer.navigation')}
            className="hidden xl:flex items-center gap-3 2xl:gap-4"
          >
            {MAIN_NAV_ITEMS.map((item) => {
              const active = route === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleNav(item.route)}
                  className={`relative py-1.5 text-[12.5px] font-medium whitespace-nowrap shrink-0 transition-colors rounded ${
                    active
                      ? 'text-church-brown font-semibold'
                      : 'text-church-muted hover:text-church-brown'
                  }`}
                >
                  {t(item.key)}
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-church-gold rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Language + CTAs + Mobile Menu */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div
              role="group"
              aria-label="PT / EN"
              className="inline-flex items-center border border-church-beige rounded-md bg-church-cream p-0.5"
            >
              <button
                type="button"
                onClick={() => setLang('pt')}
                aria-pressed={lang === 'pt'}
                className={`px-1.5 py-0.5 text-[11px] font-bold tracking-wider rounded transition-colors ${
                  lang === 'pt'
                    ? 'bg-church-brown text-white'
                    : 'text-church-muted hover:text-church-brown'
                }`}
              >
                PT
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className={`px-1.5 py-0.5 text-[11px] font-bold tracking-wider rounded transition-colors ${
                  lang === 'en'
                    ? 'bg-church-brown text-white'
                    : 'text-church-muted hover:text-church-brown'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleNav('/area-dos-membros')}
              className={`hidden md:inline-flex items-center justify-center gap-1.5 px-3 py-1.5 border text-[11.5px] font-bold tracking-wider uppercase rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                route === '/area-dos-membros'
                  ? 'bg-church-brown border-church-brown text-white'
                  : 'bg-white border-church-brown/25 text-church-brown hover:bg-church-cream'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 shrink-0 text-church-gold" />
              <span>{t('nav.memberArea')}</span>
            </button>

            <button
              type="button"
              onClick={() => handleNav('/pedido-de-oracao')}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 bg-[#9A6F18] hover:bg-[#7F5A10] text-white text-[11.5px] font-bold tracking-wider uppercase rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[36px] sm:min-h-[34px]"
            >
              <HeartHandshake className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{t('nav.prayerBtn')}</span>
              <span className="sm:hidden">{lang === 'en' ? 'PRAYER' : 'ORAÇÃO'}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
              className="xl:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-church-beige bg-church-cream text-church-brown"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="xl:hidden border-t border-church-beige bg-white max-h-[82vh] overflow-y-auto">
            <nav aria-label="Menu móvel" className="px-4 py-4 space-y-1">
              {MAIN_NAV_ITEMS.map((item) => {
                const active = route === item.route;
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => handleNav(item.route)}
                    className={`w-full text-left px-4 py-3 rounded-lg text-sm font-medium transition-colors flex items-center justify-between min-h-[44px] ${
                      active
                        ? 'bg-church-cream text-church-brown font-semibold border border-church-beige'
                        : 'text-church-muted hover:bg-church-cream/60 hover:text-church-brown'
                    }`}
                  >
                    <span>{t(item.key)}</span>
                  </button>
                );
              })}
              <div className="pt-3 mt-3 border-t border-church-beige flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => handleNav('/pedido-de-oracao')}
                  className="w-full py-3 px-4 bg-[#9A6F18] hover:bg-[#7F5A10] text-white text-xs font-bold uppercase tracking-wider rounded-lg text-center min-h-[44px]"
                >
                  {t('nav.prayerBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('/area-dos-membros')}
                  className="w-full py-3 px-4 bg-church-brown text-white text-xs font-bold uppercase tracking-wider rounded-lg flex items-center justify-center gap-2 min-h-[44px]"
                >
                  <UserCheck className="w-4 h-4 text-[#E5C97B]" />
                  {t('nav.memberArea')}
                </button>
              </div>
            </nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="bg-church-brown text-white border-t border-church-brown-soft">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-12">
            {/* Brand */}
            <div className="space-y-4">
              <ChurchLogo
                logoUrl={settings.logoUrl}
                churchName={settings.churchName}
                size="md"
                variant="light"
              />
              <p className="text-xs uppercase tracking-[0.2em] text-[#E5C97B] font-medium pt-1">
                <Tx text={settings.slogan} />
              </p>
              <p className="text-sm text-white/80 leading-relaxed">
                <Tx text={settings.primaryMission} />
              </p>
            </div>

            {/* Links 1 */}
            <div>
              <h3 className="font-serif text-lg font-semibold text-[#E5C97B] mb-4">
                {t('footer.navigation')}
              </h3>
              <ul className="space-y-2.5 text-sm text-white/80">
                <li>
                  <button type="button" onClick={() => handleNav('/sobre-nos')} className="hover:text-[#E5C97B] transition-colors">
                    {t('nav.about')}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleNav('/nossa-historia')} className="hover:text-[#E5C97B] transition-colors">
                    {t('nav.history')}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleNav('/ministerio')} className="hover:text-[#E5C97B] transition-colors">
                    {t('nav.ministries')}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleNav('/cultos-e-eventos')} className="hover:text-[#E5C97B] transition-colors">
                    {t('nav.events')}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleNav('/testemunhos')} className="hover:text-[#E5C97B] transition-colors">
                    {t('nav.testimonials')}
                  </button>
                </li>
              </ul>
            </div>

            {/* Links 2 */}
            <div>
              <h3 className="font-serif text-lg font-semibold text-[#E5C97B] mb-4">
                {t('footer.services')}
              </h3>
              <ul className="space-y-2.5 text-sm text-white/80">
                <li>
                  <button type="button" onClick={() => handleNav('/area-dos-membros')} className="hover:text-[#E5C97B] transition-colors">
                    {t('nav.memberArea')}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleNav('/pregacoes')} className="hover:text-[#E5C97B] transition-colors">
                    {t('nav.sermons')}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleNav('/biblioteca-digital')} className="hover:text-[#E5C97B] transition-colors">
                    {t('nav.library')}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleNav('/galeria')} className="hover:text-[#E5C97B] transition-colors">
                    {t('nav.gallery')}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleNav('/pedido-de-oracao')} className="hover:text-[#E5C97B] transition-colors">
                    {t('prayer.title')}
                  </button>
                </li>
              </ul>
            </div>

            {/* Contacts */}
            <div className="space-y-4">
              <h3 className="font-serif text-lg font-semibold text-[#E5C97B]">
                {t('footer.contact')}
              </h3>
              <div className="space-y-2.5 text-sm text-white/80">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#E5C97B] shrink-0 mt-0.5" />
                  <span><Tx text={settings.address} /></span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-[#E5C97B] shrink-0" />
                  <span className="tabular-nums">{settings.phone}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-[#E5C97B] shrink-0" />
                  <span className="break-all">{settings.email}</span>
                </div>
              </div>

              {(facebookHref || instagramHref || youtubeHref) && (
                <div className="flex items-center gap-3 pt-2">
                  {facebookHref && (
                    <a
                      href={facebookHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Facebook"
                      className="w-9 h-9 rounded-lg border border-white/20 bg-white/10 flex items-center justify-center text-white hover:border-[#E5C97B] hover:text-[#E5C97B] transition-colors"
                    >
                      <Facebook className="w-4 h-4" />
                    </a>
                  )}
                  {instagramHref && (
                    <a
                      href={instagramHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Instagram"
                      className="w-9 h-9 rounded-lg border border-white/20 bg-white/10 flex items-center justify-center text-white hover:border-[#E5C97B] hover:text-[#E5C97B] transition-colors"
                    >
                      <Instagram className="w-4 h-4" />
                    </a>
                  )}
                  {youtubeHref && (
                    <a
                      href={youtubeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="YouTube"
                      className="w-9 h-9 rounded-lg border border-white/20 bg-white/10 flex items-center justify-center text-white hover:border-[#E5C97B] hover:text-[#E5C97B] transition-colors"
                    >
                      <Youtube className="w-4 h-4" />
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="mt-12 pt-8 border-t border-white/15 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/70">
            <p>
              © {new Date().getFullYear()} {settings.churchName}. {t('footer.rights')}
            </p>
            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={() => handleNav('/privacidade')}
                className="hover:text-[#E5C97B] transition-colors"
              >
                {t('nav.privacy')}
              </button>
              <button
                type="button"
                onClick={() => handleNav('/admin')}
                className="inline-flex items-center gap-1.5 opacity-80 hover:opacity-100 hover:text-[#E5C97B] transition-colors"
              >
                <Lock className="w-3.5 h-3.5" />
                {t('nav.adminAccess')}
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
