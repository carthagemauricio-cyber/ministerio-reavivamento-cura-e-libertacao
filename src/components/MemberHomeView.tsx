import React, { useMemo } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  Camera,
  CheckCircle2,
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
  Trash2,
  User,
  Video,
} from 'lucide-react';
import { MemberAvatar } from './MemberAvatar';
import { useLanguage, Tx } from '../context/LanguageContext';
import { useSiteData } from '../context/SiteDataContext';
import type { MemberPortalTab } from '../context/RouterContext';

interface MemberHomeViewProps {
  memberName: string;
  memberEmail?: string;
  photoURL?: string;
  photoUpdatedAt?: number;
  profileUpdatedRecently?: boolean;
  unreadCount: number;
  onSelectTab: (tab: MemberPortalTab) => void;
  onOpenPhotoModal: () => void;
  onRemovePhoto?: () => void;
  removingPhoto?: boolean;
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
  photoURL,
  photoUpdatedAt,
  profileUpdatedRecently = false,
  unreadCount,
  onSelectTab,
  onOpenPhotoModal,
  onRemovePhoto,
  removingPhoto = false,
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
      {/* Compact Member Profile & Photo Header Card */}
      <section className="bg-white/94 backdrop-blur-[1px] border border-[#E8E1D2] rounded-xl p-3.5 sm:p-4 shadow-[0_2px_10px_rgba(31,27,22,0.04)] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            {/* Circular Profile Photo with quick Camera upload button */}
            <div className="relative shrink-0">
              <MemberAvatar
                src={photoURL}
                updatedAt={photoUpdatedAt}
                name={memberName}
                email={memberEmail}
                size="lg"
              />
              <button
                type="button"
                onClick={onOpenPhotoModal}
                aria-label={
                  photoURL
                    ? lang === 'en'
                      ? 'Change profile photograph'
                      : 'Alterar fotografia de perfil'
                    : lang === 'en'
                    ? 'Upload profile photograph'
                    : 'Carregar fotografia de perfil'
                }
                title={
                  photoURL
                    ? lang === 'en'
                      ? 'Change photo'
                      : 'Alterar foto'
                    : lang === 'en'
                    ? 'Add photo'
                    : 'Adicionar foto'
                }
                className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-[#9A6F18] hover:bg-[#7F5A10] text-white border-2 border-white flex items-center justify-center shadow-sm transition-colors"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9A6F18] truncate">
                <Tx text={settings.churchName} />
              </p>
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#1F1B16] leading-tight truncate">
                {memberName || firstName || (lang === 'en' ? 'Member' : 'Membro')}
              </h2>
              {memberEmail && (
                <p className="text-xs text-[#5E5649] truncate">{memberEmail}</p>
              )}
              {profileUpdatedRecently && (
                <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[#15803D] mt-0.5">
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                  <span>{lang === 'en' ? 'Profile updated' : 'Perfil actualizado'}</span>
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenPhotoModal}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#9A6F18] hover:bg-[#7F5A10] text-white text-xs font-semibold rounded-lg min-h-[38px] whitespace-nowrap transition-colors shadow-xs"
            >
              <Camera className="w-3.5 h-3.5 shrink-0" />
              <span>
                {photoURL
                  ? lang === 'en'
                    ? 'Change Photo'
                    : 'Alterar Foto'
                  : lang === 'en'
                  ? 'Add Photo'
                  : 'Adicionar Foto'}
              </span>
            </button>
            {photoURL && onRemovePhoto && (
              <button
                type="button"
                disabled={removingPhoto}
                onClick={onRemovePhoto}
                title={lang === 'en' ? 'Remove Photo' : 'Remover Foto'}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-2 bg-white border border-[#E8E1D2] hover:border-[#B91C1C] hover:text-[#B91C1C] text-[#5E5649] text-xs font-semibold rounded-lg min-h-[38px] whitespace-nowrap transition-colors disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xl:inline">
                  {lang === 'en' ? 'Remove' : 'Remover'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectTab('perfil')}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#FBF7EE] hover:bg-[#F3E9D2] border border-[#E5D4AC] text-[#1F1B16] text-xs font-semibold rounded-lg min-h-[38px] whitespace-nowrap transition-colors"
            >
              <User className="w-3.5 h-3.5 text-[#9A6F18] shrink-0" />
              <span>{lang === 'en' ? 'Edit Profile' : 'Editar Perfil'}</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 bg-white border border-[#E8E1D2] hover:border-[#B91C1C] hover:bg-red-50 hover:text-[#B91C1C] text-[#5E5649] text-xs font-semibold rounded-lg min-h-[38px] whitespace-nowrap transition-colors"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{lang === 'en' ? 'Sign Out' : 'Sair'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Compact Notification Indicators */}
      <section className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => onSelectTab('conversas')}
          className={`rounded-xl border px-2.5 py-2 sm:px-3 sm:py-2.5 text-left transition-colors min-h-[54px] flex flex-col justify-center shadow-[0_1px_4px_rgba(31,27,22,0.04)] ${
            unreadCount > 0
              ? 'bg-[#FBF7EE]/95 border-[#C69736] hover:border-[#9A6F18]'
              : 'bg-white/93 border-[#E8E1D2] hover:border-[#C69736]'
          }`}
        >
          <span className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-[#5E5649] truncate">
            <Bell className={`w-3 h-3 shrink-0 ${unreadCount > 0 ? 'text-[#9A6F18]' : 'text-[#7D7465]'}`} />
            <span className="truncate">{lang === 'en' ? 'Alerts' : 'Alertas'}</span>
          </span>
          <span className={`font-mono text-base sm:text-lg font-bold tabular-nums leading-tight mt-0.5 ${unreadCount > 0 ? 'text-[#9A6F18]' : 'text-[#1F1B16]'}`}>
            {unreadCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('avisos')}
          className="bg-white/93 border border-[#E8E1D2] hover:border-[#C69736] rounded-xl px-2.5 py-2 sm:px-3 sm:py-2.5 text-left transition-colors min-h-[54px] flex flex-col justify-center shadow-[0_1px_4px_rgba(31,27,22,0.04)]"
        >
          <span className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-[#5E5649] truncate">
            <Megaphone className="w-3 h-3 shrink-0 text-[#9A6F18]" />
            <span className="truncate">{t('portal.tab.announcements')}</span>
          </span>
          <span className="font-mono text-base sm:text-lg font-bold text-[#1F1B16] tabular-nums leading-tight mt-0.5">
            {publishedNoticesCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('eventos')}
          className="bg-white/93 border border-[#E8E1D2] hover:border-[#C69736] rounded-xl px-2.5 py-2 sm:px-3 sm:py-2.5 text-left transition-colors min-h-[54px] flex flex-col justify-center shadow-[0_1px_4px_rgba(31,27,22,0.04)]"
        >
          <span className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-[#5E5649] truncate">
            <Calendar className="w-3 h-3 shrink-0 text-[#9A6F18]" />
            <span className="truncate">{t('portal.tab.events')}</span>
          </span>
          <span className="font-mono text-base sm:text-lg font-bold text-[#1F1B16] tabular-nums leading-tight mt-0.5">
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
                className={`group rounded-xl border p-2.5 sm:p-3 text-left transition-all flex flex-col justify-between gap-1.5 min-h-[76px] sm:min-h-[82px] shadow-[0_1px_4px_rgba(31,27,22,0.04)] hover:shadow-[0_4px_12px_rgba(154,111,24,0.10)] focus:outline-none focus:ring-2 focus:ring-[#C69736]/40 ${
                  highlight
                    ? 'bg-[#FBF7EE]/95 border-[#C69736] hover:border-[#9A6F18]'
                    : 'bg-white/93 border-[#E8E1D2] hover:border-[#C69736]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#FAF8F4] border border-[#E8E1D2] group-hover:bg-[#FBF7EE] group-hover:border-[#E5D4AC] flex items-center justify-center text-[#9A6F18] shrink-0 transition-colors">
                    <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  {card.badge !== undefined ? (
                    <span
                      className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums shrink-0 ${
                        highlight
                          ? 'bg-[#9A6F18] text-white'
                          : 'bg-[#FAF8F4] text-[#1F1B16] border border-[#E8E1D2]'
                      }`}
                    >
                      {card.badge}
                    </span>
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-[#7D7465]/60 group-hover:text-[#9A6F18] shrink-0" />
                  )}
                </div>

                <div className="min-w-0">
                  <p className="text-xs sm:text-[13px] font-semibold text-[#1F1B16] leading-tight truncate">
                    {card.title}
                  </p>
                  <p className="text-[10px] sm:text-[11px] text-[#5E5649] leading-tight truncate mt-0.5">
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
