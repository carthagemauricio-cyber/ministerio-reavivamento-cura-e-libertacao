import React, { useMemo, useState } from 'react';
import { Phone, User } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { MediaWithFallback } from '../components/MediaWithFallback';
import { GENERATED_IMAGES, MINISTRY_CATEGORY_LABELS } from '../data/defaults';
import { useLanguage, Tx } from '../context/LanguageContext';
import { useSiteData } from '../context/SiteDataContext';

export function MinistriesPage() {
  const { ministries } = useSiteData();
  const { t } = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState<string>('todos');

  const categories = useMemo(
    () => [
      { id: 'todos', label: t('common.all') },
      ...Object.entries(MINISTRY_CATEGORY_LABELS).map(([id, label]) => ({ id, label })),
    ],
    [t]
  );

  const filtered = useMemo(() => {
    const sorted = [...ministries].sort((a, b) => a.order - b.order);
    if (selectedCategory === 'todos') return sorted;
    return sorted.filter((m) => m.category === selectedCategory);
  }, [ministries, selectedCategory]);

  return (
    <div>
      <PageHeader
        kicker={t('nav.ministries')}
        title={t('ministries.title')}
        subtitle={settingsFallback(t)}
      />

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="flex flex-wrap gap-2 mb-10 pb-4 border-b border-[#E8E1D2]">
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

        {filtered.length === 0 ? (
          <div className="bg-white border border-[#E8E1D2] rounded-xl p-10 text-center">
            <p className="text-base text-[#2B465F]">{t('common.noResults')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {filtered.map((item) => (
              <article
                key={item.id}
                className="bg-white border border-[#E8E1D2] rounded-xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] bg-[#1F1B16]">
                  <MediaWithFallback
                    src={item.imageUrl || GENERATED_IMAGES.fellowship}
                    alt={item.name}
                    fallbackTitle={item.name}
                  />
                </div>
                <div className="p-6 flex-1 flex flex-col">
                  <p className="text-xs text-[#9A6F18] font-semibold mb-1.5">
                    <Tx text={MINISTRY_CATEGORY_LABELS[item.category] || item.category} />
                  </p>
                  <h2 className="font-serif text-2xl font-semibold text-[#1F1B16] mb-3 leading-snug">
                    <Tx text={item.name} />
                  </h2>
                  <p className="text-sm text-[#2B465F] leading-relaxed flex-1 mb-5">
                    <Tx text={item.description} />
                  </p>

                  {(item.leaderName || item.contactInfo) && (
                    <div className="pt-4 border-t border-[#E8E1D2] space-y-1.5 text-xs text-[#5E5649]">
                      {item.leaderName && (
                        <div className="flex items-center gap-2">
                          <User className="w-3.5 h-3.5 text-[#9A6F18] shrink-0" />
                          <span>
                            <strong>{t('ministries.leader')}:</strong> {item.leaderName}
                          </span>
                        </div>
                      )}
                      {item.contactInfo && (
                        <div className="flex items-center gap-2">
                          <Phone className="w-3.5 h-3.5 text-[#9A6F18] shrink-0" />
                          <span>{item.contactInfo}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function settingsFallback(t: (key: string) => string): string {
  return t('about.leadership');
}
