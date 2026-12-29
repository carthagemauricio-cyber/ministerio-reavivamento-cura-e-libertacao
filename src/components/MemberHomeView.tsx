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
import { SaasButton, SaasCard } from './ui/SaasPrimitives';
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

interface QuickItem {
  tab: MemberPortalTab;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  count?: number;
  highlight?: boolean;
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

  const greetingText = useMemo(() => {
    const h = new Date().getHours();
    if (lang === 'en') {
      return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    }
    return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  }, [lang]);

  // 4 Priority Quick Actions — simple, clear, immediate value
  const priorityItems: QuickItem[] = [
    {
      tab: 'oracao',
      title: lang === 'en' ? 'Prayer Request' : 'Pedido de Oração',
      subtitle:
        lang === 'en'
          ? 'Share a confidential prayer need'
          : 'Envie um pedido confidencial à equipa',
      icon: HeartHandshake,
    },
    {
      tab: 'avisos',
      title: lang === 'en' ? 'Church Notices' : 'Avisos da Igreja',
      subtitle:
        publishedNoticesCount > 0
          ? lang === 'en'
            ? `${publishedNoticesCount} active notice(s)`
            : `${publishedNoticesCount} aviso(s) publicado(s)`
          : lang === 'en'
          ? 'Latest announcements'
          : 'Últimos comunicados',
      icon: Megaphone,
      count: publishedNoticesCount,
    },
    {
      tab: 'testemunho',
      title: lang === 'en' ? 'Testimonies' : 'Testemunhos',
      subtitle:
        lang === 'en'
          ? 'Read stories or share yours'
          : 'Leia ou partilhe o seu testemunho',
      icon: MessageCircleHeart,
    },
    {
      tab: 'conversas',
      title: lang === 'en' ? 'Messages & Alerts' : 'Mensagens e Alertas',
      subtitle:
        unreadCount > 0
          ? lang === 'en'
            ? `${unreadCount} unread reply(ies)`
            : `${unreadCount} notificação(ões) por ler`
          : lang === 'en'
          ? 'Pastoral replies & updates'
          : 'Respostas pastorais e notificações',
      icon: MessageSquare,
      count: unreadCount,
      highlight: unreadCount > 0,
    },
  ];

