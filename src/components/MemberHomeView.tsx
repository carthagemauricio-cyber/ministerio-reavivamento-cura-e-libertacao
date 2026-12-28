import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Compass,
  Download,
  FileText,
  Headphones,
  HeartHandshake,
  Image as ImageIcon,
  Landmark,
  Mail,
  MapPin,
  Megaphone,
  MessageCircleHeart,
  MessageSquare,
  Phone,
  Pin,
  Play,
  Quote,
  Sparkles,
  User,
  Video,
  X,
} from 'lucide-react';
import { MediaWithFallback } from './MediaWithFallback';
import {
  EVENT_STATUS_LABELS,
  EVENT_TYPE_LABELS,
  GENERATED_IMAGES,
  MINISTRY_CATEGORY_LABELS,
  SERMON_CATEGORY_LABELS,
} from '../data/defaults';
import { useLanguage, Tx } from '../context/LanguageContext';
import { useSiteData } from '../context/SiteDataContext';
import type { MemberPortalTab } from '../context/RouterContext';
import { formatFileSize, sanitizeExternalUrl } from '../services/firestoreService';
import type { ChurchEvent, LibraryDocument, Sermon } from '../types/church';

interface MemberHomeViewProps {
  memberName: string;
  unreadCount: number;
  onSelectTab: (tab: MemberPortalTab) => void;
  onDownloadDoc: (docItem: LibraryDocument) => void;
}

