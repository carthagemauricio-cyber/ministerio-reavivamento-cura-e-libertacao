import React, { useState } from 'react';
import {
  CheckCircle2,
  Facebook,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  Youtube,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { useLanguage, Tx } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';
import { sanitizeExternalUrl, submitContactMessage } from '../services/firestoreService';
import { VALIDATION_LIMITS } from '../types/church';
import { useToast } from '../components/Toast';

export function ContactPage() {
  const { settings } = useSiteData();
  const { showToast } = useToast();
  const { lang, t } = useLanguage();
  const { navigate } = useRouter();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const whatsappDigits = settings.whatsapp.replace(/[^0-9]/g, '');
  const whatsappHref = whatsappDigits ? `https://wa.me/${whatsappDigits}` : '';
  const mapsHref = sanitizeExternalUrl(settings.mapsLocation);
  const facebookHref = sanitizeExternalUrl(settings.facebookUrl);
  const instagramHref = sanitizeExternalUrl(settings.instagramUrl);
  const youtubeHref = sanitizeExternalUrl(settings.youtubeUrl);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !name.trim() ||
      !email.trim() ||
      !subject.trim() ||
      message.trim().length < VALIDATION_LIMITS.CONTACT.messageMin
    ) {
      showToast(t('common.errorGeneric'), 'error');
      return;
    }

    setSubmitting(true);
    try {
      await submitContactMessage({ name, email, phone, subject, message });
      setSent(true);
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
      showToast(t('common.savedSuccess'));
    } catch {
      showToast(t('common.errorGeneric'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        kicker={t('nav.contact')}
        title={t('contact.title')}
        subtitle={settings.primaryMission}
      />

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Editable Official Contact Details */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-[#D7E5E1] rounded-xl p-7 space-y-6">
              <h2 className="font-serif text-2xl font-semibold text-[#123254]">
                {t('contact.title')}
              </h2>

              <div className="space-y-4 text-sm text-[#2B465F]">
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-[#146C43] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#123254]">{t('contact.address')}</p>
                    <p className="mt-0.5">
                      <Tx text={settings.address} />
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="w-5 h-5 text-[#146C43] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#123254]">Telefone</p>
                    <p className="mt-0.5 tabular-nums">{settings.phone}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Mail className="w-5 h-5 text-[#146C43] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#123254]">E-mail</p>
                    <p className="mt-0.5 break-all">{settings.email}</p>
                  </div>
                </div>
              </div>

              {whatsappHref ? (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2.5 py-3 px-5 bg-[#123254] hover:bg-[#0B2239] text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[44px]"
                >
                  <MessageCircle className="w-4 h-4 text-[#146C43]" />
                  Contactar via WhatsApp
                </a>
              ) : (
                <div className="p-3.5 rounded-lg bg-[#F4F8F7] border border-[#D7E5E1] text-xs text-[#4B6378]">
                  Número de WhatsApp editável no Painel Administrativo.
                </div>
              )}

              {(facebookHref || instagramHref || youtubeHref) && (
                <div className="pt-4 border-t border-[#D7E5E1]">
                  <p className="text-xs font-semibold text-[#123254] uppercase tracking-wider mb-3">
                    Redes Sociais Oficiais
                  </p>
                  <div className="flex flex-wrap gap-3">
                    {facebookHref && (
                      <a
                        href={facebookHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-3.5 py-2 border border-[#D7E5E1] rounded-lg text-xs font-medium hover:border-[#146C43]"
                      >
                        <Facebook className="w-4 h-4 text-[#146C43]" />
                        Facebook
                      </a>
                    )}
                    {instagramHref && (
                      <a
                        href={instagramHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-3.5 py-2 border border-[#D7E5E1] rounded-lg text-xs font-medium hover:border-[#146C43]"
                      >
                        <Instagram className="w-4 h-4 text-[#146C43]" />
                        Instagram
                      </a>
                    )}
                    {youtubeHref && (
                      <a
                        href={youtubeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-3.5 py-2 border border-[#D7E5E1] rounded-lg text-xs font-medium hover:border-[#146C43]"
                      >
                        <Youtube className="w-4 h-4 text-[#146C43]" />
                        YouTube
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Google Maps Location */}
            <div className="bg-white border border-[#D7E5E1] rounded-xl p-6">
              <h3 className="font-serif text-xl font-semibold text-[#123254] mb-2">
                Localização no Google Maps
              </h3>
              {mapsHref ? (
                <div className="space-y-3">
                  {mapsHref.includes('google.com/maps/embed') ? (
                    <iframe
                      src={mapsHref}
                      title="Localização da Igreja no Google Maps"
                      className="w-full h-56 rounded-lg border border-[#D7E5E1]"
                      loading="lazy"
                    />
                  ) : null}
                  <a
                    href={mapsHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#123254] hover:text-[#146C43]"
                  >
                    <MapPin className="w-4 h-4 text-[#146C43]" />
                    Abrir Localização no Google Maps
                  </a>
                </div>
              ) : (
                <p className="text-sm text-[#4B6378]">
                  A ligação ou mapa do Google Maps será exibida assim que o administrador configurar a localização oficial no Painel Administrativo.
                </p>
              )}
            </div>
          </div>

          {/* Contact Form */}
          <div className="lg:col-span-7 bg-white border border-[#D7E5E1] rounded-xl p-7 sm:p-9">
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#123254] mb-2">
              Envie-nos uma Mensagem
            </h2>
            <p className="text-sm text-[#4B6378] mb-6">
              Preencha o formulário abaixo e a equipa do ministério responderá com brevidade.
            </p>

            {sent ? (
              <div className="bg-[#F4F8F7] border border-[#146C43] rounded-xl p-8 text-center space-y-3">
                <CheckCircle2 className="w-10 h-10 text-[#146C43] mx-auto" />
                <h3 className="font-serif text-2xl font-semibold text-[#123254]">
                  Mensagem Enviada com Sucesso
                </h3>
                <p className="text-sm text-[#2B465F]">
                  Obrigado pelo seu contacto. Responderemos assim que possível.
                </p>
                <div className="flex flex-wrap justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setSent(false)}
                    className="px-5 py-2.5 bg-[#123254] text-white text-xs font-bold uppercase tracking-wider rounded-lg"
                  >
                    {lang === 'en' ? 'Send Another Message' : 'Enviar Outra Mensagem'}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/area-dos-membros')}
                    className="px-5 py-2.5 border border-[#D7E5E1] bg-white text-[#123254] text-xs font-bold uppercase tracking-wider rounded-lg"
                  >
                    {lang === 'en' ? 'Member Area' : 'Área dos Membros'}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#123254] mb-1.5">
                      Nome *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={VALIDATION_LIMITS.CONTACT.name}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="O seu nome"
                      className="w-full px-3.5 py-2.5 bg-[#F4F8F7]/60 border border-[#D7E5E1] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#146C43]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#123254] mb-1.5">
                      E-mail *
                    </label>
                    <input
                      type="email"
                      required
                      maxLength={VALIDATION_LIMITS.CONTACT.email}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="email@exemplo.com"
                      className="w-full px-3.5 py-2.5 bg-[#F4F8F7]/60 border border-[#D7E5E1] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#146C43]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#123254] mb-1.5">
                      Telefone (opcional)
                    </label>
                    <input
                      type="tel"
                      maxLength={VALIDATION_LIMITS.CONTACT.phone}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+258 ..."
                      className="w-full px-3.5 py-2.5 bg-[#F4F8F7]/60 border border-[#D7E5E1] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#146C43]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#123254] mb-1.5">
                      Assunto *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={VALIDATION_LIMITS.CONTACT.subject}
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Motivo do contacto"
                      className="w-full px-3.5 py-2.5 bg-[#F4F8F7]/60 border border-[#D7E5E1] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#146C43]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#123254] mb-1.5">
                    Mensagem *
                  </label>
                  <textarea
                    required
                    rows={5}
                    minLength={VALIDATION_LIMITS.CONTACT.messageMin}
                    maxLength={VALIDATION_LIMITS.CONTACT.messageMax}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Escreva a sua mensagem aqui..."
                    className="w-full px-3.5 py-2.5 bg-[#F4F8F7]/60 border border-[#D7E5E1] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#146C43]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3.5 bg-[#146C43] hover:bg-[#0D4B2E] disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[46px]"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? 'A enviar...' : 'Enviar Mensagem'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
