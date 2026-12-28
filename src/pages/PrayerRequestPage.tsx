import React, { useState } from 'react';
import { CheckCircle2, HeartHandshake, Lock, Shield } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { useLanguage } from '../context/LanguageContext';
import { useRouter } from '../context/RouterContext';
import { submitPrayerRequest } from '../services/firestoreService';
import { VALIDATION_LIMITS } from '../types/church';
import { useToast } from '../components/Toast';

export function PrayerRequestPage() {
  const { showToast } = useToast();
  const { lang } = useLanguage();
  const { navigate } = useRouter();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [requestText, setRequestText] = useState('');
  const [isConfidential, setIsConfidential] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (requestText.trim().length < VALIDATION_LIMITS.PRAYER.requestMin) {
      showToast(
        lang === 'en'
          ? 'Please describe your prayer request (minimum 5 characters).'
          : 'Por favor, descreva o seu pedido de oração (mínimo 5 caracteres).',
        'error'
      );
      return;
    }

    setSubmitting(true);
    try {
      await submitPrayerRequest({
        fullName,
        phone,
        email,
        requestText,
        isConfidential,
      });
      setSubmitted(true);
      setFullName('');
      setPhone('');
      setEmail('');
      setRequestText('');
      showToast(
        lang === 'en'
          ? 'Your prayer request was sent securely.'
          : 'O seu pedido de oração foi enviado com segurança.'
      );
    } catch {
      showToast(
        lang === 'en'
          ? 'An error occurred while sending your request. Please try again.'
          : 'Ocorreu um erro ao enviar o pedido. Tente novamente.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        kicker={lang === 'en' ? 'Intercession & Pastoral Care' : 'Intercessão e Cuidado Pastoral'}
        title={lang === 'en' ? 'WE ARE HERE TO PRAY WITH YOU.' : 'ESTAMOS AQUI PARA ORAR CONSIGO.'}
        subtitle={
          lang === 'en'
            ? 'Do not walk alone. Our pastoral and intercession team is ready to lift your need before God in prayer.'
            : 'Não caminhe sozinho. A nossa equipa pastoral e de intercessão está pronta para apresentar a sua causa diante de Deus em oração.'
        }
      />

      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="bg-white border border-[#D7E5E1] rounded-xl p-7 sm:p-10">
          {submitted ? (
            <div className="text-center py-8 space-y-4">
              <CheckCircle2 className="w-12 h-12 text-[#146C43] mx-auto" />
              <h2 className="font-serif text-3xl font-semibold text-[#123254]">
                {lang === 'en' ? 'Your Request Was Received' : 'O Seu Pedido Foi Recebido'}
              </h2>
              <p className="text-base text-[#2B465F] max-w-lg mx-auto leading-relaxed">
                {lang === 'en'
                  ? 'Thank you for your trust. Your prayer request has been securely recorded for our pastoral and intercession team.'
                  : 'Agradecemos a sua confiança. O seu pedido foi guardado com total segurança e será levado em oração pela liderança e ministério de intercessão. Que a paz de Jesus Cristo fortaleça o seu coração.'}
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#123254] text-white text-xs font-bold uppercase tracking-wider rounded-lg"
                >
                  {lang === 'en' ? 'Send Another Prayer Request' : 'Enviar Outro Pedido de Oração'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/area-dos-membros')}
                  className="inline-flex items-center gap-2 px-6 py-3 border border-[#D7E5E1] text-[#123254] text-xs font-bold uppercase tracking-wider rounded-lg"
                >
                  {lang === 'en' ? 'Go to Member Area' : 'Ir para Área dos Membros'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
              <div className="flex items-start gap-3 p-4 rounded-lg bg-[#F4F8F7] border border-[#D7E5E1] text-sm text-[#2B465F]">
                <Shield className="w-5 h-5 text-[#146C43] shrink-0 mt-0.5" />
                <p>
                  Os pedidos de oração são armazenados de forma privada e apenas podem ser acedidos pelos administradores autorizados do ministério.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#123254] mb-1.5">
                    Nome completo (opcional)
                  </label>
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.PRAYER.fullName}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="O seu nome"
                    className="w-full px-3.5 py-2.5 bg-[#F4F8F7]/60 border border-[#D7E5E1] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#146C43]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#123254] mb-1.5">
                    Telefone (opcional)
                  </label>
                  <input
                    type="tel"
                    maxLength={VALIDATION_LIMITS.PRAYER.phone}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+258 ..."
                    className="w-full px-3.5 py-2.5 bg-[#F4F8F7]/60 border border-[#D7E5E1] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#146C43]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#123254] mb-1.5">
                    E-mail (opcional)
                  </label>
                  <input
                    type="email"
                    maxLength={VALIDATION_LIMITS.PRAYER.email}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="email@exemplo.com"
                    className="w-full px-3.5 py-2.5 bg-[#F4F8F7]/60 border border-[#D7E5E1] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#146C43]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#123254] mb-1.5">
                  O seu pedido de oração *
                </label>
                <textarea
                  required
                  rows={6}
                  minLength={VALIDATION_LIMITS.PRAYER.requestMin}
                  maxLength={VALIDATION_LIMITS.PRAYER.requestMax}
                  value={requestText}
                  onChange={(e) => setRequestText(e.target.value)}
                  placeholder="Partilhe connosco o motivo pelo qual gostaria que orássemos por si ou pela sua família..."
                  className="w-full px-3.5 py-3 bg-[#F4F8F7]/60 border border-[#D7E5E1] rounded-lg text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#146C43]"
                />
              </div>

              <label className="flex items-start gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isConfidential}
                  onChange={(e) => setIsConfidential(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-[#123254]"
                />
                <span className="text-sm text-[#123254] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#146C43]" />
                  Manter este pedido estritamente confidencial (apenas equipa pastoral)
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-4 bg-[#146C43] hover:bg-[#0D4B2E] disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[48px]"
              >
                <HeartHandshake className="w-4 h-4" />
                {submitting ? 'A enviar...' : 'ENVIAR PEDIDO DE ORAÇÃO'}
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
