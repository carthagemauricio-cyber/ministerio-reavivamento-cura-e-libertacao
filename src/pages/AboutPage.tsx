import React from 'react';
import { ArrowRight, BookOpen, Compass, Flame, Heart, ShieldCheck } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { MediaWithFallback } from '../components/MediaWithFallback';
import { GENERATED_IMAGES } from '../data/defaults';
import { useLanguage, Tx } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';

export function AboutPage() {
  const { settings } = useSiteData();
  const { t } = useLanguage();
  const { navigate } = useRouter();

  const sections = [
    { icon: Flame, title: t('about.whoWeAre'), content: settings.whoWeAre },
    { icon: Heart, title: t('about.mission'), content: settings.missionText },
    { icon: Compass, title: t('about.vision'), content: settings.visionText },
    { icon: ShieldCheck, title: t('about.values'), content: settings.valuesText },
    { icon: BookOpen, title: t('about.beliefs'), content: settings.beliefsText },
  ];

  return (
    <div>
      <PageHeader
        kicker={t('nav.about')}
        title={t('about.title')}
        subtitle={settings.primaryMission}
      />

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center mb-16">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs uppercase tracking-[0.22em] text-[#9A6F18] font-semibold">
              <Tx text={settings.slogan} />
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1F1B16] leading-tight">
              {t('about.commitment')}
            </h2>
            <p className="text-base text-[#2B465F] leading-relaxed whitespace-pre-line">
              <Tx text={settings.gospelCommitment} />
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate('/nossa-historia')}
                className="inline-flex items-center gap-2 px-5 py-3 bg-[#1F1B16] hover:bg-[#9A6F18] text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[44px]"
              >
                {t('nav.history')}
                <ArrowRight className="w-4 h-4 text-[#9A6F18]" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/pedido-de-oracao')}
                className="inline-flex items-center gap-2 px-5 py-3 bg-[#9A6F18] hover:bg-[#7F5A10] text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[44px]"
              >
                {t('nav.prayerBtn')}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E8E1D2]">
              <MediaWithFallback
                src={GENERATED_IMAGES.prayer}
                alt={t('brand.name')}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
          {sections.map((sec) => {
            const Icon = sec.icon;
            return (
              <article
                key={sec.title}
                className="bg-white border border-[#E8E1D2] rounded-xl p-7 sm:p-8"
              >
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-lg bg-[#FAF8F4] border border-[#E8E1D2] flex items-center justify-center text-[#9A6F18]">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-serif text-2xl font-semibold text-[#1F1B16]">
                    {sec.title}
                  </h3>
                </div>
                <p className="text-sm sm:text-base text-[#2B465F] leading-relaxed whitespace-pre-line">
                  <Tx text={sec.content} />
                </p>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
