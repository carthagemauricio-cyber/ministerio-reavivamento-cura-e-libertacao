import React, { useMemo, useState } from 'react';
import { BookOpen, Download, Headphones, Search, Video, X } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { MediaWithFallback } from '../components/MediaWithFallback';
import { GENERATED_IMAGES, SERMON_CATEGORY_LABELS } from '../data/defaults';
import { useLanguage, Tx } from '../context/LanguageContext';
import { useSiteData } from '../context/SiteDataContext';
import { sanitizeExternalUrl } from '../services/firestoreService';
import type { Sermon } from '../types/church';

export function SermonsPage() {
  const { sermons } = useSiteData();
  const { t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('todos');
  const [activeSermon, setActiveSermon] = useState<Sermon | null>(null);

  const categories = useMemo(
    () => [
      { id: 'todos', label: t('common.all') },
      ...Object.entries(SERMON_CATEGORY_LABELS).map(([id, label]) => ({ id, label })),
    ],
    [t]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sermons.filter((s) => {
      const catMatch = selectedCategory === 'todos' || s.category === selectedCategory;
      const textMatch =
        !q ||
        s.title.toLowerCase().includes(q) ||
        s.preacher.toLowerCase().includes(q) ||
        s.bibleReference.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [sermons, searchQuery, selectedCategory]);

  return (
    <div>
      <PageHeader
        kicker={t('nav.sermons')}
        title={t('sermons.title')}
        subtitle={t('home.recentSermons')}
      />

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-10 pb-6 border-b border-[#E8E1D2]">
          <div className="relative w-full lg:max-w-sm">
            <Search className="w-4 h-4 text-[#5E5649] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('common.search')}
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#E8E1D2] rounded-lg text-sm text-[#1F1B16] placeholder:text-[#5E778B] focus:outline-none focus:ring-2 focus:ring-[#9A6F18]"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap min-h-[40px] ${
                  selectedCategory === cat.id
                    ? 'bg-[#1F1B16] text-white'
                    : 'bg-white border border-[#E8E1D2] text-[#5E5649] hover:text-[#1F1B16]'
                }`}
              >
                {cat.id === 'todos' ? cat.label : <Tx text={cat.label} />}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white border border-[#E8E1D2] rounded-xl p-10 text-center">
            <p className="text-base text-[#2B465F]">{t('common.noResults')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {filtered.map((sermon) => (
              <article
                key={sermon.id}
                className="bg-white border border-[#E8E1D2] rounded-xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/10] bg-[#9A6F18]">
                  <MediaWithFallback
                    src={sermon.thumbnailUrl || GENERATED_IMAGES.prayer}
                    alt={sermon.title}
                    fallbackTitle={sermon.title}
                  />
                </div>
                <div className="p-6 flex-1 flex flex-col">
                  <p className="text-xs text-[#5E5649] mb-1.5 tabular-nums">
                    <span className="text-[#9A6F18] font-semibold">
                      <Tx text={SERMON_CATEGORY_LABELS[sermon.category] || sermon.category} />
                    </span>{' '}
                    · {sermon.date}
                  </p>
                  <h2 className="font-serif text-2xl font-semibold text-[#1F1B16] leading-snug mb-1.5">
                    <Tx text={sermon.title} />
                  </h2>
                  <p className="text-xs font-medium text-[#9A6F18] mb-3">
                    {sermon.preacher} · <Tx text={sermon.bibleReference} />
                  </p>
                  <p className="text-sm text-[#5E5649] leading-relaxed flex-1 mb-5">
                    <Tx text={sermon.description} />
                  </p>

                  {sermon.category === 'audio' && sermon.mediaUrl && (
                    <audio controls className="w-full mb-4 h-10" src={sanitizeExternalUrl(sermon.mediaUrl)} />
                  )}

                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => setActiveSermon(sermon)}
                      className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#1F1B16] hover:bg-[#9A6F18] text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[44px]"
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
                    {sermon.downloadUrl && (
                      <a
                        href={sanitizeExternalUrl(sermon.downloadUrl)}
                        download
                        aria-label={`${t('common.download')} ${sermon.title}`}
                        className="inline-flex items-center justify-center px-3.5 border border-[#9A6F18] text-[#1F1B16] hover:bg-[#9A6F18] hover:text-white rounded-lg transition-colors min-h-[44px]"
                      >
                        <Download className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {activeSermon && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E8E1D2] rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[#9A6F18] font-semibold">
                  <Tx text={SERMON_CATEGORY_LABELS[activeSermon.category]} /> · {activeSermon.date}
                </p>
                <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F1B16] mt-1">
                  <Tx text={activeSermon.title} />
                </h3>
                <p className="text-sm text-[#5E5649] mt-1">
                  {activeSermon.preacher} · <Tx text={activeSermon.bibleReference} />
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSermon(null)}
                aria-label={t('common.close')}
                className="w-10 h-10 rounded-lg border border-[#E8E1D2] flex items-center justify-center text-[#1F1B16] shrink-0"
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
                  <video controls className="w-full h-full" src={sanitizeExternalUrl(activeSermon.mediaUrl)} />
                )}
              </div>
            )}

            {activeSermon.category === 'audio' && activeSermon.mediaUrl && (
              <audio controls className="w-full" src={sanitizeExternalUrl(activeSermon.mediaUrl)} />
            )}

            <p className="text-sm sm:text-base text-[#1F1B16] leading-relaxed">
              <Tx text={activeSermon.description} />
            </p>

            {activeSermon.contentText && (
              <div className="pt-4 border-t border-[#E8E1D2] text-sm sm:text-base text-[#1F1B16]/90 leading-relaxed whitespace-pre-line">
                <Tx text={activeSermon.contentText} />
              </div>
            )}

            <div className="pt-3 flex items-center justify-between gap-4">
              {activeSermon.downloadUrl ? (
                <a
                  href={sanitizeExternalUrl(activeSermon.downloadUrl)}
                  download
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#9A6F18] text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[42px]"
                >
                  <Download className="w-4 h-4" />
                  {t('common.download')}
                </a>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => setActiveSermon(null)}
                className="px-5 py-2.5 bg-[#1F1B16] text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[42px]"
              >
                {t('common.close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