  // Organized Secondary Community & Resources Links
  const exploreItems: QuickItem[] = [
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
      count: upcomingEventsCount,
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
      subtitle: lang === 'en' ? 'Documents & books' : 'Documentos e livros',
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
      subtitle: lang === 'en' ? 'Authorized summaries' : 'Informação autorizada',
      icon: Landmark,
    },
    {
      tab: 'assistencia',
      title: t('portal.tab.assistance'),
      subtitle: lang === 'en' ? 'Pastoral counseling' : 'Aconselhamento pastoral',
      icon: Sparkles,
    },
    {
      tab: 'sobre',
      title: t('portal.tab.church'),
      subtitle: lang === 'en' ? 'History & leadership' : 'História e liderança',
      icon: Info,
    },
    {
      tab: 'contacto',
      title: t('portal.tab.contact'),
      subtitle: lang === 'en' ? 'Talk with our team' : 'Falar com a equipa',
      icon: Mail,
    },
  ];

  return (
    <div className="space-y-3.5">
      {/* Welcoming Member Hero / Profile Strip */}
      <SaasCard className="p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="flex items-center gap-3.5 min-w-0">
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
                      ? 'Change profile photo'
                      : 'Alterar fotografia de perfil'
                    : lang === 'en'
                    ? 'Add profile photo'
                    : 'Adicionar fotografia de perfil'
                }
                className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-[#9A6F18] hover:bg-[#7F5A10] text-white border-2 border-white flex items-center justify-center shadow-sm transition-colors"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#9A6F18] truncate">
                {greetingText}
                <span aria-hidden="true"> · </span>
                <Tx text={settings.churchName} />
              </p>
              <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#1F1B16] leading-tight truncate">
                {firstName || (lang === 'en' ? 'Member' : 'Membro')}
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

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <SaasButton
              variant="primary"
              size="sm"
              icon={Camera}
              onClick={onOpenPhotoModal}
            >
              {photoURL
                ? lang === 'en'
                  ? 'Change photo'
                  : 'Alterar foto'
                : lang === 'en'
                ? 'Add photo'
                : 'Adicionar foto'}
            </SaasButton>
            {photoURL && onRemovePhoto && (
              <SaasButton
                variant="secondary"
                size="sm"
                icon={Trash2}
                disabled={removingPhoto}
                onClick={onRemovePhoto}
                title={lang === 'en' ? 'Remove photo' : 'Remover foto'}
              >
                <span className="hidden xl:inline">{lang === 'en' ? 'Remove' : 'Remover'}</span>
              </SaasButton>
            )}
            <SaasButton
              variant="secondary"
              size="sm"
              icon={User}
              onClick={() => onSelectTab('perfil')}
            >
              {lang === 'en' ? 'My profile' : 'Meu perfil'}
            </SaasButton>
            <SaasButton
              variant="ghost"
              size="sm"
              icon={LogOut}
              onClick={onLogout}
              className="hover:!text-[#B91C1C]"
            >
              <span className="hidden sm:inline">{lang === 'en' ? 'Sign out' : 'Sair'}</span>
            </SaasButton>
          </div>
        </div>
      </SaasCard>

      {/* Unread Alert Callout (only shown when truly actionable) */}
      {unreadCount > 0 && (
        <button
          type="button"
          onClick={() => onSelectTab('conversas')}
          className="w-full bg-[#FBF7EE] border border-[#E5D4AC] hover:border-[#9A6F18] rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Bell className="w-4 h-4 text-[#9A6F18] shrink-0" />
            <p className="text-xs font-medium text-[#1F1B16] truncate">
              {lang === 'en'
                ? `You have ${unreadCount} unread notification(s) or pastoral reply(ies).`
                : `Tem ${unreadCount} notificação(ões) ou resposta(s) pastoral(is) por ler.`}
            </p>
          </div>
          <span className="text-[11.5px] font-semibold text-[#9A6F18] whitespace-nowrap shrink-0 flex items-center gap-0.5">
            {lang === 'en' ? 'Open' : 'Abrir'}
            <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </button>
      )}

      {/* Priority Quick Actions (4 clear cards) */}
      <section className="space-y-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7D7465] px-0.5">
          {lang === 'en' ? 'Quick access' : 'Acesso rápido'}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {priorityItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.tab}
                type="button"
                onClick={() => onSelectTab(item.tab)}
                className={`group rounded-xl border p-3.5 text-left transition-all flex items-start justify-between gap-2.5 shadow-[0_1px_3px_rgba(31,27,22,0.03)] hover:shadow-[0_4px_12px_rgba(154,111,24,0.08)] ${
                  item.highlight
                    ? 'bg-[#FBF7EE] border-[#C69736]'
                    : 'bg-white border-[#E8E1D2] hover:border-[#C69736]'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[#FAF8F4] border border-[#E8E1D2] group-hover:bg-[#FBF7EE] flex items-center justify-center text-[#9A6F18] shrink-0 transition-colors">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#1F1B16] leading-snug truncate">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-[#5E5649] leading-snug mt-0.5 line-clamp-2">
                      {item.subtitle}
                    </p>
                  </div>
                </div>
                {typeof item.count === 'number' && item.count > 0 ? (
                  <span className="font-mono text-[11px] font-bold text-[#9A6F18] tabular-nums shrink-0">
                    {item.count}
                  </span>
                ) : (
                  <ChevronRight className="w-4 h-4 text-[#7D7465]/60 group-hover:text-[#9A6F18] shrink-0 mt-0.5" />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Organized Community & Resources List */}
      <section className="space-y-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7D7465] px-0.5">
          {lang === 'en' ? 'Community & resources' : 'Comunidade e recursos'}
        </h3>
        <SaasCard className="divide-y divide-[#E8E1D2]/70 overflow-hidden">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:gap-px bg-[#E8E1D2]/60">
            {exploreItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.tab}
                  type="button"
                  onClick={() => onSelectTab(item.tab)}
                  className="group bg-white hover:bg-[#FAF8F4] px-3.5 py-3 text-left transition-colors flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 text-[#9A6F18] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#1F1B16] truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-[#5E5649] truncate">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  {typeof item.count === 'number' && item.count > 0 ? (
                    <span className="font-mono text-[10.5px] font-semibold text-[#7D7465] tabular-nums shrink-0">
                      {item.count}
                    </span>
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-[#7D7465]/50 group-hover:text-[#9A6F18] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </SaasCard>
      </section>
    </div>
  );
}
