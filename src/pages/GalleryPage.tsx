import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Maximize2,
  Play,
  Search,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { PageHeader } from '../components/PageHeader';
import { ProtectedImage, ProtectedVideo } from '../components/ProtectedMedia';
import { Tx, useLanguage } from '../context/LanguageContext';
import { useSiteData } from '../context/SiteDataContext';
import { GALLERY_CATEGORIES } from '../data/defaults';
import { sanitizeExternalUrl } from '../services/firestoreService';
import type { GalleryItem } from '../types/church';

const PAGE_SIZE = 9;

export function GalleryPage() {
  const { galleryItems, loading } = useSiteData();
  const { lang, translateGalleryCategory, formatDisplayDate } = useLanguage();

  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedMediaType, setSelectedMediaType] = useState<'all' | 'image' | 'video'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const publishedItems = useMemo(
    () => galleryItems.filter((item) => item.status === 'published'),
    [galleryItems]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publishedItems.filter((item) => {
      const catOk = selectedCategory === 'ALL' || item.category === selectedCategory;
      const typeOk = selectedMediaType === 'all' || item.mediaType === selectedMediaType;
      if (!catOk || !typeOk) return false;
      if (!q) return true;
      const translatedCat = translateGalleryCategory(item.category).toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        translatedCat.includes(q) ||
        (item.date || '').toLowerCase().includes(q)
      );
    });
  }, [publishedItems, selectedCategory, selectedMediaType, searchQuery, translateGalleryCategory]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [selectedCategory, selectedMediaType, searchQuery]);

  const visibleItems = useMemo(
    () => filtered.slice(0, visibleCount),
    [filtered, visibleCount]
  );

  const lightboxItem: GalleryItem | null =
    lightboxIndex !== null && lightboxIndex >= 0 && lightboxIndex < filtered.length
      ? filtered[lightboxIndex]
      : null;

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % Math.max(1, filtered.length)
        );
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + filtered.length) % Math.max(1, filtered.length)
        );
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxIndex, filtered.length]);

  const copy =
    lang === 'en'
      ? {
          kicker: 'Church Memories',
          title: 'Photo and Video Gallery',
          subtitle:
            'Authentic moments from our services, conferences, prayer gatherings, baptisms, evangelism and church activities.',
          searchPlaceholder: 'Search by title, description, category or date...',
          clearSearch: 'Clear search',
          allCategories: 'All',
          typeAll: 'All',
          typeImages: 'Photos',
          typeVideos: 'Videos',
          emptyGallery:
            'Our gallery is being prepared. We will soon share special moments from our ministry.',
          emptyFiltered: 'No photos or videos matched your selected filters.',
          clearFilters: 'Clear filters',
          loadMore: 'Load more moments',
          showingOf: (shown: number, total: number) => `Showing ${shown} of ${total} items`,
          closeLightbox: 'Close full screen',
          prevItem: 'Previous item',
          nextItem: 'Next item',
          loadingText: 'Loading gallery...',
        }
      : {
          kicker: 'Memórias da Igreja',
          title: 'Galeria de Fotografias e Vídeos',
          subtitle:
            'Registos autênticos dos nossos cultos, conferências, momentos de oração, baptismos, evangelismo e actividades da igreja.',
          searchPlaceholder: 'Pesquisar por título, descrição, categoria ou data...',
          clearSearch: 'Limpar pesquisa',
          allCategories: 'Todas',
          typeAll: 'Todos',
          typeImages: 'Fotografias',
          typeVideos: 'Vídeos',
          emptyGallery:
            'A nossa galeria está a ser preparada. Em breve partilharemos momentos especiais do nosso ministério.',
          emptyFiltered: 'Nenhum registo encontrado para os filtros seleccionados.',
          clearFilters: 'Limpar filtros',
          loadMore: 'Carregar mais momentos',
          showingOf: (shown: number, total: number) => `A mostrar ${shown} de ${total} registos`,
          closeLightbox: 'Fechar ecrã inteiro',
          prevItem: 'Registo anterior',
          nextItem: 'Registo seguinte',
          loadingText: 'A carregar galeria...',
        };

  return (
    <div>
      <PageHeader kicker={copy.kicker} title={copy.title} subtitle={copy.subtitle} />

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        {/* Search & Media Type Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#9A6F18] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className="w-full pl-10 pr-9 py-2.5 bg-white border border-[#E8E1D2] rounded-lg text-sm text-[#1F1B16] placeholder:text-[#8A7055] focus:outline-none focus:border-[#9A6F18] min-h-[42px]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={copy.clearSearch}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5E5649] hover:text-[#1F1B16]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 p-1 bg-white border border-[#E8E1D2] rounded-lg self-start">
            {(
              [
                { id: 'all', label: copy.typeAll },
                { id: 'image', label: copy.typeImages },
                { id: 'video', label: copy.typeVideos },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedMediaType(tab.id)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors min-h-[34px] ${
                  selectedMediaType === tab.id
                    ? 'bg-[#9A6F18] text-white'
                    : 'text-[#5E5649] hover:text-[#1F1B16]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Filters */}
        <div className="flex flex-wrap gap-2 mb-10 pb-6 border-b border-[#E8E1D2]">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap min-h-[38px] ${
              selectedCategory === 'ALL'
                ? 'bg-[#1F1B16] text-white'
                : 'bg-white border border-[#E8E1D2] text-[#5E5649] hover:text-[#1F1B16] hover:border-[#9A6F18]'
            }`}
          >
            {copy.allCategories}
          </button>
          {GALLERY_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap min-h-[38px] ${
                selectedCategory === cat
                  ? 'bg-[#1F1B16] text-white'
                  : 'bg-white border border-[#E8E1D2] text-[#5E5649] hover:text-[#1F1B16] hover:border-[#9A6F18]'
              }`}
            >
              {translateGalleryCategory(cat)}
            </button>
          ))}
        </div>

        {/* Loading, Empty State, or Gallery Grid */}
        {loading && publishedItems.length === 0 ? (
          <div className="bg-white border border-[#E8E1D2] rounded-xl p-14 text-center">
            <p className="text-sm text-[#5E5649]">{copy.loadingText}</p>
          </div>
        ) : publishedItems.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="bg-white border border-[#E8E1D2] rounded-2xl px-6 py-16 sm:py-20 text-center max-w-3xl mx-auto shadow-xs"
          >
            <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-[#FAF8F4] border border-[#E8E1D2] flex items-center justify-center text-[#9A6F18]">
              <Camera className="w-6 h-6" />
            </div>
            <div className="w-16 h-0.5 bg-[#9A6F18] mx-auto mb-5" />
            <p className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F1B16] leading-snug max-w-xl mx-auto">
              {copy.emptyGallery}
            </p>
          </motion.div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-[#E8E1D2] rounded-xl p-12 text-center space-y-4">
            <p className="text-base text-[#2B465F]">{copy.emptyFiltered}</p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('ALL');
                setSelectedMediaType('all');
                setSearchQuery('');
              }}
              className="px-4 py-2 bg-[#1F1B16] text-white text-xs font-semibold uppercase tracking-wider rounded-lg"
            >
              {copy.clearFilters}
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleItems.map((item, idx) => {
                const isYoutube =
                  item.mediaType === 'video' &&
                  (item.mediaUrl.includes('youtube.com') || item.mediaUrl.includes('youtu.be'));

                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, delay: Math.min(idx * 0.03, 0.24) }}
                    onClick={() => setLightboxIndex(idx)}
                    className="group text-left bg-white border border-[#E8E1D2] hover:border-[#9A6F18] rounded-xl overflow-hidden transition-colors shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A6F18]"
                  >
                    <div className="aspect-[4/3] bg-church-brown/95 relative overflow-hidden flex items-center justify-center">
                      {item.mediaType === 'video' && !item.thumbnailUrl && !isYoutube ? (
                        <ProtectedVideo
                          src={item.mediaUrl}
                          visibility={item.visibility}
                          appendTimeFragment="#t=0.5"
                          preload="metadata"
                          muted
                          playsInline
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <ProtectedImage
                          src={item.thumbnailUrl || item.mediaUrl}
                          alt={item.title}
                          visibility={item.visibility}
                          loading="lazy"
                          className="w-full h-full object-contain"
                        />
                      )}

                      <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent opacity-70 group-hover:opacity-90 transition-opacity" />

                      <div className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center backdrop-blur-xs">
                        {item.mediaType === 'video' ? (
                          <Play className="w-4 h-4 fill-current" />
                        ) : (
                          <Maximize2 className="w-4 h-4" />
                        )}
                      </div>
                    </div>

                    <div className="p-5">
                      <p className="text-xs text-[#9A6F18] font-medium mb-1">
                        {translateGalleryCategory(item.category)}
                        {item.date ? ` · ${formatDisplayDate(item.date)}` : ''}
                      </p>
                      <h2 className="font-serif text-xl font-semibold text-church-brown leading-snug">
                        <Tx text={item.title} />
                      </h2>
                      {item.description && (
                        <p className="text-xs text-church-muted mt-1.5 line-clamp-2 leading-relaxed">
                          <Tx text={item.description} />
                        </p>
                      )}
                    </div>
                  </motion.button>
                );
              })}
            </div>

            {/* Pagination / Load More */}
            <div className="mt-10 flex flex-col items-center gap-3">
              <p className="text-xs text-[#5E5649] font-mono tabular-nums">
                {copy.showingOf(visibleItems.length, filtered.length)}
              </p>
              {visibleCount < filtered.length && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="px-6 py-3 bg-[#1F1B16] hover:bg-[#9A6F18] text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[44px]"
                >
                  {copy.loadMore} ({filtered.length - visibleCount})
                </button>
              )}
            </div>
          </>
        )}
      </section>

      {/* Lightbox Modal */}
      {lightboxItem && lightboxIndex !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="max-w-5xl w-full flex flex-col max-h-[94vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 text-white pb-3">
              <div>
                <p className="text-xs text-[#9A6F18] uppercase tracking-wider font-medium">
                  {translateGalleryCategory(lightboxItem.category)}
                  {lightboxItem.date ? ` · ${formatDisplayDate(lightboxItem.date)}` : ''}
                </p>
                <h3 className="font-serif text-xl sm:text-2xl font-semibold mt-0.5">
                  <Tx text={lightboxItem.title} />
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {lightboxItem.mediaType === 'image' && sanitizeExternalUrl(lightboxItem.mediaUrl) && (
                  <a
                    href={sanitizeExternalUrl(lightboxItem.mediaUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-medium transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">
                      {lang === 'en' ? 'View original' : 'Ver original'}
                    </span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxIndex(null)}
                  aria-label={copy.closeLightbox}
                  className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="relative flex-1 min-h-0 flex items-center justify-center bg-black/50 rounded-xl overflow-hidden">
              {lightboxItem.mediaType === 'video' ? (
                lightboxItem.mediaUrl.includes('youtube.com') ||
                lightboxItem.mediaUrl.includes('youtu.be') ? (
                  <iframe
                    src={lightboxItem.mediaUrl.replace('watch?v=', 'embed/')}
                    title={lightboxItem.title}
                    className="w-full aspect-video"
                    allowFullScreen
                  />
                ) : (
                  <ProtectedVideo
                    key={lightboxItem.id}
                    src={lightboxItem.mediaUrl}
                    visibility={lightboxItem.visibility}
                    controls
                    autoPlay
                    playsInline
                    className="max-h-[75vh] max-w-full"
                  />
                )
              ) : (
                <ProtectedImage
                  key={lightboxItem.id}
                  src={lightboxItem.mediaUrl}
                  alt={lightboxItem.title}
                  visibility={lightboxItem.visibility}
                  className="max-h-[75vh] max-w-full object-contain"
                />
              )}

              {filtered.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label={copy.prevItem}
                    onClick={() =>
                      setLightboxIndex(
                        (lightboxIndex - 1 + filtered.length) % filtered.length
                      )
                    }
                    className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label={copy.nextItem}
                    onClick={() =>
                      setLightboxIndex((lightboxIndex + 1) % filtered.length)
                    }
                    className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition-colors"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            {lightboxItem.description && (
              <p className="text-sm text-white/90 pt-3 leading-relaxed">
                <Tx text={lightboxItem.description} />
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
