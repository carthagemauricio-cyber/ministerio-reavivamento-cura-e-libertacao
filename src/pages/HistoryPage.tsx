import React from 'react';
import { ArrowRight, Calendar } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { MediaWithFallback } from '../components/MediaWithFallback';
import { GENERATED_IMAGES } from '../data/defaults';
import { useLanguage, Tx } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';

export function HistoryPage() {
  const { settings, historyMilestones } = useSiteData();
  const { t } = useLanguage();
  const { navigate } = useRouter();

  const sortedMilestones = [...historyMilestones].sort((a, b) => a.order - b.order);

  return (
    <div>
      <PageHeader
        kicker={t('nav.history')}
        title={t('history.title')}
        subtitle={settings.primaryMission}
      />

      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-7 sm:p-10 mb-14">
          <p className="text-xs uppercase tracking-[0.2em] text-[#1C4FD6] font-semibold mb-3">
            {t('history.title')}
          </p>
          <p className="text-base sm:text-lg text-[#172033] leading-relaxed whitespace-pre-line">
            <Tx text={settings.historyIntro} />
          </p>
        </div>

        <div className="space-y-10">
          {sortedMilestones.map((milestone, idx) => (
            <article
              key={milestone.id}
              className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12"
            >
              <div className="md:col-span-5 aspect-[4/3] md:aspect-auto bg-[#172033]">
                <MediaWithFallback
                  src={milestone.imageUrl || GENERATED_IMAGES.prayer}
                  alt={milestone.title}
                  fallbackTitle={milestone.title}
                />
              </div>
              <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#1C4FD6] uppercase tracking-wider mb-2 tabular-nums">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>
                    {String(idx + 1).padStart(2, '0')} · {milestone.yearOrDate}
                  </span>
                </div>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#172033] mb-3 leading-snug">
                  <Tx text={milestone.title} />
                </h2>
                <p className="text-sm sm:text-base text-[#2B465F] leading-relaxed whitespace-pre-line">
                  <Tx text={milestone.description} />
                </p>
              </div>
            </article>
          ))}
        </div>

        <div className="mt-16 bg-[#172033] text-white rounded-xl p-8 sm:p-10">
          <p className="text-xs uppercase tracking-[0.22em] text-[#1C4FD6] font-semibold mb-3">
            {t('history.future')}
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-white mb-4">
            {t('history.future')}
          </h2>
          <p className="text-base text-[#E2E8F0] leading-relaxed whitespace-pre-line mb-6">
            <Tx text={settings.historyFutureVision} />
          </p>
          <button
            type="button"
            onClick={() => navigate('/contactos')}
            className="inline-flex items-center gap-2 px-5 py-3 bg-[#1C4FD6] hover:bg-[#163FB0] text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[44px]"
          >
            {t('home.talkToUs')}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    </div>
  );
}
