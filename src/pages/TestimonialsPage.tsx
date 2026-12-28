import React, { useMemo, useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { TESTIMONIAL_CATEGORIES } from '../data/defaults';
import { useLanguage, Tx } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';
import { submitPublicTestimonial } from '../services/firestoreService';
import type { TestimonialCategory } from '../types/church';
import { VALIDATION_LIMITS } from '../types/church';
import { useToast } from '../components/Toast';

export function TestimonialsPage() {
  const { testimonials } = useSiteData();
  const { showToast } = useToast();
  const { lang, t, translateTestimonialCategory } = useLanguage();
  const { navigate } = useRouter();

  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [authorName, setAuthorName] = useState('');
  const [authorLocation, setAuthorLocation] = useState('');
  const [category, setCategory] = useState<TestimonialCategory>('Transformação Espiritual');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const approved = useMemo(
    () =>
      testimonials.filter(
        (item) =>
          item.status === 'approved' &&
          (selectedCategory === 'Todos' || item.category === selectedCategory)
      ),
    [testimonials, selectedCategory]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authorName.trim() || !title.trim() || content.trim().length < VALIDATION_LIMITS.TESTIMONIAL.contentMin) {
      showToast(t('common.errorGeneric'), 'error');
      return;
    }

    setSubmitting(true);
    try {
      await submitPublicTestimonial({
        authorName,
        authorLocation,
        category,
        title,
        content,
      });
      setSubmitted(true);
      setAuthorName('');
      setAuthorLocation('');
      setTitle('');
      setContent('');
      showToast(t('testimonials.submitted'));
    } catch {
      showToast(t('common.errorGeneric'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        kicker={t('nav.testimonials')}
        title={t('testimonials.title')}
        subtitle={t('home.testimonialsTitle')}
      />

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="flex flex-wrap gap-2 mb-10 pb-4 border-b border-[#E8E1D2]">
          {['Todos', ...TESTIMONIAL_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap min-h-[40px] ${
                selectedCategory === cat
                  ? 'bg-[#1F1B16] text-white'
                  : 'bg-white border border-[#E8E1D2] text-[#5E5649] hover:text-[#1F1B16]'
              }`}
            >
              {cat === 'Todos' ? t('common.all') : translateTestimonialCategory(cat)}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Testimonials Feed */}
          <div className="lg:col-span-7 space-y-6">
            {approved.length === 0 ? (
              <div className="bg-white border border-[#E8E1D2] rounded-xl p-10 text-center">
                <p className="text-base text-[#2B465F]">{t('common.noResults')}</p>
              </div>
            ) : (
              approved.map((item) => (
                <article
                  key={item.id}
                  className="bg-white border border-[#E8E1D2] rounded-xl p-7"
                >
                  <p className="text-xs text-[#9A6F18] font-semibold mb-2">
                    {translateTestimonialCategory(item.category)}
                  </p>
                  <h2 className="font-serif text-2xl font-semibold text-[#1F1B16] mb-3">
                    <Tx text={item.title} />
                  </h2>
                  <p className="text-sm sm:text-base text-[#2B465F] leading-relaxed whitespace-pre-line">
                    “<Tx text={item.content} />”
                  </p>
                  <div className="mt-5 pt-4 border-t border-[#E8E1D2] text-xs text-[#5E5649]">
                    <span className="font-semibold text-[#1F1B16]">{item.authorName}</span>
                    {item.authorLocation && <span> · {item.authorLocation}</span>}
                  </div>
                </article>
              ))
            )}
          </div>

          {/* Submit Testimonial Form */}
          <div className="lg:col-span-5 bg-white border border-[#E8E1D2] rounded-xl p-7">
            <h2 className="font-serif text-2xl font-semibold text-[#1F1B16] mb-2">
              Partilhar o Seu Testemunho
            </h2>
            <p className="text-sm text-[#5E5649] mb-6 leading-relaxed">
              Conte como Deus tem operado na sua vida. Todos os testemunhos passam pela aprovação do administrador antes de serem publicados.
            </p>

            {submitted ? (
              <div className="bg-[#FAF8F4] border border-[#9A6F18] rounded-xl p-6 text-center space-y-3">
                <CheckCircle2 className="w-8 h-8 text-[#9A6F18] mx-auto" />
                <h3 className="font-serif text-xl font-semibold text-[#1F1B16]">
                  Testemunho Recebido com Gratidão
                </h3>
                <p className="text-sm text-[#2B465F]">
                  O seu testemunho foi registado e será analisado pelo administrador antes da publicação oficial.
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="px-4 py-2 bg-[#1F1B16] text-white text-xs font-bold uppercase tracking-wider rounded-lg"
                  >
                    {lang === 'en' ? 'Submit Another' : 'Enviar Outro Testemunho'}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/area-dos-membros')}
                    className="px-4 py-2 border border-[#E8E1D2] bg-white text-[#1F1B16] text-xs font-bold uppercase tracking-wider rounded-lg"
                  >
                    {lang === 'en' ? 'Member Area' : 'Área dos Membros'}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#1F1B16] mb-1.5">
                    O seu nome *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.TESTIMONIAL.authorName}
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="Ex.: Maria João"
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#9A6F18]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1F1B16] mb-1.5">
                    Cidade ou Congregação (opcional)
                  </label>
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.TESTIMONIAL.authorLocation}
                    value={authorLocation}
                    onChange={(e) => setAuthorLocation(e.target.value)}
                    placeholder="Ex.: Maputo"
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#9A6F18]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1F1B16] mb-1.5">
                    Categoria *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as TestimonialCategory)}
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#9A6F18]"
                  >
                    {TESTIMONIAL_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1F1B16] mb-1.5">
                    Título do Testemunho *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.TESTIMONIAL.title}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Um resumo breve do que Deus fez"
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#9A6F18]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1F1B16] mb-1.5">
                    O seu testemunho *
                  </label>
                  <textarea
                    required
                    rows={5}
                    minLength={VALIDATION_LIMITS.TESTIMONIAL.contentMin}
                    maxLength={VALIDATION_LIMITS.TESTIMONIAL.contentMax}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Escreva aqui o seu testemunho..."
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#9A6F18]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 bg-[#9A6F18] hover:bg-[#7F5A10] disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[44px]"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? 'A enviar...' : 'Submeter Testemunho'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
