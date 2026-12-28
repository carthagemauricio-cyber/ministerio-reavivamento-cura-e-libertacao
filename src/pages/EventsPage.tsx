import React, { useMemo, useState } from 'react';
import { Calendar, Clock, Info, MapPin, X } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { MediaWithFallback } from '../components/MediaWithFallback';
import {
  EVENT_STATUS_LABELS,
  EVENT_TYPE_LABELS,
  GENERATED_IMAGES,
} from '../data/defaults';
import { useLanguage, Tx } from '../context/LanguageContext';
import { useSiteData } from '../context/SiteDataContext';
import type { ChurchEvent } from '../types/church';

export function EventsPage() {
  const { events } = useSiteData();
  const { t } = useLanguage();
  const [selectedType, setSelectedType] = useState<string>('todos');
  const [activeEvent, setActiveEvent] = useState<ChurchEvent | null>(null);

  const eventTypes = useMemo(
    () => [
      { id: 'todos', label: t('common.all') },
      ...Object.entries(EVENT_TYPE_LABELS).map(([id, label]) => ({ id, label })),
    ],
    [t]
  );

  const filteredEvents = useMemo(() => {
    if (selectedType === 'todos') return events;
    return events.filter((e) => e.eventType === selectedType);
  }, [events, selectedType]);

  return (
    <div>
      <PageHeader
        kicker={t('nav.events')}
        title={t('events.title')}
        subtitle={t('home.upcomingEvents')}
      />

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="flex flex-wrap gap-2 mb-10 pb-4 border-b border-[#E2E8F0]">
          {eventTypes.map((type) => (
            <button
              key={type.id}
              type="button"
              onClick={() => setSelectedType(type.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap min-h-[40px] ${
                selectedType === type.id
                  ? 'bg-[#172033] text-white'
                  : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#172033]'
              }`}
            >
              {type.id === 'todos' ? type.label : <Tx text={type.label} />}
            </button>
          ))}
        </div>

        {filteredEvents.length === 0 ? (
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-10 text-center">
            <p className="text-base text-[#2B465F]">{t('events.empty')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {filteredEvents.map((ev) => (
              <article
                key={ev.id}
                className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/10] bg-[#172033]">
                  <MediaWithFallback
                    src={ev.bannerUrl || GENERATED_IMAGES.worship}
                    alt={ev.title}
                    fallbackTitle={ev.title}
                  />
                </div>
                <div className="p-6 flex-1 flex flex-col">
                  <div className="text-xs text-[#64748B] font-medium mb-2">
                    <span className="text-[#1C4FD6] font-semibold">
                      <Tx text={EVENT_TYPE_LABELS[ev.eventType] || ev.eventType} />
                    </span>{' '}
                    · <Tx text={EVENT_STATUS_LABELS[ev.status] || ev.status} />
                  </div>
                  <h2 className="font-serif text-2xl font-semibold text-[#172033] mb-3 leading-snug">
                    <Tx text={ev.title} />
                  </h2>
                  <div className="space-y-1.5 text-sm text-[#2B465F] mb-4 tabular-nums">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-[#1C4FD6] shrink-0" />
                      <span>{ev.date}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#1C4FD6] shrink-0" />
                      <span>{ev.startTime}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-[#1C4FD6] shrink-0 mt-0.5" />
                      <span>
                        <Tx text={ev.location} />
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-[#64748B] leading-relaxed flex-1 mb-5">
                    <Tx text={ev.description} />
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveEvent(ev)}
                    className="w-full py-2.5 px-4 bg-[#172033] hover:bg-[#1C4FD6] text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[44px]"
                  >
                    {t('events.registration')}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {activeEvent && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E2E8F0] rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="aspect-[16/9] bg-[#172033] relative">
              <MediaWithFallback
                src={activeEvent.bannerUrl || GENERATED_IMAGES.worship}
                alt={activeEvent.title}
              />
              <button
                type="button"
                onClick={() => setActiveEvent(null)}
                aria-label={t('common.close')}
                className="absolute top-3 right-3 w-10 h-10 rounded-full bg-white/95 text-[#172033] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-xs text-[#1C4FD6] font-semibold">
                <Tx text={EVENT_TYPE_LABELS[activeEvent.eventType]} /> ·{' '}
                <Tx text={EVENT_STATUS_LABELS[activeEvent.status]} />
              </p>
              <h3 className="font-serif text-2xl font-semibold text-[#172033]">
                <Tx text={activeEvent.title} />
              </h3>
              <div className="space-y-2 text-sm text-[#2B465F] tabular-nums">
                <p className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#1C4FD6]" />
                  {activeEvent.date} · {activeEvent.startTime}
                </p>
                <p className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-[#1C4FD6] shrink-0 mt-0.5" />
                  <Tx text={activeEvent.location} />
                </p>
                {activeEvent.registrationInfo && (
                  <p className="flex items-start gap-2">
                    <Info className="w-4 h-4 text-[#1C4FD6] shrink-0 mt-0.5" />
                    <Tx text={activeEvent.registrationInfo} />
                  </p>
                )}
              </div>
              <p className="text-sm text-[#172033]/85 leading-relaxed whitespace-pre-line">
                <Tx text={activeEvent.description} />
              </p>
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setActiveEvent(null)}
                  className="px-5 py-2.5 bg-[#172033] text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[42px]"
                >
                  {t('common.close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
