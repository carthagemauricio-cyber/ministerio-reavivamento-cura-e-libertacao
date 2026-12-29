import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Download,
  FileText,
  Headphones,
  HeartHandshake,
  MapPin,
  Megaphone,
  Pin,
  Play,
  Quote,
  Video,
  X,
} from 'lucide-react';
import {
  EVENT_STATUS_LABELS,
  EVENT_TYPE_LABELS,
  GENERATED_IMAGES,
  SERMON_CATEGORY_LABELS,
} from '../data/defaults';
import { useAuth } from '../context/AuthContext';
import { useLanguage, Tx } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';
import { formatFileSize, sanitizeExternalUrl } from '../services/firestoreService';
import type { ChurchEvent, Sermon } from '../types/church';
import { MediaWithFallback } from '../components/MediaWithFallback';
import { useToast } from '../components/Toast';

export function HomePage() {
  const { navigate } = useRouter();
  const { user } = useAuth();
  const { t, formatDisplayDate } = useLanguage();
  const { settings, events, sermons, libraryDocs, testimonials, announcements } = useSiteData();
  const { showToast } = useToast();

  const [selectedEvent, setSelectedEvent] = useState<ChurchEvent | null>(null);
  const [activeSermon, setActiveSermon] = useState<Sermon | null>(null);

  const visibleAnnouncements = useMemo(() => {
    return announcements
      .filter((a) => a.status === 'published' && (a.audience === 'all' || Boolean(user)))
      .slice(0, 4);
  }, [announcements, user]);

  const upcomingEvents = events.slice(0, 3);
  const latestSermons = sermons.slice(0, 3);
  const recentDocs = libraryDocs
    .filter((d) => d.visibility === 'public' || (user && d.visibility === 'members'))
    .slice(0, 4);
  const approvedTestimonials = testimonials.filter((item) => item.status === 'approved').slice(0, 3);

  const handleQuickDownload = (fileUrl: string, title: string) => {
    const safeUrl = sanitizeExternalUrl(fileUrl);
    if (!safeUrl) return;
    const link = document.createElement('a');
    link.href = safeUrl;
    link.download = '';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`${t('common.download')}: "${title}".`);
  };

  return (
    <div>
      {/* A. HERO SECTION */}
      <section className="relative bg-church-brown text-white overflow-hidden">
        <div className="absolute inset-0">
          <MediaWithFallback
            src={settings.heroImageUrl || GENERATED_IMAGES.hero}
            alt={t('brand.name')}
            loading="eager"
            className="w-full h-full object-cover opacity-40"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-church-brown via-church-brown/80 to-church-brown/50" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 lg:py-36">
          <div className="max-w-3xl">
            <p className="text-xs sm:text-sm uppercase tracking-[0.24em] text-[#9A6F18] font-semibold mb-5">
              <Tx text={settings.slogan} />
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-white leading-[1.08]">
              <Tx text={settings.heroHeadline} />
            </h1>
            <p className="mt-6 text-base sm:text-lg text-white/90 leading-relaxed max-w-2xl">
              <Tx text={settings.heroSubheadline} />
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => navigate('/sobre-nos')}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-church-gold hover:bg-church-gold-dark text-white text-xs sm:text-sm font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[48px]"
              >
                {t('home.learnMore')}
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => navigate('/pedido-de-oracao')}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-white/10 hover:bg-white/20 text-white border border-white/40 text-xs sm:text-sm font-semibold uppercase tracking-wider rounded-lg transition-colors min-h-[48px]"
              >
                <HeartHandshake className="w-4 h-4 text-[#9A6F18]" />
                {t('nav.prayerBtn')}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* REAL-TIME ANNOUNCEMENTS & NOTICES */}
      {visibleAnnouncements.length > 0 && (
        <section className="bg-church-cream border-b border-church-beige">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
              <div>
                <p className="text-xs uppercase tracking-[0.22em] text-church-gold font-semibold mb-1.5 flex items-center gap-1.5">
                  <Megaphone className="w-3.5 h-3.5" />
                  {t('home.announcementsTitle')}
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-church-brown">
                  {t('home.announcementsTitle')}
                </h2>
              </div>
              {user && (
                <button
                  type="button"
                  onClick={() => navigate('/area-dos-membros')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-church-brown hover:text-church-gold transition-colors whitespace-nowrap"
                >
                  {t('nav.memberArea')}
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {visibleAnnouncements.map((ann) => (
                <article
                  key={ann.id}
                  className={`bg-white border rounded-xl p-5 sm:p-6 flex flex-col gap-2.5 ${
                    ann.isPinned ? 'border-church-gold shadow-xs' : 'border-church-beige'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs text-church-muted">
                    {ann.isPinned && (
                      <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-church-gold">
                        <Pin className="w-3 h-3" />
                        {t('home.pinned')}
                      </span>
                    )}
                    <span className="font-semibold text-church-brown uppercase tracking-wider">
                      {t(`ann.cat.${ann.category}`, ann.category)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {formatDisplayDate(ann.publishAt || ann.createdAt)}
                    </span>
                  </div>
                  <h3 className="font-serif text-xl font-semibold text-church-brown leading-snug">
                    <Tx text={ann.title} />
                  </h3>
                  <p className="text-sm text-church-muted leading-relaxed whitespace-pre-line line-clamp-3">
                    <Tx text={ann.body} />
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* B. OUR MISSION */}
      <section className="bg-white border-b border-church-beige">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 text-center">
          <p className="text-xs uppercase tracking-[0.24em] text-church-gold font-semibold mb-3">
            {t('about.mission')}
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-church-brown">
            <Tx text={settings.missionTitle} />
          </h2>
          <div className="gold-rule mx-auto my-6" />
          <p className="text-lg sm:text-xl text-church-ink/85 leading-relaxed max-w-3xl mx-auto">
            <Tx text={settings.missionText} />
          </p>
        </div>
      </section>

      {/* C. BIBLE VERSE SECTION */}
      <section className="bg-church-brown text-white border-b border-white/15">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 text-center">
          <Quote className="w-8 h-8 text-[#9A6F18] mx-auto mb-5 opacity-90" />
          <blockquote className="font-serif italic text-2xl sm:text-4xl font-medium text-white leading-snug">
            “<Tx text={settings.verseText} />”
          </blockquote>
          <p className="mt-5 text-sm uppercase tracking-[0.2em] text-[#9A6F18] font-semibold">
            <Tx text={settings.verseReference} />
          </p>
        </div>
      </section>

      {/* D. ABOUT THE MINISTRY */}
      <section className="bg-church-cream border-b border-church-beige">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6">
              <div className="aspect-[4/3] rounded-xl overflow-hidden border border-church-beige bg-white">
                <MediaWithFallback
                  src={GENERATED_IMAGES.fellowship}
                  alt={t('brand.name')}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-6 space-y-5">
              <p className="text-xs uppercase tracking-[0.22em] text-church-gold font-semibold">
                {t('home.aboutLabel')}
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-church-brown leading-tight">
                <Tx text={settings.primaryMission} />
              </h2>
              <p className="text-base text-church-muted leading-relaxed">
                <Tx text={settings.aboutSummary} />
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/nossa-historia')}
                  className="inline-flex items-center gap-2 px-5 py-3 bg-church-brown hover:bg-church-brown-soft text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[44px]"
                >
                  {t('nav.history')}
                  <ArrowRight className="w-4 h-4 text-[#9A6F18]" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/ministerio')}
                  className="inline-flex items-center gap-2 px-5 py-3 border border-church-gold text-church-brown hover:bg-church-gold/10 text-xs font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[44px]"
                >
                  {t('nav.ministries')}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* E. UPCOMING EVENTS */}
      <section className="bg-white border-b border-church-beige">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs uppercase tracking-[0.22em] text-church-gold font-semibold mb-2">
                {t('nav.events')}
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-church-brown">
                {t('home.upcomingEvents')}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/cultos-e-eventos')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-church-brown hover:text-church-gold transition-colors whitespace-nowrap"
            >
              {t('home.viewAllEvents')}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {upcomingEvents.map((ev) => (
              <article
                key={ev.id}
                className="bg-church-cream border border-church-beige rounded-xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/10] overflow-hidden bg-church-brown">
                  <MediaWithFallback
                    src={ev.bannerUrl || GENERATED_IMAGES.worship}
                    alt={ev.title}
                    fallbackTitle={ev.title}
                  />
                </div>
                <div className="p-6 flex-1 flex flex-col">
                  <div className="text-xs text-church-muted font-medium flex flex-wrap items-center gap-1.5 mb-2">
                    <span className="text-church-gold font-semibold">
                      <Tx text={EVENT_TYPE_LABELS[ev.eventType] || ev.eventType} />
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      <Tx text={EVENT_STATUS_LABELS[ev.status] || ev.status} />
                    </span>
                  </div>
                  <h3 className="font-serif text-xl font-semibold text-church-brown leading-snug mb-3">
                    <Tx text={ev.title} />
                  </h3>
                  <div className="space-y-1.5 text-sm text-church-ink/85 mb-4 tabular-nums">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-church-gold shrink-0" />
                      <span>
                        {ev.date} · {ev.startTime}
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-church-gold shrink-0 mt-0.5" />
                      <span>
                        <Tx text={ev.location} />
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-church-muted leading-relaxed line-clamp-3 flex-1 mb-5">
                    <Tx text={ev.description} />
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedEvent(ev)}
                    className="w-full py-2.5 px-4 border border-church-brown text-church-brown hover:bg-church-brown hover:text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[44px]"
                  >
                    {t('events.registration')}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* F. LATEST SERMONS */}
      <section className="bg-church-cream border-b border-church-beige">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs uppercase tracking-[0.22em] text-church-gold font-semibold mb-2">
                {t('nav.sermons')}
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-church-brown">
                {t('home.recentSermons')}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/pregacoes')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-church-brown hover:text-church-gold transition-colors whitespace-nowrap"
            >
              {t('home.viewAllSermons')}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {latestSermons.map((sermon) => (
              <article
                key={sermon.id}
                className="bg-white border border-church-beige rounded-xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/10] overflow-hidden bg-church-brown relative">
                  <MediaWithFallback
                    src={sermon.thumbnailUrl || GENERATED_IMAGES.prayer}
                    alt={sermon.title}
                    fallbackTitle={sermon.title}
                  />
                </div>
                <div className="p-6 flex-1 flex flex-col">
                  <div className="text-xs text-church-muted flex flex-wrap items-center gap-1.5 mb-2 tabular-nums">
                    <span className="text-church-gold font-semibold">
                      <Tx text={SERMON_CATEGORY_LABELS[sermon.category] || sermon.category} />
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{sermon.date}</span>
                  </div>
                  <h3 className="font-serif text-xl font-semibold text-church-brown leading-snug mb-1.5">
                    <Tx text={sermon.title} />
                  </h3>
                  <p className="text-xs font-medium text-church-gold mb-3">
                    {sermon.preacher} · <Tx text={sermon.bibleReference} />
                  </p>
                  <p className="text-sm text-church-muted leading-relaxed line-clamp-3 flex-1 mb-5">
                    <Tx text={sermon.description} />
                  </p>

                  {sermon.category === 'audio' && sermon.mediaUrl && (
                    <audio controls className="w-full mb-4 h-10" src={sanitizeExternalUrl(sermon.mediaUrl)} />
                  )}

                  <button
                    type="button"
                    onClick={() => setActiveSermon(sermon)}
                    className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 bg-church-brown hover:bg-church-brown-soft text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[44px]"
                  >
                    {sermon.category === 'video' ? (
                      <>
                        <Video className="w-4 h-4 text-[#9A6F18]" />
                        {t('sermons.watchListen')}
                      </>
                    ) : sermon.category === 'audio' ? (
                      <>
                        <Headphones className="w-4 h-4 text-[#9A6F18]" />
                        {t('sermons.watchListen')}
                      </>
                    ) : (
                      <>
                        <BookOpen className="w-4 h-4 text-[#9A6F18]" />
                        {t('sermons.readMessage')}
                      </>
                    )}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* G. DIGITAL LIBRARY PREVIEW */}
      <section className="bg-white border-b border-church-beige">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-xs uppercase tracking-[0.22em] text-church-gold font-semibold">
                {t('nav.library')}
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-church-brown leading-tight">
                {t('library.title')}
              </h2>
              <p className="text-base text-church-muted leading-relaxed">
                {t('library.subtitle')}
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/biblioteca-digital')}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-church-gold hover:bg-church-gold-dark text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[44px]"
                >
                  {t('library.title')}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              {recentDocs.length === 0 ? (
                <div className="bg-church-cream border border-church-beige rounded-xl p-8 text-center">
                  <FileText className="w-8 h-8 text-church-gold mx-auto mb-3" />
                  <p className="text-sm text-church-muted max-w-md mx-auto">
                    {t('library.empty')}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-church-beige border border-church-beige rounded-xl bg-church-cream/60">
                  {recentDocs.map((docItem) => (
                    <div
                      key={docItem.id}
                      className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="text-xs text-church-muted flex flex-wrap items-center gap-1.5 mb-1 tabular-nums">
                          <span className="font-semibold text-church-gold">
                            <Tx text={docItem.category} />
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{docItem.fileType}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatFileSize(docItem.fileSize)}</span>
                          {docItem.visibility === 'members' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-church-brown font-semibold">
                                {t('common.membersOnly')}
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="font-serif text-lg font-semibold text-church-brown truncate">
                          <Tx text={docItem.title} />
                        </h3>
                        <p className="text-sm text-church-muted line-clamp-1 mt-0.5">
                          <Tx text={docItem.description} />
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleQuickDownload(docItem.fileUrl, docItem.title)}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-church-gold text-church-brown hover:bg-church-gold hover:text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors shrink-0 min-h-[42px]"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {t('common.download')}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* H. TESTIMONIALS */}
      <section className="bg-church-cream border-b border-church-beige">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs uppercase tracking-[0.22em] text-church-gold font-semibold mb-2">
                {t('nav.testimonials')}
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-church-brown">
                {t('home.testimonialsTitle')}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/testemunhos')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-church-brown hover:text-church-gold transition-colors whitespace-nowrap"
            >
              {t('testimonials.share')}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {approvedTestimonials.map((item) => (
              <article
                key={item.id}
                className="bg-white border border-church-beige rounded-xl p-7 flex flex-col justify-between"
              >
                <div>
                  <p className="text-xs text-church-gold font-semibold mb-3">
                    <Tx text={item.category} />
                  </p>
                  <h3 className="font-serif text-xl font-semibold text-church-brown mb-3 leading-snug">
                    <Tx text={item.title} />
                  </h3>
                  <p className="text-sm text-church-ink/85 leading-relaxed">
                    “<Tx text={item.content} />”
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-church-beige text-xs text-church-muted">
                  <span className="font-semibold text-church-brown">{item.authorName}</span>
                  {item.authorLocation && (
                    <>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{item.authorLocation}</span>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* I. CALL TO ACTION */}
      <section className="relative bg-church-brown text-white overflow-hidden">
        <div className="absolute inset-0">
          <MediaWithFallback
            src={GENERATED_IMAGES.ctaSunrise}
            alt={t('brand.name')}
            className="w-full h-full object-cover opacity-30"
          />
          <div className="absolute inset-0 bg-church-brown/80" />
        </div>
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-24 text-center">
          <h2 className="font-serif text-3xl sm:text-5xl font-semibold text-white leading-tight">
            <Tx text={settings.ctaHeadline} />
          </h2>
          <p className="mt-5 text-base sm:text-lg text-white/85 max-w-2xl mx-auto leading-relaxed">
            <Tx text={settings.ctaText} />
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => navigate('/contactos')}
              className="inline-flex items-center gap-2 px-7 py-3.5 bg-church-gold hover:bg-church-gold-dark text-white text-xs sm:text-sm font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[48px]"
            >
              {t('home.talkToUs')}
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/pedido-de-oracao')}
              className="inline-flex items-center gap-2 px-7 py-3.5 border border-white/50 text-white hover:bg-white/10 text-xs sm:text-sm font-semibold uppercase tracking-wider rounded-lg transition-colors min-h-[48px]"
            >
              {t('home.sendPrayer')}
            </button>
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
          <div className="bg-white border border-church-beige rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="aspect-[16/9] bg-church-brown relative">
              <MediaWithFallback
                src={selectedEvent.bannerUrl || GENERATED_IMAGES.worship}
                alt={selectedEvent.title}
              />
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                aria-label={t('common.close')}
                className="absolute top-3 right-3 w-10 h-10 rounded-full bg-white/95 text-church-brown flex items-center justify-center hover:bg-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="text-xs text-church-muted">
                <span className="font-semibold text-church-gold">
                  <Tx text={EVENT_TYPE_LABELS[selectedEvent.eventType] || selectedEvent.eventType} />
                </span>{' '}
                · <Tx text={EVENT_STATUS_LABELS[selectedEvent.status] || selectedEvent.status} />
              </div>
              <h3 className="font-serif text-2xl font-semibold text-church-brown">
                <Tx text={selectedEvent.title} />
              </h3>
              <div className="space-y-1.5 text-sm text-church-ink/85 tabular-nums">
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
              <p className="text-sm text-church-muted leading-relaxed whitespace-pre-line">
                <Tx text={selectedEvent.description} />
              </p>
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedEvent(null)}
                  className="px-5 py-2.5 bg-church-brown text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[44px]"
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
          <div className="bg-white border border-church-beige rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-church-gold font-semibold">
                  <Tx text={SERMON_CATEGORY_LABELS[activeSermon.category]} /> · {activeSermon.date}
                </p>
                <h3 className="font-serif text-2xl font-semibold text-church-brown mt-1">
                  <Tx text={activeSermon.title} />
                </h3>
                <p className="text-sm text-church-muted mt-1">
                  {activeSermon.preacher} · <Tx text={activeSermon.bibleReference} />
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSermon(null)}
                aria-label={t('common.close')}
                className="w-10 h-10 rounded-lg border border-church-beige flex items-center justify-center text-church-brown shrink-0"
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

            <p className="text-sm text-church-ink leading-relaxed">
              <Tx text={activeSermon.description} />
            </p>

            {activeSermon.contentText && (
              <div className="pt-4 border-t border-church-beige text-sm text-church-ink/90 leading-relaxed whitespace-pre-line">
                <Tx text={activeSermon.contentText} />
              </div>
            )}

            <div className="pt-3 flex items-center justify-between gap-3">
              {activeSermon.downloadUrl ? (
                <a
                  href={sanitizeExternalUrl(activeSermon.downloadUrl)}
                  download
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-church-gold text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[42px]"
                >
                  <Download className="w-4 h-4" />
                  {t('common.download')}
                </a>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => {
                  setActiveSermon(null);
                  navigate('/pregacoes');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-church-brown hover:text-church-gold"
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
