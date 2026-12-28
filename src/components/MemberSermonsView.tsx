import React, { useMemo, useState } from 'react';
import { BookOpen, Download, Headphones, Search, Video, X } from 'lucide-react';
import { MediaWithFallback } from './MediaWithFallback';
import { GENERATED_IMAGES, SERMON_CATEGORY_LABELS } from '../data/defaults';
import { useLanguage, Tx } from '../context/LanguageContext';
import { useSiteData } from '../context/SiteDataContext';
import { sanitizeExternalUrl } from '../services/firestoreService';
import type { Sermon } from '../types/church';

export function MemberSermonsView() {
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
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="relative w-full sm:max-w-xs">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('common.search')}
            className="w-full pl-9 pr-3 py-2 bg-white border border-[#E2E8F0] rounded-lg text-xs sm:text-sm text-[#172033] placeholder:text-[#5E778B] focus:outline-none focus:ring-2 focus:ring-[#1C4FD6] min-h-[40px]"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap min-h-[36px] ${
                selectedCategory === cat.id
                  ? 'bg-[#172033] text-white'
                  : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#172033]'
              }`}
            >
              {cat.id === 'todos' ? cat.label : <Tx text={cat.label} />}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 text-center text-xs sm:text-sm text-[#64748B]">
          {t('common.noResults')}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filtered.map((sermon) => (
            <article
              key={sermon.id}
              className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden flex flex-col"
            >
              <div className="aspect-[16/9] bg-[#1C4FD6]">
                <MediaWithFallback
                  src={sermon.thumbnailUrl || GENERATED_IMAGES.prayer}
                  alt={sermon.title}
                  fallbackTitle={sermon.title}
                />
              </div>
              <div className="p-4 flex-1 flex flex-col gap-1.5">
                <p className="text-[11px] text-[#64748B] tabular-nums">
                  <span className="text-[#1C4FD6] font-semibold">
                    <Tx text={SERMON_CATEGORY_LABELS[sermon.category] || sermon.category} />
                  </span>
                  {' · '}
                  {sermon.date}
                </p>
                <h3 className="font-serif text-lg font-semibold text-[#172033] leading-snug line-clamp-2">
                  <Tx text={sermon.title} />
                </h3>
                <p className="text-[11px] font-medium text-[#1C4FD6] line-clamp-1">
                  {sermon.preacher} · <Tx text={sermon.bibleReference} />
                </p>
                <p className="text-xs text-[#64748B] leading-relaxed flex-1 line-clamp-2">
                  <Tx text={sermon.description} />
                </p>

                {sermon.category === 'audio' && sermon.mediaUrl && (
                  <audio
                    controls
                    className="w-full h-9 my-1"
                    src={sanitizeExternalUrl(sermon.mediaUrl)}
                  />
                )}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveSermon(sermon)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-[#172033] hover:bg-[#1C4FD6] text-white text-[11px] font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[38px]"
                  >
                    {sermon.category === 'video' ? (
                      <Video className="w-3.5 h-3.5 text-[#1C4FD6]" />
                    ) : sermon.category === 'audio' ? (
                      <Headphones className="w-3.5 h-3.5 text-[#1C4FD6]" />
                    ) : (
                      <BookOpen className="w-3.5 h-3.5 text-[#1C4FD6]" />
                    )}
                    {sermon.category === 'video' || sermon.category === 'audio'
                      ? t('sermons.watchListen')
                      : t('sermons.readMessage')}
                  </button>
                  {sermon.downloadUrl && (
                    <a
                      href={sanitizeExternalUrl(sermon.downloadUrl)}
                      download
                      aria-label={`${t('common.download')} ${sermon.title}`}
                      className="inline-flex items-center justify-center px-3 border border-[#1C4FD6] text-[#172033] hover:bg-[#1C4FD6] hover:text-white rounded-lg transition-colors min-h-[38px]"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {activeSermon && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E2E8F0] rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-[#1C4FD6] font-semibold">
                  <Tx text={SERMON_CATEGORY_LABELS[activeSermon.category]} /> · {activeSermon.date}
                </p>
                <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[#172033] mt-0.5">
                  <Tx text={activeSermon.title} />
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {activeSermon.preacher} · <Tx text={activeSermon.bibleReference} />
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSermon(null)}
                aria-label={t('common.close')}
                className="w-10 h-10 rounded-lg border border-[#E2E8F0] flex items-center justify-center text-[#172033] shrink-0"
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

            <p className="text-sm text-[#172033] leading-relaxed">
              <Tx text={activeSermon.description} />
            </p>

            {activeSermon.contentText && (
              <div className="pt-3 border-t border-[#E2E8F0] text-sm text-[#2B465F] leading-relaxed whitespace-pre-line">
                <Tx text={activeSermon.contentText} />
              </div>
            )}

            <div className="pt-2 flex items-center justify-between gap-3">
              {activeSermon.downloadUrl ? (
                <a
                  href={sanitizeExternalUrl(activeSermon.downloadUrl)}
                  download
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1C4FD6] text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[40px]"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t('common.download')}
                </a>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => setActiveSermon(null)}
                className="px-4 py-2 bg-[#172033] text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[40px]"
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
