import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Compass,
  Flame,
  Heart,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import { MediaWithFallback } from './MediaWithFallback';
import { GENERATED_IMAGES, MINISTRY_CATEGORY_LABELS } from '../data/defaults';
import { useLanguage, Tx } from '../context/LanguageContext';
import { useSiteData } from '../context/SiteDataContext';

type InfoSection = 'about' | 'history' | 'ministries';

export function MemberChurchInfoView() {
  const { settings, historyMilestones, ministries } = useSiteData();
  const { t } = useLanguage();
  const [section, setSection] = useState<InfoSection>('about');
  const [selectedCategory, setSelectedCategory] = useState<string>('todos');

  const aboutCards = [
    { icon: Flame, title: t('about.whoWeAre'), content: settings.whoWeAre },
    { icon: Heart, title: t('about.mission'), content: settings.missionText },
    { icon: Compass, title: t('about.vision'), content: settings.visionText },
    { icon: ShieldCheck, title: t('about.values'), content: settings.valuesText },
    { icon: BookOpen, title: t('about.beliefs'), content: settings.beliefsText },
  ];

  const sortedMilestones = useMemo(
    () => [...historyMilestones].sort((a, b) => a.order - b.order),
    [historyMilestones]
  );

  const ministryCategories = useMemo(
    () => [
      { id: 'todos', label: t('common.all') },
      ...Object.entries(MINISTRY_CATEGORY_LABELS).map(([id, label]) => ({ id, label })),
    ],
    [t]
  );

  const filteredMinistries = useMemo(() => {
    const sorted = [...ministries].sort((a, b) => a.order - b.order);
    if (selectedCategory === 'todos') return sorted;
    return sorted.filter((m) => m.category === selectedCategory);
  }, [ministries, selectedCategory]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 bg-white border border-[#E8E1D2] rounded-xl p-1.5">
        <button
          type="button"
          onClick={() => setSection('about')}
          className={`flex-1 min-w-[100px] px-3 py-2 rounded-lg text-xs font-bold uppercase tracking-wider min-h-[40px] transition-colors ${
            section === 'about'
              ? 'bg-[#1F1B16] text-white'
              : 'text-[#5E5649] hover:text-[#1F1B16] hover:bg-[#FAF8F4]'
          }`}
        >
          {t('nav.about')}
        </button>
        <button
          type="button"
          onClick={() => setSection('history')}
          className={`flex-1 min-w-[100px] px-3 py-2 rounded-lg text-xs font-bold uppercase tracking-wider min-h-[40px] transition-colors ${
            section === 'history'
              ? 'bg-[#1F1B16] text-white'
              : 'text-[#5E5649] hover:text-[#1F1B16] hover:bg-[#FAF8F4]'
          }`}
        >
          {t('nav.history')}
        </button>
        <button
          type="button"
          onClick={() => setSection('ministries')}
          className={`flex-1 min-w-[100px] px-3 py-2 rounded-lg text-xs font-bold uppercase tracking-wider min-h-[40px] transition-colors ${
            section === 'ministries'
              ? 'bg-[#1F1B16] text-white'
              : 'text-[#5E5649] hover:text-[#1F1B16] hover:bg-[#FAF8F4]'
          }`}
        >
          {t('nav.ministries')}
        </button>
      </div>

      {section === 'about' && (
        <div className="space-y-3">
          <div className="bg-white border border-[#E8E1D2] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-7 p-3.5 sm:p-4 space-y-2">
              <p className="text-[10.5px] uppercase tracking-[0.16em] text-[#9A6F18] font-semibold">
                <Tx text={settings.slogan} />
              </p>
              <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#1F1B16] leading-tight">
                {t('about.commitment')}
              </h2>
              <p className="text-xs sm:text-[13px] text-[#2B465F] leading-relaxed whitespace-pre-line">
                <Tx text={settings.gospelCommitment} />
              </p>
            </div>
            <div className="lg:col-span-5 aspect-[16/10] lg:aspect-auto bg-[#1F1B16]">
              <MediaWithFallback
                src={GENERATED_IMAGES.prayer}
                alt={t('brand.name')}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {aboutCards.map((sec) => {
              const Icon = sec.icon;
              return (
                <article
                  key={sec.title}
                  className="bg-white border border-[#E8E1D2] rounded-xl p-3.5 space-y-1.5"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#FAF8F4] border border-[#E8E1D2] flex items-center justify-center text-[#9A6F18] shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <h3 className="font-serif text-lg font-semibold text-[#1F1B16]">
                      {sec.title}
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm text-[#2B465F] leading-relaxed whitespace-pre-line">
                    <Tx text={sec.content} />
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {section === 'history' && (
        <div className="space-y-3">
          <div className="bg-white border border-[#E8E1D2] rounded-xl p-3.5 sm:p-4 space-y-1.5">
            <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#1F1B16]">
              {t('history.title')}
            </h2>
            <p className="text-xs sm:text-[13px] text-[#2B465F] leading-relaxed whitespace-pre-line">
              <Tx text={settings.historyIntro} />
            </p>
          </div>

          <div className="space-y-2.5">
            {sortedMilestones.map((milestone, idx) => (
              <article
                key={milestone.id}
                className="bg-white border border-[#E8E1D2] rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12"
              >
                <div className="md:col-span-4 aspect-[16/10] md:aspect-auto bg-[#1F1B16]">
                  <MediaWithFallback
                    src={milestone.imageUrl || GENERATED_IMAGES.prayer}
                    alt={milestone.title}
                    fallbackTitle={milestone.title}
                  />
                </div>
                <div className="md:col-span-8 p-3.5 sm:p-4 flex flex-col justify-center gap-1">
                  <p className="flex items-center gap-1.5 text-[10.5px] font-semibold text-[#9A6F18] uppercase tracking-wider tabular-nums">
                    <Calendar className="w-3.5 h-3.5" />
                    {String(idx + 1).padStart(2, '0')} · {milestone.yearOrDate}
                  </p>
                  <h3 className="font-serif text-base sm:text-lg font-semibold text-[#1F1B16]">
                    <Tx text={milestone.title} />
                  </h3>
                  <p className="text-xs sm:text-[13px] text-[#2B465F] leading-relaxed whitespace-pre-line">
                    <Tx text={milestone.description} />
                  </p>
                </div>
              </article>
            ))}
          </div>

          <div className="bg-[#1F1B16] text-white rounded-xl p-3.5 sm:p-4 space-y-1.5">
            <p className="text-[10.5px] uppercase tracking-[0.16em] text-[#9A6F18] font-semibold">
              {t('history.future')}
            </p>
            <p className="text-xs sm:text-[13px] text-[#E8E1D2] leading-relaxed whitespace-pre-line">
              <Tx text={settings.historyFutureVision} />
            </p>
          </div>
        </div>
      )}

      {section === 'ministries' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {ministryCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg min-h-[36px] transition-colors ${
                  selectedCategory === cat.id
                    ? 'bg-[#1F1B16] text-white'
                    : 'bg-white border border-[#E8E1D2] text-[#5E5649] hover:text-[#1F1B16]'
                }`}
              >
                {cat.id === 'todos' ? cat.label : <Tx text={cat.label} />}
              </button>
            ))}
          </div>

          {filteredMinistries.length === 0 ? (
            <div className="bg-white border border-[#E8E1D2] rounded-xl p-6 text-center text-xs sm:text-sm text-[#5E5649]">
              {t('common.noResults')}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredMinistries.map((item) => (
                <article
                  key={item.id}
                  className="bg-white border border-[#E8E1D2] rounded-xl overflow-hidden flex flex-col"
                >
                  <div className="aspect-[16/10] bg-[#1F1B16]">
                    <MediaWithFallback
                      src={item.imageUrl || GENERATED_IMAGES.fellowship}
                      alt={item.name}
                      fallbackTitle={item.name}
                    />
                  </div>
                  <div className="p-4 flex-1 flex flex-col gap-1.5">
                    <p className="text-[11px] font-semibold text-[#9A6F18]">
                      <Tx text={MINISTRY_CATEGORY_LABELS[item.category] || item.category} />
                    </p>
                    <h3 className="font-serif text-lg font-semibold text-[#1F1B16] leading-snug">
                      <Tx text={item.name} />
                    </h3>
                    <p className="text-xs text-[#2B465F] leading-relaxed flex-1">
                      <Tx text={item.description} />
                    </p>
                    {(item.leaderName || item.contactInfo) && (
                      <div className="pt-2.5 border-t border-[#E8E1D2] space-y-1 text-[11px] text-[#5E5649]">
                        {item.leaderName && (
                          <p className="flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-[#9A6F18] shrink-0" />
                            <span>
                              <strong>{t('ministries.leader')}:</strong> {item.leaderName}
                            </span>
                          </p>
                        )}
                        {item.contactInfo && (
                          <p className="flex items-center gap-1.5">
                            <Phone className="w-3.5 h-3.5 text-[#9A6F18] shrink-0" />
                            <span>{item.contactInfo}</span>
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
