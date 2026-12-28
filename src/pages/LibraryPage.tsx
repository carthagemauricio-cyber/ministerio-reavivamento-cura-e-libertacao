import React, { useMemo, useState } from 'react';
import { Download, Eye, FileText, Lock, Search, X } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { LIBRARY_CATEGORIES } from '../data/defaults';
import { useAuth } from '../context/AuthContext';
import { useLanguage, Tx } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';
import {
  fetchProtectedFileBlobUrl,
  formatFileSize,
} from '../services/firestoreService';
import type { LibraryDocument } from '../types/church';
import { useToast } from '../components/Toast';

export function LibraryPage() {
  const { libraryDocs, loading } = useSiteData();
  const { user } = useAuth();
  const { t, formatDisplayDate } = useLanguage();
  const { navigate } = useRouter();
  const { showToast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todas');
  const [previewDoc, setPreviewDoc] = useState<LibraryDocument | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const visibleDocs = useMemo(
    () =>
      libraryDocs.filter(
        (d) => d.visibility === 'public' || (Boolean(user) && d.visibility === 'members')
      ),
    [libraryDocs, user]
  );

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleDocs.filter((d) => {
      const catOk = selectedCategory === 'Todas' || d.category === selectedCategory;
      const textOk =
        !q ||
        d.title.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        d.fileType.toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [visibleDocs, searchQuery, selectedCategory]);

  const handleDownload = async (docItem: LibraryDocument) => {
    try {
      const url = await fetchProtectedFileBlobUrl(docItem.fileUrl, false);
      const link = document.createElement('a');
      link.href = url;
      link.download = docItem.fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
      showToast(`${t('common.download')}: "${docItem.title}".`);
    } catch {
      showToast(t('common.errorGeneric'), 'error');
    }
  };

  const handleOpenPreview = async (docItem: LibraryDocument) => {
    setPreviewDoc(docItem);
    setPreviewBlobUrl(null);
    setPreviewLoading(true);
    try {
      const url = await fetchProtectedFileBlobUrl(docItem.fileUrl, true);
      setPreviewBlobUrl(url);
    } catch {
      showToast(t('common.errorGeneric'), 'error');
      setPreviewDoc(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const closePreview = () => {
    if (previewBlobUrl) {
      URL.revokeObjectURL(previewBlobUrl);
    }
    setPreviewBlobUrl(null);
    setPreviewDoc(null);
  };

  const canPreviewInBrowser = (type: LibraryDocument['fileType']) =>
    ['PDF', 'JPG', 'PNG', 'MP3', 'MP4'].includes(type);

  return (
    <div>
      <PageHeader
        kicker={t('nav.library')}
        title={t('library.title')}
        subtitle={t('library.subtitle')}
      />

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        {!user && (
          <div className="mb-8 bg-white border border-church-beige rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3">
              <Lock className="w-5 h-5 text-church-gold shrink-0 mt-0.5 sm:mt-0" />
              <p className="text-sm text-church-muted">{t('library.membersHint')}</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/area-dos-membros')}
              className="px-4 py-2.5 bg-church-brown hover:bg-church-brown-soft text-white text-xs font-bold uppercase tracking-wider rounded-lg shrink-0 min-h-[42px]"
            >
              {t('nav.memberArea')}
            </button>
          </div>
        )}

        {/* Search and Category Filter */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-10 pb-6 border-b border-church-beige">
          <div className="relative w-full lg:max-w-sm">
            <Search className="w-4 h-4 text-church-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('common.search')}
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-church-beige rounded-lg text-sm text-church-ink placeholder:text-church-muted focus:outline-none focus:ring-2 focus:ring-church-gold"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {['Todas', ...LIBRARY_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap min-h-[40px] ${
                  selectedCategory === cat
                    ? 'bg-church-brown text-white'
                    : 'bg-white border border-church-beige text-church-muted hover:text-church-brown'
                }`}
              >
                {cat === 'Todas' ? t('common.all') : <Tx text={cat} />}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-52 bg-white border border-church-beige rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : filteredDocs.length === 0 ? (
          <div className="bg-white border border-church-beige rounded-xl p-12 text-center">
            <FileText className="w-10 h-10 text-church-gold mx-auto mb-3" />
            <h2 className="font-serif text-2xl font-semibold text-church-brown mb-2">
              {t('library.empty')}
            </h2>
            <p className="text-sm text-church-muted max-w-md mx-auto">
              {t('common.noResults')}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredDocs.map((docItem) => (
              <article
                key={docItem.id}
                className="bg-white border border-church-beige rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="text-xs text-church-muted font-mono tabular-nums flex flex-wrap items-center gap-1.5 mb-2.5">
                    <span className="font-sans font-semibold text-church-gold">
                      <Tx text={docItem.category} />
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{docItem.fileType}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatFileSize(docItem.fileSize)}</span>
                    {docItem.visibility === 'members' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-sans font-semibold text-church-brown">
                          {t('common.membersOnly')}
                        </span>
                      </>
                    )}
                  </div>
                  <h2 className="font-serif text-2xl font-semibold text-church-brown leading-snug mb-2">
                    <Tx text={docItem.title} />
                  </h2>
                  <p className="text-sm text-church-muted leading-relaxed mb-4">
                    <Tx text={docItem.description} />
                  </p>
                </div>

                <div className="pt-4 border-t border-church-beige space-y-3">
                  <p className="text-xs text-church-muted font-mono tabular-nums">
                    {formatDisplayDate(docItem.createdAt)}
                  </p>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleDownload(docItem)}
                      className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-church-brown hover:bg-church-brown-soft text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[44px]"
                    >
                      <Download className="w-4 h-4 text-[#7FE0B0]" />
                      {t('common.download')}
                    </button>
                    {canPreviewInBrowser(docItem.fileType) && (
                      <button
                        type="button"
                        onClick={() => void handleOpenPreview(docItem)}
                        aria-label={`${t('common.preview')} ${docItem.title}`}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 border border-church-gold text-church-brown hover:bg-church-gold/10 text-xs font-semibold rounded-lg transition-colors min-h-[44px]"
                      >
                        <Eye className="w-4 h-4" />
                        {t('common.view')}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Document Preview Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-church-beige rounded-xl max-w-4xl w-full h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-church-beige flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-church-gold font-semibold">
                  <Tx text={previewDoc.category} /> · {previewDoc.fileType}
                </p>
                <h3 className="font-serif text-xl font-semibold text-church-brown truncate">
                  <Tx text={previewDoc.title} />
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleDownload(previewDoc)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-church-gold text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[40px]"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t('common.download')}
                </button>
                <button
                  type="button"
                  onClick={closePreview}
                  aria-label={t('common.close')}
                  className="w-10 h-10 rounded-lg border border-church-beige flex items-center justify-center text-church-brown"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-church-cream flex items-center justify-center overflow-auto p-4">
              {previewLoading ? (
                <p className="text-sm text-church-muted">{t('common.loading')}</p>
              ) : previewBlobUrl ? (
                previewDoc.fileType === 'PDF' ? (
                  <iframe
                    src={previewBlobUrl}
                    title={previewDoc.title}
                    className="w-full h-full rounded-lg border border-church-beige bg-white"
                  />
                ) : previewDoc.fileType === 'JPG' || previewDoc.fileType === 'PNG' ? (
                  <img
                    src={previewBlobUrl}
                    alt={previewDoc.title}
                    className="max-h-full max-w-full object-contain rounded-lg"
                  />
                ) : previewDoc.fileType === 'MP3' ? (
                  <audio controls src={previewBlobUrl} className="w-full max-w-md" />
                ) : previewDoc.fileType === 'MP4' ? (
                  <video controls src={previewBlobUrl} className="max-h-full max-w-full rounded-lg" />
                ) : null
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