export function MemberHomeView({
  memberName,
  unreadCount,
  onSelectTab,
  onDownloadDoc,
}: MemberHomeViewProps) {
  const { lang, t, formatDisplayDate, translateTestimonialCategory } = useLanguage();
  const {
    settings,
    announcements,
    events,
    sermons,
    libraryDocs,
    ministries,
    testimonials,
  } = useSiteData();

  const [selectedEvent, setSelectedEvent] = useState<ChurchEvent | null>(null);
  const [activeSermon, setActiveSermon] = useState<Sermon | null>(null);

  const visibleAnnouncements = useMemo(() => {
    return announcements.filter((a) => a.status === 'published').slice(0, 4);
  }, [announcements]);

  const upcomingEvents = useMemo(() => events.slice(0, 3), [events]);
  const latestSermons = useMemo(() => sermons.slice(0, 3), [sermons]);
  const featuredMinistries = useMemo(
    () => [...ministries].sort((a, b) => a.order - b.order).slice(0, 3),
    [ministries]
  );
  const recentDocs = useMemo(
    () =>
      libraryDocs
        .filter((d) => d.visibility === 'public' || d.visibility === 'members')
        .slice(0, 4),
    [libraryDocs]
  );
  const approvedTestimonials = useMemo(
    () => testimonials.filter((item) => item.status === 'approved').slice(0, 3),
    [testimonials]
  );

  const quickActions: {
    tab: MemberPortalTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { tab: 'eventos', label: t('portal.tab.events'), icon: Calendar },
    { tab: 'pregacoes', label: t('portal.tab.sermons'), icon: Video },
    { tab: 'biblioteca', label: t('portal.tab.library'), icon: BookOpen },
    { tab: 'galeria', label: t('portal.tab.gallery'), icon: ImageIcon },
    { tab: 'oracao', label: t('portal.tab.prayer'), icon: HeartHandshake },
    { tab: 'assistencia', label: t('portal.tab.assistance'), icon: Sparkles },
    { tab: 'conversas', label: t('portal.tab.conversations'), icon: MessageSquare, badge: unreadCount },
    { tab: 'transparencia', label: t('portal.tab.finance'), icon: Landmark },
  ];

  const whatsappDigits = (settings.whatsapp || '').replace(/[^\d]/g, '');

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. COMPACT INSTITUTIONAL HERO BANNER */}
      <section className="relative bg-[#123254] text-white rounded-xl overflow-hidden border border-[#123254]">
        <div className="absolute inset-0">
          <MediaWithFallback
            src={settings.heroImageUrl || GENERATED_IMAGES.hero}
            alt={t('brand.name')}
            className="w-full h-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B2239]/95 via-[#123254]/85 to-[#123254]/55" />
        </div>

        <div className="relative p-5 sm:p-7 max-w-3xl space-y-3">
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#7FE0B0] font-semibold">
            <Tx text={settings.slogan} />
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-white leading-tight">
            <Tx text={settings.heroHeadline} />
          </h2>
          <p className="text-xs sm:text-sm text-[#D7E5E1] leading-relaxed line-clamp-3">
            <Tx text={settings.heroSubheadline} />
          </p>
          {memberName && (
            <p className="text-xs text-[#7FE0B0] font-medium pt-0.5">
              {lang === 'en' ? `Peace be with you, ${memberName}.` : `A paz do Senhor, ${memberName}.`}
            </p>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => onSelectTab('oracao')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#146C43] hover:bg-[#0D4B2E] text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[40px]"
            >
              <HeartHandshake className="w-3.5 h-3.5" />
              {t('home.sendPrayer')}
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('sobre')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white border border-white/30 text-xs font-semibold uppercase tracking-wider rounded-lg transition-colors min-h-[40px]"
            >
              {t('home.learnMore')}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* 2. COMPACT QUICK ACCESS GRID */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        {quickActions.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.tab}
              type="button"
              onClick={() => onSelectTab(item.tab)}
              className="bg-white border border-[#D7E5E1] hover:border-[#146C43] rounded-xl p-3 text-left transition-colors flex items-center gap-2.5 min-h-[52px]"
            >
              <div className="w-8 h-8 rounded-lg bg-[#F4F8F7] border border-[#D7E5E1] flex items-center justify-center shrink-0 text-[#146C43]">
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1 flex items-center justify-between gap-1">
                <span className="text-xs font-semibold text-[#123254] truncate">
                  {item.label}
                </span>
                {item.badge && item.badge > 0 ? (
                  <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#146C43] text-white shrink-0 tabular-nums">
                    {item.badge}
                  </span>
                ) : null}
              </div>
            </button>
          );
        })}
      </section>

      {/* 3. REAL-TIME ANNOUNCEMENTS */}
      <section className="bg-white border border-[#D7E5E1] rounded-xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Megaphone className="w-4 h-4 text-[#146C43] shrink-0" />
            <h3 className="font-serif text-lg sm:text-xl font-semibold text-[#123254] truncate">
              {t('home.announcementsTitle')}
            </h3>
          </div>
          {visibleAnnouncements.length > 0 && (
            <button
              type="button"
              onClick={() => onSelectTab('avisos')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#146C43] hover:text-[#123254] whitespace-nowrap shrink-0"
            >
              {t('common.all')}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {visibleAnnouncements.length === 0 ? (
          <p className="text-xs sm:text-sm text-[#4B6378] py-2">{t('common.noResults')}</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {visibleAnnouncements.map((ann) => (
              <article
                key={ann.id}
                className={`rounded-lg border p-3.5 space-y-1 ${
                  ann.isPinned
                    ? 'bg-[#F4F8F7] border-[#146C43]/40'
                    : 'bg-[#FAFDFC] border-[#D7E5E1]'
                }`}
              >
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[#4B6378]">
                  {ann.isPinned && (
                    <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-[#146C43]">
                      <Pin className="w-3 h-3" />
                      {t('home.pinned')}
                    </span>
                  )}
                  <span className="font-semibold text-[#123254] uppercase tracking-wider">
                    {t(`ann.cat.${ann.category}`, ann.category)}
                  </span>
                  {ann.audience === 'members' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#146C43] font-semibold">
                        {t('common.membersOnly')}
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {formatDisplayDate(ann.publishAt || ann.createdAt)}
                  </span>
                </div>
                <h4 className="text-sm font-semibold text-[#123254] leading-snug">
                  <Tx text={ann.title} />
                </h4>
                <p className="text-xs text-[#4B6378] leading-relaxed line-clamp-2 whitespace-pre-line">
                  <Tx text={ann.body} />
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* 4. BIBLE VERSE STRIP */}
      <section className="bg-[#123254] text-white rounded-xl p-4 sm:p-6 text-center space-y-2">
        <Quote className="w-5 h-5 text-[#7FE0B0] mx-auto opacity-90" />
        <blockquote className="font-serif italic text-lg sm:text-2xl text-white leading-snug max-w-3xl mx-auto">
          “<Tx text={settings.verseText} />”
        </blockquote>
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#7FE0B0] font-semibold">
          <Tx text={settings.verseReference} />
        </p>
      </section>

      {/* 5. MISSION, VISION & ABOUT SUMMARY */}
      <section className="bg-white border border-[#D7E5E1] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-5 aspect-[16/10] lg:aspect-auto bg-[#123254]">
          <MediaWithFallback
            src={GENERATED_IMAGES.fellowship}
            alt={t('brand.name')}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="lg:col-span-7 p-4 sm:p-6 space-y-3">
          <div className="space-y-1">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#146C43] font-semibold">
              {t('about.mission')} · {t('about.vision')}
            </p>
            <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[#123254] leading-snug">
              <Tx text={settings.missionTitle || settings.primaryMission} />
            </h3>
          </div>
          <p className="text-xs sm:text-sm text-[#2B465F] leading-relaxed">
            <Tx text={settings.missionText} />
          </p>
          <p className="text-xs text-[#4B6378] leading-relaxed line-clamp-3">
            <Tx text={settings.aboutSummary} />
          </p>
          {settings.visionText && (
            <div className="pt-2 border-t border-[#D7E5E1] flex items-start gap-2 text-xs text-[#2B465F]">
              <Compass className="w-4 h-4 text-[#146C43] shrink-0 mt-0.5" />
              <p className="leading-relaxed line-clamp-2">
                <strong className="text-[#123254]">{t('about.vision')}:</strong>{' '}
                <Tx text={settings.visionText} />
              </p>
            </div>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => onSelectTab('sobre')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#123254] hover:bg-[#0B2239] text-white text-xs font-semibold rounded-lg min-h-[38px]"
            >
              {t('nav.history')} & {t('nav.ministries')}
              <ArrowRight className="w-3.5 h-3.5 text-[#7FE0B0]" />
            </button>
          </div>
        </div>
      </section>

      {/* 6. UPCOMING EVENTS */}
      {upcomingEvents.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h3 className="font-serif text-lg sm:text-xl font-semibold text-[#123254]">
              {t('home.upcomingEvents')}
            </h3>
            <button
              type="button"
              onClick={() => onSelectTab('eventos')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#146C43] hover:text-[#123254]"
            >
              {t('home.viewAllEvents')}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {upcomingEvents.map((ev) => (
              <article
                key={ev.id}
                className="bg-white border border-[#D7E5E1] rounded-xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/9] bg-[#123254]">
                  <MediaWithFallback
                    src={ev.bannerUrl || GENERATED_IMAGES.worship}
                    alt={ev.title}
                    fallbackTitle={ev.title}
                  />
                </div>
                <div className="p-3.5 flex-1 flex flex-col gap-1.5">
                  <p className="text-[11px] text-[#4B6378]">
                    <span className="font-semibold text-[#146C43]">
                      <Tx text={EVENT_TYPE_LABELS[ev.eventType] || ev.eventType} />
                    </span>
                    {' · '}
                    <Tx text={EVENT_STATUS_LABELS[ev.status] || ev.status} />
                  </p>
                  <h4 className="font-serif text-base font-semibold text-[#123254] leading-snug line-clamp-2">
                    <Tx text={ev.title} />
                  </h4>
                  <div className="text-[11px] text-[#4B6378] space-y-0.5 tabular-nums flex-1">
                    <p className="flex items-center gap-1.5">
                      <Calendar className="w-3 h-3 text-[#146C43] shrink-0" />
                      {ev.date} · {ev.startTime}
                    </p>
                    <p className="flex items-start gap-1.5">
                      <MapPin className="w-3 h-3 text-[#146C43] shrink-0 mt-0.5" />
                      <span className="line-clamp-1">
                        <Tx text={ev.location} />
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedEvent(ev)}
                    className="mt-1.5 w-full py-2 px-3 border border-[#D7E5E1] hover:border-[#123254] hover:bg-[#123254] hover:text-white text-[#123254] text-[11px] font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[38px]"
                  >
                    {t('events.registration')}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 7. LATEST SERMONS */}
      {latestSermons.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h3 className="font-serif text-lg sm:text-xl font-semibold text-[#123254]">
              {t('home.recentSermons')}
            </h3>
            <button
              type="button"
              onClick={() => onSelectTab('pregacoes')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#146C43] hover:text-[#123254]"
            >
              {t('home.viewAllSermons')}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {latestSermons.map((sermon) => (
              <article
                key={sermon.id}
                className="bg-white border border-[#D7E5E1] rounded-xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/9] bg-[#0B2239]">
                  <MediaWithFallback
                    src={sermon.thumbnailUrl || GENERATED_IMAGES.prayer}
                    alt={sermon.title}
                    fallbackTitle={sermon.title}
                  />
                </div>
                <div className="p-3.5 flex-1 flex flex-col gap-1.5">
                  <p className="text-[11px] text-[#4B6378] tabular-nums">
                    <span className="font-semibold text-[#146C43]">
                      <Tx text={SERMON_CATEGORY_LABELS[sermon.category] || sermon.category} />
                    </span>
                    {' · '}
                    {sermon.date}
                  </p>
                  <h4 className="font-serif text-base font-semibold text-[#123254] leading-snug line-clamp-2">
                    <Tx text={sermon.title} />
                  </h4>
                  <p className="text-[11px] text-[#146C43] font-medium line-clamp-1">
                    {sermon.preacher} · <Tx text={sermon.bibleReference} />
                  </p>
                  <p className="text-xs text-[#4B6378] line-clamp-2 flex-1">
                    <Tx text={sermon.description} />
                  </p>
                  {sermon.category === 'audio' && sermon.mediaUrl && (
                    <audio
                      controls
                      className="w-full h-9 mt-1"
                      src={sanitizeExternalUrl(sermon.mediaUrl)}
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveSermon(sermon)}
                    className="mt-1.5 inline-flex items-center justify-center gap-1.5 w-full py-2 px-3 bg-[#123254] hover:bg-[#0B2239] text-white text-[11px] font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[38px]"
                  >
                    {sermon.category === 'video' ? (
                      <Video className="w-3.5 h-3.5 text-[#7FE0B0]" />
                    ) : sermon.category === 'audio' ? (
                      <Headphones className="w-3.5 h-3.5 text-[#7FE0B0]" />
                    ) : (
                      <BookOpen className="w-3.5 h-3.5 text-[#7FE0B0]" />
                    )}
                    {sermon.category === 'video' || sermon.category === 'audio'
                      ? t('sermons.watchListen')
                      : t('sermons.readMessage')}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 8. LEADERSHIP / MINISTRIES PREVIEW */}
      {featuredMinistries.length > 0 && (
        <section className="bg-white border border-[#D7E5E1] rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-serif text-lg sm:text-xl font-semibold text-[#123254]">
              {t('about.leadership')}
            </h3>
            <button
              type="button"
              onClick={() => onSelectTab('sobre')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#146C43] hover:text-[#123254]"
            >
              {t('common.all')}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {featuredMinistries.map((m) => (
              <div
                key={m.id}
                className="bg-[#FAFDFC] border border-[#D7E5E1] rounded-lg p-3.5 space-y-1.5"
              >
                <p className="text-[11px] font-semibold text-[#146C43]">
                  <Tx text={MINISTRY_CATEGORY_LABELS[m.category] || m.category} />
                </p>
                <h4 className="font-serif text-base font-semibold text-[#123254] leading-snug">
                  <Tx text={m.name} />
                </h4>
                <p className="text-xs text-[#4B6378] line-clamp-2">
                  <Tx text={m.description} />
                </p>
                {m.leaderName && (
                  <p className="text-[11px] text-[#2B465F] flex items-center gap-1 pt-1">
                    <User className="w-3 h-3 text-[#146C43] shrink-0" />
                    <span className="truncate">{m.leaderName}</span>
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 9. DIGITAL LIBRARY PREVIEW */}
      <section className="bg-white border border-[#D7E5E1] rounded-xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-serif text-lg sm:text-xl font-semibold text-[#123254]">
              {t('library.title')}
            </h3>
            <p className="text-xs text-[#4B6378]">{t('library.subtitle')}</p>
          </div>
          <button
            type="button"
            onClick={() => onSelectTab('biblioteca')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#146C43] hover:text-[#123254] whitespace-nowrap shrink-0"
          >
            {t('common.all')}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentDocs.length === 0 ? (
          <div className="bg-[#F4F8F7] border border-[#D7E5E1] rounded-lg p-5 text-center">
            <FileText className="w-6 h-6 text-[#146C43] mx-auto mb-1.5" />
            <p className="text-xs text-[#4B6378]">{t('library.empty')}</p>
          </div>
        ) : (
          <div className="divide-y divide-[#D7E5E1] border border-[#D7E5E1] rounded-lg bg-[#FAFDFC]">
            {recentDocs.map((docItem) => (
              <div
                key={docItem.id}
                className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <p className="text-[11px] text-[#4B6378] tabular-nums">
                    <span className="font-semibold text-[#146C43]">
                      <Tx text={docItem.category} />
                    </span>
                    {' · '}
                    {docItem.fileType}
                    {' · '}
                    {formatFileSize(docItem.fileSize)}
                    {docItem.visibility === 'members' && ` · ${t('common.membersOnly')}`}
                  </p>
                  <p className="text-sm font-semibold text-[#123254] truncate">
                    <Tx text={docItem.title} />
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDownloadDoc(docItem)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-white border border-[#146C43] text-[#123254] hover:bg-[#146C43] hover:text-white text-[11px] font-bold uppercase tracking-wider rounded-lg transition-colors shrink-0 min-h-[36px]"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t('common.download')}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 10. APPROVED TESTIMONIALS */}
      {approvedTestimonials.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h3 className="font-serif text-lg sm:text-xl font-semibold text-[#123254]">
              {t('home.testimonialsTitle')}
            </h3>
            <button
              type="button"
              onClick={() => onSelectTab('testemunho')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#146C43] hover:text-[#123254]"
            >
              <MessageCircleHeart className="w-3.5 h-3.5" />
              {t('testimonials.share')}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {approvedTestimonials.map((item) => (
              <article
                key={item.id}
                className="bg-white border border-[#D7E5E1] rounded-xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#146C43]">
                    {translateTestimonialCategory(item.category)}
                  </p>
                  <h4 className="font-serif text-base font-semibold text-[#123254] leading-snug">
                    <Tx text={item.title} />
                  </h4>
                  <p className="text-xs text-[#2B465F] leading-relaxed line-clamp-4">
                    “<Tx text={item.content} />”
                  </p>
                </div>
                <p className="text-[11px] text-[#4B6378] pt-2 border-t border-[#D7E5E1]">
                  <span className="font-semibold text-[#123254]">{item.authorName}</span>
                  {item.authorLocation ? ` · ${item.authorLocation}` : ''}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 11. CALL TO ACTION + CONTACTS & SOCIAL */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-7 relative bg-[#123254] text-white rounded-xl overflow-hidden p-5 sm:p-6 flex flex-col justify-center">
          <div className="absolute inset-0">
            <MediaWithFallback
              src={GENERATED_IMAGES.ctaSunrise}
              alt={t('brand.name')}
              className="w-full h-full object-cover opacity-25"
            />
            <div className="absolute inset-0 bg-[#123254]/80" />
          </div>
          <div className="relative space-y-2.5">
            <h3 className="font-serif text-xl sm:text-2xl font-semibold text-white leading-snug">
              <Tx text={settings.ctaHeadline} />
            </h3>
            <p className="text-xs sm:text-sm text-[#D7E5E1] leading-relaxed">
              <Tx text={settings.ctaText} />
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => onSelectTab('contacto')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#146C43] hover:bg-[#0D4B2E] text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[38px]"
              >
                {t('home.talkToUs')}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('oracao')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-white/40 text-white hover:bg-white/10 text-xs font-semibold uppercase tracking-wider rounded-lg min-h-[38px]"
              >
                {t('home.sendPrayer')}
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#D7E5E1] rounded-xl p-4 sm:p-5 space-y-2.5 text-xs text-[#2B465F]">
          <h3 className="font-serif text-lg font-semibold text-[#123254]">
            {t('home.contactLabel')}
          </h3>
          {settings.address && (
            <p className="flex items-start gap-2">
              <MapPin className="w-3.5 h-3.5 text-[#146C43] shrink-0 mt-0.5" />
              <span><Tx text={settings.address} /></span>
            </p>
          )}
          {settings.phone && (
            <p className="flex items-center gap-2">
              <Phone className="w-3.5 h-3.5 text-[#146C43] shrink-0" />
              <span className="tabular-nums">{settings.phone}</span>
            </p>
          )}
          {settings.email && (
            <p className="flex items-center gap-2 min-w-0">
              <Mail className="w-3.5 h-3.5 text-[#146C43] shrink-0" />
              <span className="truncate">{settings.email}</span>
            </p>
          )}
          <div className="flex flex-wrap gap-2 pt-1.5">
            {whatsappDigits && (
              <a
                href={`https://wa.me/${whatsappDigits}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-lg border border-[#D7E5E1] hover:border-[#146C43] text-[11px] font-semibold text-[#123254]"
              >
                WhatsApp
              </a>
            )}
            {settings.facebookUrl && (
              <a
                href={sanitizeExternalUrl(settings.facebookUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-lg border border-[#D7E5E1] hover:border-[#146C43] text-[11px] font-semibold text-[#123254]"
              >
                Facebook
              </a>
            )}
            {settings.instagramUrl && (
              <a
                href={sanitizeExternalUrl(settings.instagramUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-lg border border-[#D7E5E1] hover:border-[#146C43] text-[11px] font-semibold text-[#123254]"
              >
                Instagram
              </a>
            )}
            {settings.youtubeUrl && (
              <a
                href={sanitizeExternalUrl(settings.youtubeUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-lg border border-[#D7E5E1] hover:border-[#146C43] text-[11px] font-semibold text-[#123254]"
              >
                YouTube
              </a>
            )}
          </div>
        </div>
      </section>

      {/* Event Details Modal */}
      {selectedEvent && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#D7E5E1] rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="aspect-[16/9] bg-[#123254] relative">
              <MediaWithFallback
                src={selectedEvent.bannerUrl || GENERATED_IMAGES.worship}
                alt={selectedEvent.title}
              />
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                aria-label={t('common.close')}
                className="absolute top-3 right-3 w-10 h-10 rounded-full bg-white/95 text-[#123254] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-xs text-[#4B6378]">
                <span className="font-semibold text-[#146C43]">
                  <Tx text={EVENT_TYPE_LABELS[selectedEvent.eventType] || selectedEvent.eventType} />
                </span>{' '}
                · <Tx text={EVENT_STATUS_LABELS[selectedEvent.status] || selectedEvent.status} />
              </p>
              <h3 className="font-serif text-2xl font-semibold text-[#123254]">
                <Tx text={selectedEvent.title} />
              </h3>
              <div className="space-y-1 text-xs sm:text-sm text-[#2B465F] tabular-nums">
                <p>
                  <strong>{t('events.time')}:</strong> {selectedEvent.date} · {selectedEvent.startTime}
                </p>
                <p>
                  <strong>{t('events.location')}:</strong> <Tx text={selectedEvent.location} />
                </p>
                {selectedEvent.registrationInfo && (
                  <p>
                    <strong>{t('events.registration')}:</strong>{' '}
                    <Tx text={selectedEvent.registrationInfo} />
                  </p>
                )}
              </div>
              <p className="text-sm text-[#4B6378] leading-relaxed whitespace-pre-line">
                <Tx text={selectedEvent.description} />
              </p>
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedEvent(null)}
                  className="px-4 py-2 bg-[#123254] text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[40px]"
                >
                  {t('common.close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sermon Reader / Player Modal */}
      {activeSermon && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#D7E5E1] rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-[#146C43] font-semibold">
                  <Tx text={SERMON_CATEGORY_LABELS[activeSermon.category]} /> · {activeSermon.date}
                </p>
                <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[#123254] mt-0.5">
                  <Tx text={activeSermon.title} />
                </h3>
                <p className="text-xs text-[#4B6378] mt-0.5">
                  {activeSermon.preacher} · <Tx text={activeSermon.bibleReference} />
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSermon(null)}
                aria-label={t('common.close')}
                className="w-10 h-10 rounded-lg border border-[#D7E5E1] flex items-center justify-center text-[#123254] shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeSermon.category === 'video' && activeSermon.mediaUrl && (
              <div className="aspect-video bg-black rounded-lg overflow-hidden">
                {activeSermon.mediaUrl.includes('youtube.com') ||
                activeSermon.mediaUrl.includes('youtu.be') ? (
                  <iframe
                    src={activeSermon.mediaUrl.replace('watch?v=', 'embed/')}
                    title={activeSermon.title}
                    className="w-full h-full"
                    allowFullScreen
                  />
                ) : (
                  <video
                    controls
                    className="w-full h-full"
                    src={sanitizeExternalUrl(activeSermon.mediaUrl)}
                  />
                )}
              </div>
            )}

            {activeSermon.category === 'audio' && activeSermon.mediaUrl && (
              <audio
                controls
                className="w-full"
                src={sanitizeExternalUrl(activeSermon.mediaUrl)}
              />
            )}

            <p className="text-sm text-[#123254] leading-relaxed">
              <Tx text={activeSermon.description} />
            </p>

            {activeSermon.contentText && (
              <div className="pt-3 border-t border-[#D7E5E1] text-sm text-[#2B465F] leading-relaxed whitespace-pre-line">
                <Tx text={activeSermon.contentText} />
              </div>
            )}

            <div className="pt-2 flex items-center justify-between gap-3">
              {activeSermon.downloadUrl ? (
                <a
                  href={sanitizeExternalUrl(activeSermon.downloadUrl)}
                  download
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#146C43] text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[40px]"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t('common.download')}
                </a>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => {
                  setActiveSermon(null);
                  onSelectTab('pregacoes');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#123254] hover:text-[#146C43]"
              >
                <Play className="w-3.5 h-3.5" />
                {t('home.viewAllSermons')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
