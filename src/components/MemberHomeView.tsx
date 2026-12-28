import React, { useMemo } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  ChevronRight,
  HeartHandshake,
  Image as ImageIcon,
  Info,
  Landmark,
  LogOut,
  Mail,
  Megaphone,
  MessageCircleHeart,
  MessageSquare,
  Sparkles,
  User,
  Video,
} from 'lucide-react';
import { ChurchLogo } from './ChurchLogo';
import { useLanguage, Tx } from '../context/LanguageContext';
import { useSiteData } from '../context/SiteDataContext';
import type { MemberPortalTab } from '../context/RouterContext';

interface MemberHomeViewProps {
  memberName: string;
  memberEmail?: string;
  unreadCount: number;
  onSelectTab: (tab: MemberPortalTab) => void;
  onLogout: () => void;
}

interface NavCardItem {
  tab: MemberPortalTab;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export function MemberHomeView({
  memberName,
  memberEmail,
  unreadCount,
  onSelectTab,
  onLogout,
}: MemberHomeViewProps) {
  const { lang, t } = useLanguage();
  const { settings, announcements, events } = useSiteData();

  const publishedNoticesCount = useMemo(
    () => announcements.filter((a) => a.status === 'published').length,
    [announcements]
  );

  const upcomingEventsCount = useMemo(
    () => events.filter((e) => e.status === 'agendado' || e.status === 'em_curso').length,
    [events]
  );

  const firstName = useMemo(() => {
    const raw = (memberName || memberEmail || '').trim();
    if (!raw) return '';
    if (raw.includes('@')) return raw.split('@')[0];
    return raw.split(/\s+/)[0];
  }, [memberName, memberEmail]);

  const navCards: NavCardItem[] = [
    {
      tab: 'sobre',
      title: t('portal.tab.church'),
      subtitle: lang === 'en' ? 'About, history & team' : 'Sobre, história e liderança',
      icon: Info,
    },
    {
      tab: 'avisos',
      title: t('portal.tab.announcements'),
      subtitle:
        publishedNoticesCount > 0
          ? lang === 'en'
            ? `${publishedNoticesCount} published`
            : `${publishedNoticesCount} publicado(s)`
          : lang === 'en'
          ? 'Church notices'
          : 'Comunicados',
      icon: Megaphone,
      badge: publishedNoticesCount > 0 ? publishedNoticesCount : undefined,
    },
    {
      tab: 'eventos',
      title: t('portal.tab.events'),
      subtitle:
        upcomingEventsCount > 0
          ? lang === 'en'
            ? `${upcomingEventsCount} upcoming`
            : `${upcomingEventsCount} próximo(s)`
          : lang === 'en'
          ? 'Services & agenda'
          : 'Cultos e agenda',
      icon: Calendar,
      badge: upcomingEventsCount > 0 ? upcomingEventsCount : undefined,
    },
    {
      tab: 'pregacoes',
      title: t('portal.tab.sermons'),
      subtitle: lang === 'en' ? 'Audio, video & text' : 'Áudio, vídeo e estudos',
      icon: Video,
    },
    {
      tab: 'biblioteca',
      title: t('portal.tab.library'),
      subtitle: lang === 'en' ? 'Study documents' : 'Documentos e livros',
      icon: BookOpen,
    },
    {
      tab: 'galeria',
      title: t('portal.tab.gallery'),
      subtitle: lang === 'en' ? 'Photos & videos' : 'Fotos e vídeos',
      icon: ImageIcon,
    },
    {
      tab: 'transparencia',
      title: t('portal.tab.finance'),
      subtitle: lang === 'en' ? 'Financial summaries' : 'Resumos financeiros',
      icon: Landmark,
    },
    {
      tab: 'oracao',
      title: t('portal.tab.prayer'),
      subtitle: lang === 'en' ? 'Submit request' : 'Enviar pedido',
      icon: HeartHandshake,
    },
    {
      tab: 'assistencia',
      title: t('portal.tab.assistance'),
      subtitle: lang === 'en' ? 'Pastoral care' : 'Apoio pastoral',
      icon: Sparkles,
    },
    {
      tab: 'contacto',
      title: t('portal.tab.contact'),
      subtitle: lang === 'en' ? 'Reach the ministry' : 'Falar com a igreja',
      icon: Mail,
    },
    {
      tab: 'testemunho',
      title: t('portal.tab.testimonial'),
      subtitle: lang === 'en' ? 'Share & read' : 'Partilhar e ler',
      icon: MessageCircleHeart,
    },
    {
      tab: 'conversas',
      title: t('portal.tab.conversations'),
      subtitle:
        unreadCount > 0
          ? lang === 'en'
            ? `${unreadCount} unread`
            : `${unreadCount} por ler`
          : lang === 'en'
          ? 'Replies & alerts'
          : 'Respostas e alertas',
      icon: MessageSquare,
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
  ];

  return (
    <div className="space-y-3">
      {/* Compact Header: Logo, Church Name, Welcome, Profile & Logout */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[0_1px_3px_rgba(23,32,51,0.05)]">
        <div className="flex items-center gap-3 min-w-0">
          <ChurchLogo
            logoUrl={settings.logoUrl}
            churchName={settings.churchName}
            size="sm"
            variant="dark"
            showText={false}
          />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1C4FD6] truncate">
              <Tx text={settings.churchName} />
            </p>
            <h2 className="text-base sm:text-lg font-semibold text-[#172033] leading-snug truncate">
              {firstName
                ? lang === 'en'
                  ? `Welcome, ${firstName}`
                  : `Bem-vindo, ${firstName}`
                : lang === 'en'
                ? 'Welcome'
                : 'Bem-vindo'}
            </h2>
            {memberName && memberName !== firstName && (
              <p className="text-[11px] text-[#64748B] truncate">{memberName}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onSelectTab('perfil')}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#EEF2FF] hover:bg-[#E0E7FF] border border-[#C7D2FE] text-[#1C4FD6] text-xs font-semibold rounded-lg min-h-[38px] whitespace-nowrap transition-colors"
          >
            <User className="w-3.5 h-3.5 shrink-0" />
            <span>{t('portal.tab.profile')}</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-white border border-[#E2E8F0] hover:border-[#B91C1C] hover:bg-red-50 hover:text-[#B91C1C] text-[#64748B] text-xs font-semibold rounded-lg min-h-[38px] whitespace-nowrap transition-colors"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>{lang === 'en' ? 'Sign Out' : 'Sair'}</span>
          </button>
        </div>
      </section>

      {/* Compact Notification Indicators */}
      <section className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => onSelectTab('conversas')}
          className={`rounded-xl border px-2.5 py-2 sm:px-3 sm:py-2.5 text-left transition-colors min-h-[54px] flex flex-col justify-center shadow-[0_1px_2px_rgba(23,32,51,0.04)] ${
            unreadCount > 0
              ? 'bg-[#EEF2FF] border-[#1C4FD6]/40 hover:border-[#1C4FD6]'
              : 'bg-white border-[#E2E8F0] hover:border-[#1C4FD6]'
          }`}
        >
          <span className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-[#64748B] truncate">
            <Bell className={`w-3 h-3 shrink-0 ${unreadCount > 0 ? 'text-[#C2510A]' : 'text-[#94A3B8]'}`} />
            <span className="truncate">{lang === 'en' ? 'Alerts' : 'Alertas'}</span>
          </span>
          <span className={`font-mono text-base sm:text-lg font-bold tabular-nums leading-tight mt-0.5 ${unreadCount > 0 ? 'text-[#C2510A]' : 'text-[#172033]'}`}>
            {unreadCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('avisos')}
          className="bg-white border border-[#E2E8F0] hover:border-[#1C4FD6] rounded-xl px-2.5 py-2 sm:px-3 sm:py-2.5 text-left transition-colors min-h-[54px] flex flex-col justify-center shadow-[0_1px_2px_rgba(23,32,51,0.04)]"
        >
          <span className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-[#64748B] truncate">
            <Megaphone className="w-3 h-3 shrink-0 text-[#1C4FD6]" />
            <span className="truncate">{t('portal.tab.announcements')}</span>
          </span>
          <span className="font-mono text-base sm:text-lg font-bold text-[#172033] tabular-nums leading-tight mt-0.5">
            {publishedNoticesCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('eventos')}
          className="bg-white border border-[#E2E8F0] hover:border-[#1C4FD6] rounded-xl px-2.5 py-2 sm:px-3 sm:py-2.5 text-left transition-colors min-h-[54px] flex flex-col justify-center shadow-[0_1px_2px_rgba(23,32,51,0.04)]"
        >
          <span className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-[#64748B] truncate">
            <Calendar className="w-3 h-3 shrink-0 text-[#1C4FD6]" />
            <span className="truncate">{t('portal.tab.events')}</span>
          </span>
          <span className="font-mono text-base sm:text-lg font-bold text-[#172033] tabular-nums leading-tight mt-0.5">
            {upcomingEventsCount}
          </span>
        </button>
      </section>

      {/* Compact Navigation Cards Grid */}
      <section aria-label={t('portal.title')}>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-2.5">
          {navCards.map((card) => {
            const Icon = card.icon;
            const highlight = card.tab === 'conversas' && unreadCount > 0;
            return (
              <button
                key={card.tab}
                type="button"
                onClick={() => onSelectTab(card.tab)}
                className={`group rounded-xl border p-2.5 sm:p-3 text-left transition-all flex flex-col justify-between gap-1.5 min-h-[76px] sm:min-h-[82px] shadow-[0_1px_2px_rgba(23,32,51,0.04)] hover:shadow-[0_2px_8px_rgba(28,79,214,0.08)] focus:outline-none focus:ring-2 focus:ring-[#1C4FD6]/35 ${
                  highlight
                    ? 'bg-[#EEF2FF]/70 border-[#1C4FD6]/50 hover:border-[#1C4FD6]'
                    : 'bg-white border-[#E2E8F0] hover:border-[#1C4FD6]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#F5F7FC] border border-[#E2E8F0] group-hover:bg-[#EEF2FF] group-hover:border-[#C7D2FE] flex items-center justify-center text-[#1C4FD6] shrink-0 transition-colors">
                    <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  {card.badge !== undefined ? (
                    <span
                      className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums shrink-0 ${
                        highlight
                          ? 'bg-[#FF7B22] text-[#172033]'
                          : 'bg-[#F5F7FC] text-[#172033] border border-[#E2E8F0]'
                      }`}
                    >
                      {card.badge}
                    </span>
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-[#64748B]/60 group-hover:text-[#1C4FD6] shrink-0" />
                  )}
                </div>

                <div className="min-w-0">
                  <p className="text-xs sm:text-[13px] font-semibold text-[#172033] leading-tight truncate">
                    {card.title}
                  </p>
                  <p className="text-[10px] sm:text-[11px] text-[#64748B] leading-tight truncate mt-0.5">
                    {card.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
