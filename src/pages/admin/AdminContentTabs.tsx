import React, { useState } from 'react';
import {
  BookOpen,
  Calendar,
  Edit2,
  FileText,
  HeartHandshake,
  MessageSquareHeart,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { IMAGE_ACCEPT_ATTR } from '../../utils/imageProcessing';
import {
  EVENT_STATUS_LABELS,
  EVENT_TYPE_LABELS,
  MINISTRY_CATEGORY_LABELS,
  SERMON_CATEGORY_LABELS,
} from '../../data/defaults';
import {
  deleteEvent,
  deleteHistoryMilestone,
  deleteMinistry,
  deleteSermon,
  formatDisplayDatePt,
  formatFileSize,
  saveEvent,
  saveHistoryMilestone,
  saveMinistry,
  saveSermon,
  saveSiteSettings,
  uploadFileToBackend,
} from '../../services/firestoreService';
import type {
  ChurchEvent,
  EventStatus,
  EventType,
  HistoryMilestone,
  LibraryDocument,
  Ministry,
  MinistryCategory,
  PrayerRequest,
  Sermon,
  SermonCategory,
  SiteSettings,
  Testimonial,
} from '../../types/church';
import { useToast } from '../../components/Toast';

// ---------- 1. OVERVIEW TAB ----------
export function AdminOverviewTab({
  sermons,
  libraryDocs,
  events,
  testimonials,
  prayerRequests,
  onNavigateTab,
}: {
  sermons: Sermon[];
  libraryDocs: LibraryDocument[];
  events: ChurchEvent[];
  testimonials: Testimonial[];
  prayerRequests: PrayerRequest[];
  onNavigateTab: (tab: string) => void;
}) {
  const upcomingCount = events.filter((e) => e.status === 'agendado' || e.status === 'em_curso').length;
  const pendingTestimonials = testimonials.filter((t) => t.status === 'pending').length;
  const newPrayers = prayerRequests.filter((p) => p.status === 'new').length;

  const stats = [
    { label: 'Pregações Publicadas', value: sermons.length, icon: BookOpen, tab: 'sermons' },
    { label: 'Documentos na Biblioteca', value: libraryDocs.length, icon: FileText, tab: 'library' },
    { label: 'Eventos Agendados', value: upcomingCount, icon: Calendar, tab: 'events' },
    { label: 'Testemunhos Totais', value: testimonials.length, icon: MessageSquareHeart, tab: 'testimonials' },
    { label: 'Pedidos de Oração', value: prayerRequests.length, icon: HeartHandshake, tab: 'inbox' },
  ];

  const recentUploads = libraryDocs.slice(0, 5);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {stats.map((st) => {
          const Icon = st.icon;
          return (
            <button
              key={st.label}
              type="button"
              onClick={() => onNavigateTab(st.tab)}
              className="text-left bg-white border border-[#E8E1D2] hover:border-[#9A6F18] rounded-xl p-3.5 transition-colors"
            >
              <Icon className="w-5 h-5 text-[#9A6F18] mb-3" />
              <p className="font-mono text-3xl font-semibold text-[#1F1B16] tabular-nums">
                {st.value}
              </p>
              <p className="text-xs text-[#5E5649] mt-1">{st.label}</p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="bg-white border border-[#E8E1D2] rounded-xl p-3.5 sm:p-4">
          <h3 className="font-serif text-xl font-semibold text-[#1F1B16] mb-4">
            Atenção Prioritária
          </h3>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between py-2 border-b border-[#E8E1D2]">
              <span className="text-[#2B465F]">Novos pedidos de oração por acompanhar</span>
              <button
                type="button"
                onClick={() => onNavigateTab('inbox')}
                className="font-mono font-semibold text-[#1F1B16] hover:text-[#9A6F18] tabular-nums"
              >
                {newPrayers} →
              </button>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[#E8E1D2]">
              <span className="text-[#2B465F]">Testemunhos pendentes de aprovação</span>
              <button
                type="button"
                onClick={() => onNavigateTab('testimonials')}
                className="font-mono font-semibold text-[#1F1B16] hover:text-[#9A6F18] tabular-nums"
              >
                {pendingTestimonials} →
              </button>
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#E8E1D2] rounded-xl p-3.5 sm:p-4">
          <h3 className="font-serif text-xl font-semibold text-[#1F1B16] mb-4">
            Carregamentos Recentes na Biblioteca
          </h3>
          {recentUploads.length === 0 ? (
            <p className="text-sm text-[#5E5649]">
              Nenhum documento carregado recentemente.
            </p>
          ) : (
            <div className="divide-y divide-[#E8E1D2]">
              {recentUploads.map((docItem) => (
                <div key={docItem.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#1F1B16] truncate">{docItem.title}</p>
                    <p className="text-xs text-[#5E5649] font-mono tabular-nums">
                      {docItem.fileType} · {formatFileSize(docItem.fileSize)} ·{' '}
                      {formatDisplayDatePt(docItem.createdAt)}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-[#9A6F18] shrink-0">
                    {docItem.visibility === 'public'
                      ? 'Público'
                      : docItem.visibility === 'members'
                        ? 'Apenas Membros'
                        : 'Privado'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------- 2. GENERAL & HOMEPAGE SETTINGS TAB ----------
export function AdminGeneralSettingsTab({
  settings,
  onRefresh,
}: {
  settings: SiteSettings;
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [form, setForm] = useState<SiteSettings>(settings);
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleImageUpload = async (field: 'logoUrl' | 'heroImageUrl', file: File) => {
    try {
      const uploaded = await uploadFileToBackend(file, 'public');
      setForm((prev) => ({ ...prev, [field]: uploaded.fileUrl }));
      showToast('Imagem carregada. Clique em Guardar Alterações para publicar.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao carregar imagem.', 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSiteSettings(form);
      await onRefresh();
      showToast('Conteúdos da Página Inicial e Sobre Nós actualizados!');
    } catch {
      showToast('Erro ao guardar definições.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSave(e)} className="space-y-3.5">
      <div className="bg-white border border-[#E8E1D2] rounded-xl p-3.5 sm:p-4 space-y-3">
        <h2 className="font-serif text-2xl font-semibold text-[#1F1B16]">
          Identidade e Página Inicial
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#1F1B16] mb-1">Nome da Igreja</label>
            <input
              type="text"
              value={form.churchName}
              onChange={(e) => setForm({ ...form, churchName: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#1F1B16] mb-1">Slogan Principal</label>
            <input
              type="text"
              value={form.slogan}
              onChange={(e) => setForm({ ...form, slogan: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
              Logótipo Oficial (URL ou carregar ficheiro PNG/JPG)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={form.logoUrl}
                onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                placeholder="Deixe vazio para usar o emblema oficial ou carregue o ficheiro"
                className="flex-1 px-3 py-2 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
              />
              <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#1F1B16] text-white text-xs font-semibold rounded-lg cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5" />
                Carregar
                <input
                  type="file"
                  accept={IMAGE_ACCEPT_ATTR}
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleImageUpload('logoUrl', f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
              Imagem do Banner Principal (Hero)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={form.heroImageUrl}
                onChange={(e) => setForm({ ...form, heroImageUrl: e.target.value })}
                className="flex-1 px-3 py-2 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
              />
              <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#1F1B16] text-white text-xs font-semibold rounded-lg cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5" />
                Carregar
                <input
                  type="file"
                  accept={IMAGE_ACCEPT_ATTR}
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleImageUpload('heroImageUrl', f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1F1B16] mb-1">Título Principal (Hero)</label>
          <input
            type="text"
            value={form.heroHeadline}
            onChange={(e) => setForm({ ...form, heroHeadline: e.target.value })}
            className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1F1B16] mb-1">Texto de Apoio (Hero)</label>
          <textarea
            rows={2}
            value={form.heroSubheadline}
            onChange={(e) => setForm({ ...form, heroSubheadline: e.target.value })}
            className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#1F1B16] mb-1">Versículo Bíblico em Destaque</label>
            <textarea
              rows={2}
              value={form.verseText}
              onChange={(e) => setForm({ ...form, verseText: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#1F1B16] mb-1">Referência Bíblica</label>
            <input
              type="text"
              value={form.verseReference}
              onChange={(e) => setForm({ ...form, verseReference: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1F1B16] mb-1">Texto da Missão</label>
          <textarea
            rows={3}
            value={form.missionText}
            onChange={(e) => setForm({ ...form, missionText: e.target.value })}
            className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1F1B16] mb-1">Resumo Sobre o Ministério (Página Inicial)</label>
          <textarea
            rows={3}
            value={form.aboutSummary}
            onChange={(e) => setForm({ ...form, aboutSummary: e.target.value })}
            className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          />
        </div>
      </div>

      <div className="bg-white border border-[#E8E1D2] rounded-xl p-3.5 sm:p-4 space-y-3">
        <h3 className="font-serif text-2xl font-semibold text-[#1F1B16]">
          Conteúdos de Sobre Nós e Privacidade
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#1F1B16] mb-1">Quem Somos</label>
            <textarea
              rows={4}
              value={form.whoWeAre}
              onChange={(e) => setForm({ ...form, whoWeAre: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#1F1B16] mb-1">A Nossa Visão</label>
            <textarea
              rows={4}
              value={form.visionText}
              onChange={(e) => setForm({ ...form, visionText: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#1F1B16] mb-1">Valores Cristãos</label>
            <textarea
              rows={4}
              value={form.valuesText}
              onChange={(e) => setForm({ ...form, valuesText: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#1F1B16] mb-1">As Nossas Crenças</label>
            <textarea
              rows={4}
              value={form.beliefsText}
              onChange={(e) => setForm({ ...form, beliefsText: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1F1B16] mb-1">Compromisso com o Evangelho</label>
          <textarea
            rows={2}
            value={form.gospelCommitment}
            onChange={(e) => setForm({ ...form, gospelCommitment: e.target.value })}
            className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1F1B16] mb-1">Política de Privacidade</label>
          <textarea
            rows={3}
            value={form.privacyPolicy}
            onChange={(e) => setForm({ ...form, privacyPolicy: e.target.value })}
            className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-3 bg-[#9A6F18] hover:bg-[#7F5A10] text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[44px]"
        >
          <Save className="w-4 h-4" />
          {saving ? 'A guardar...' : 'Guardar Todas as Alterações'}
        </button>
      </div>
    </form>
  );
}

// ---------- 3. HISTORY TAB ----------
export function AdminHistoryTab({
  settings,
  milestones,
  onRefresh,
}: {
  settings: SiteSettings;
  milestones: HistoryMilestone[];
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [intro, setIntro] = useState(settings.historyIntro);
  const [futureVision, setFutureVision] = useState(settings.historyFutureVision);
  const [savingIntro, setSavingIntro] = useState(false);

  React.useEffect(() => {
    setIntro(settings.historyIntro);
    setFutureVision(settings.historyFutureVision);
  }, [settings.historyIntro, settings.historyFutureVision]);

  const [editing, setEditing] = useState<HistoryMilestone | null>(null);
  const [yearOrDate, setYearOrDate] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [order, setOrder] = useState(1);

  const resetMilestoneForm = () => {
    setEditing(null);
    setYearOrDate('');
    setTitle('');
    setDescription('');
    setImageUrl('');
    setOrder(milestones.length + 1);
  };

  const handleSaveIntro = async () => {
    setSavingIntro(true);
    try {
      await saveSiteSettings({ ...settings, historyIntro: intro, historyFutureVision: futureVision });
      await onRefresh();
      showToast('Introdução e Visão Futura da história actualizadas.');
    } catch {
      showToast('Erro ao guardar textos da história.', 'error');
    } finally {
      setSavingIntro(false);
    }
  };

  const handleSaveMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveHistoryMilestone(
        {
          yearOrDate,
          title,
          description,
          imageUrl,
          order,
          isPlaceholder: false,
        },
        editing && !editing.isPlaceholder ? editing.id : undefined
      );
      showToast('Marco histórico guardado.');
      resetMilestoneForm();
      await onRefresh();
    } catch {
      showToast('Erro ao guardar marco histórico.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#E8E1D2] rounded-xl p-3.5 sm:p-4 space-y-3">
        <h2 className="font-serif text-2xl font-semibold text-[#1F1B16]">
          Narrativa Geral da História
        </h2>
        <textarea
          rows={3}
          value={intro}
          onChange={(e) => setIntro(e.target.value)}
          placeholder="Introdução da história da igreja..."
          className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
        />
        <textarea
          rows={3}
          value={futureVision}
          onChange={(e) => setFutureVision(e.target.value)}
          placeholder="Missão actual e visão futura..."
          className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
        />
        <button
          type="button"
          onClick={() => void handleSaveIntro()}
          disabled={savingIntro}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1F1B16] text-white text-xs font-bold uppercase tracking-wider rounded-lg"
        >
          <Save className="w-4 h-4" />
          Guardar Narrativa
        </button>
      </div>

      <form
        onSubmit={(e) => void handleSaveMilestone(e)}
        className="bg-white border border-[#E8E1D2] rounded-xl p-3.5 sm:p-4 space-y-3"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-xl font-semibold text-[#1F1B16]">
            {editing ? 'Editar Marco Histórico' : 'Adicionar Marco na Linha Temporal'}
          </h3>
          {editing && (
            <button type="button" onClick={resetMilestoneForm} className="text-xs text-[#5E5649]">
              Cancelar
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            required
            value={yearOrDate}
            onChange={(e) => setYearOrDate(e.target.value)}
            placeholder="Ano ou Data (ex.: Março de 2018)"
            className="px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          />
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título do Marco"
            className="px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          />
          <input
            type="number"
            min={1}
            value={order}
            onChange={(e) => setOrder(Number(e.target.value))}
            placeholder="Ordem"
            className="px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm tabular-nums"
          />
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="URL da fotografia (ou carregue ao lado)"
            className="flex-1 px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          />
          <label className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1F1B16] text-white text-xs font-semibold rounded-lg cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Foto
            <input
              type="file"
              accept={IMAGE_ACCEPT_ATTR}
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (!f) return;
                try {
                  const res = await uploadFileToBackend(f, 'public');
                  setImageUrl(res.fileUrl);
                  showToast('Fotografia carregada com sucesso.');
                } catch (err) {
                  showToast(err instanceof Error ? err.message : 'Erro ao carregar fotografia.', 'error');
                }
              }}
            />
          </label>
        </div>
        <textarea
          required
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Descrição detalhada deste momento histórico..."
          className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#9A6F18] text-white text-xs font-bold uppercase tracking-wider rounded-lg"
        >
          <Plus className="w-4 h-4" />
          Guardar Marco
        </button>
      </form>

      <div className="bg-white border border-[#E8E1D2] rounded-xl divide-y divide-[#E8E1D2]">
        {milestones.map((m) => (
          <div key={m.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#9A6F18]">
                #{m.order} · {m.yearOrDate} {m.isPlaceholder ? '(Modelo Editável)' : ''}
              </p>
              <p className="font-serif text-lg font-semibold text-[#1F1B16]">{m.title}</p>
              <p className="text-xs text-[#5E5649] line-clamp-2 mt-1">{m.description}</p>
            </div>
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEditing(m);
                  setYearOrDate(m.yearOrDate);
                  setTitle(m.title);
                  setDescription(m.description);
                  setImageUrl(m.imageUrl || '');
                  setOrder(m.order);
                }}
                className="px-3 py-1.5 border border-[#E8E1D2] rounded-lg text-xs font-medium"
              >
                <Edit2 className="w-3.5 h-3.5 inline mr-1" />
                Editar
              </button>
              {!m.isPlaceholder && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await deleteHistoryMilestone(m.id);
                      await onRefresh();
                      showToast('Marco eliminado.');
                    } catch {
                      showToast('Erro ao eliminar marco histórico.', 'error');
                    }
                  }}
                  className="px-3 py-1.5 border border-red-200 text-red-700 rounded-lg text-xs font-medium"
                >
                  <Trash2 className="w-3.5 h-3.5 inline mr-1" />
                  Eliminar
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- 4. MINISTRIES TAB ----------
export function AdminMinistriesTab({
  ministries,
  onRefresh,
}: {
  ministries: Ministry[];
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [editing, setEditing] = useState<Ministry | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<MinistryCategory>('lideranca');
  const [description, setDescription] = useState('');
  const [leaderName, setLeaderName] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [order, setOrder] = useState(1);

  const reset = () => {
    setEditing(null);
    setName('');
    setCategory('lideranca');
    setDescription('');
    setLeaderName('');
    setContactInfo('');
    setImageUrl('');
    setOrder(ministries.length + 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveMinistry(
        { name, category, description, leaderName, contactInfo, imageUrl, order, isPlaceholder: false },
        editing && !editing.isPlaceholder ? editing.id : undefined
      );
      showToast('Ministério guardado com sucesso.');
      reset();
      await onRefresh();
    } catch {
      showToast('Erro ao guardar ministério.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={(e) => void handleSubmit(e)} className="bg-white border border-[#E8E1D2] rounded-xl p-3.5 sm:p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-semibold text-[#1F1B16]">
            {editing ? 'Editar Ministério' : 'Adicionar Ministério ou Liderança'}
          </h2>
          {editing && (
            <button type="button" onClick={reset} className="text-xs text-[#5E5649]">
              Cancelar
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome do Ministério"
            className="px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as MinistryCategory)}
            className="px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          >
            {Object.entries(MINISTRY_CATEGORY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            value={order}
            onChange={(e) => setOrder(Number(e.target.value))}
            placeholder="Ordem"
            className="px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm tabular-nums"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            value={leaderName}
            onChange={(e) => setLeaderName(e.target.value)}
            placeholder="Responsável (opcional)"
            className="px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          />
          <input
            type="text"
            value={contactInfo}
            onChange={(e) => setContactInfo(e.target.value)}
            placeholder="Contacto (opcional)"
            className="px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="URL da foto"
              className="flex-1 px-3 py-2 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
            />
            <label className="inline-flex items-center gap-1 px-3 py-2 bg-[#1F1B16] text-white text-xs font-semibold rounded-lg cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Foto
              <input
                type="file"
                accept={IMAGE_ACCEPT_ATTR}
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (!f) return;
                  try {
                    const res = await uploadFileToBackend(f, 'public');
                    setImageUrl(res.fileUrl);
                    showToast('Fotografia carregada com sucesso.');
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Erro ao carregar fotografia.', 'error');
                  }
                }}
              />
            </label>
          </div>
        </div>

        <textarea
          required
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Descrição das actividades e propósito do ministério..."
          className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
        />

        <button
          type="submit"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#9A6F18] text-white text-xs font-bold uppercase tracking-wider rounded-lg"
        >
          <Plus className="w-4 h-4" />
          Guardar Ministério
        </button>
      </form>

      <div className="bg-white border border-[#E8E1D2] rounded-xl divide-y divide-[#E8E1D2]">
        {ministries.map((m) => (
          <div key={m.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#9A6F18]">
                {MINISTRY_CATEGORY_LABELS[m.category]} {m.isPlaceholder ? '· (Modelo Editável)' : ''}
              </p>
              <p className="font-serif text-lg font-semibold text-[#1F1B16]">{m.name}</p>
              {m.leaderName && <p className="text-xs text-[#5E5649]">Responsável: {m.leaderName}</p>}
            </div>
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEditing(m);
                  setName(m.name);
                  setCategory(m.category);
                  setDescription(m.description);
                  setLeaderName(m.leaderName || '');
                  setContactInfo(m.contactInfo || '');
                  setImageUrl(m.imageUrl || '');
                  setOrder(m.order);
                }}
                className="px-3 py-1.5 border border-[#E8E1D2] rounded-lg text-xs font-medium"
              >
                Editar
              </button>
              {!m.isPlaceholder && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await deleteMinistry(m.id);
                      await onRefresh();
                      showToast('Ministério eliminado.');
                    } catch {
                      showToast('Erro ao eliminar ministério.', 'error');
                    }
                  }}
                  className="px-3 py-1.5 border border-red-200 text-red-700 rounded-lg text-xs font-medium"
                >
                  Eliminar
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- 5. EVENTS TAB ----------
export function AdminEventsTab({
  events,
  onRefresh,
}: {
  events: ChurchEvent[];
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [editing, setEditing] = useState<ChurchEvent | null>(null);
  const [title, setTitle] = useState('');
  const [eventType, setEventType] = useState<EventType>('culto_semanal');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [registrationInfo, setRegistrationInfo] = useState('');
  const [status, setStatus] = useState<EventStatus>('agendado');
  const [isFeatured, setIsFeatured] = useState(true);

  const reset = () => {
    setEditing(null);
    setTitle('');
    setEventType('culto_semanal');
    setDate('');
    setStartTime('');
    setLocation('');
    setDescription('');
    setBannerUrl('');
    setRegistrationInfo('');
    setStatus('agendado');
    setIsFeatured(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveEvent(
        {
          title,
          eventType,
          date,
          startTime,
          location,
          description,
          bannerUrl,
          registrationInfo,
          status,
          isFeatured,
          isPlaceholder: false,
        },
        editing && !editing.isPlaceholder ? editing.id : undefined
      );
      showToast('Evento guardado com sucesso.');
      reset();
      await onRefresh();
    } catch {
      showToast('Erro ao guardar evento.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={(e) => void handleSubmit(e)} className="bg-white border border-[#E8E1D2] rounded-xl p-3.5 sm:p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-semibold text-[#1F1B16]">
            {editing ? 'Editar Culto ou Evento' : 'Criar Novo Culto ou Evento'}
          </h2>
          {editing && (
            <button type="button" onClick={reset} className="text-xs text-[#5E5649]">
              Cancelar
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título do culto ou evento"
            className="px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          />
          <select
            value={eventType}
            onChange={(e) => setEventType(e.target.value as EventType)}
            className="px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          >
            {Object.entries(EVENT_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as EventStatus)}
            className="px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          >
            {Object.entries(EVENT_STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            placeholder="Data ou dia (ex.: Todos os Domingos)"
            className="px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          />
          <input
            type="text"
            required
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            placeholder="Hora de início (ex.: 09:00)"
            className="px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          />
          <input
            type="text"
            required
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Localização"
            className="px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={bannerUrl}
              onChange={(e) => setBannerUrl(e.target.value)}
              placeholder="URL da imagem de banner"
              className="flex-1 px-3 py-2 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
            />
            <label className="inline-flex items-center gap-1 px-3 py-2 bg-[#1F1B16] text-white text-xs font-semibold rounded-lg cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Banner
              <input
                type="file"
                accept={IMAGE_ACCEPT_ATTR}
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (!f) return;
                  try {
                    const res = await uploadFileToBackend(f, 'public');
                    setBannerUrl(res.fileUrl);
                    showToast('Banner carregado com sucesso.');
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Erro ao carregar banner.', 'error');
                  }
                }}
              />
            </label>
          </div>
          <input
            type="text"
            value={registrationInfo}
            onChange={(e) => setRegistrationInfo(e.target.value)}
            placeholder="Informação de inscrição ou participação (opcional)"
            className="px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          />
        </div>

        <textarea
          required
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Descrição completa do culto ou evento..."
          className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
        />

        <button
          type="submit"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#9A6F18] text-white text-xs font-bold uppercase tracking-wider rounded-lg"
        >
          <Plus className="w-4 h-4" />
          Guardar Evento
        </button>
      </form>

      <div className="bg-white border border-[#E8E1D2] rounded-xl divide-y divide-[#E8E1D2]">
        {events.map((ev) => (
          <div key={ev.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#9A6F18]">
                {EVENT_TYPE_LABELS[ev.eventType]} · {EVENT_STATUS_LABELS[ev.status]}{' '}
                {ev.isPlaceholder ? '· (Modelo Editável)' : ''}
              </p>
              <p className="font-serif text-lg font-semibold text-[#1F1B16]">{ev.title}</p>
              <p className="text-xs text-[#5E5649] tabular-nums">
                {ev.date} · {ev.startTime} · {ev.location}
              </p>
            </div>
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEditing(ev);
                  setTitle(ev.title);
                  setEventType(ev.eventType);
                  setDate(ev.date);
                  setStartTime(ev.startTime);
                  setLocation(ev.location);
                  setDescription(ev.description);
                  setBannerUrl(ev.bannerUrl || '');
                  setRegistrationInfo(ev.registrationInfo || '');
                  setStatus(ev.status);
                  setIsFeatured(ev.isFeatured);
                }}
                className="px-3 py-1.5 border border-[#E8E1D2] rounded-lg text-xs font-medium"
              >
                Editar
              </button>
              {!ev.isPlaceholder && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await deleteEvent(ev.id);
                      await onRefresh();
                      showToast('Evento eliminado.');
                    } catch {
                      showToast('Erro ao eliminar evento.', 'error');
                    }
                  }}
                  className="px-3 py-1.5 border border-red-200 text-red-700 rounded-lg text-xs font-medium"
                >
                  Eliminar
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- 6. SERMONS TAB ----------
export function AdminSermonsTab({
  sermons,
  onRefresh,
}: {
  sermons: Sermon[];
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [editing, setEditing] = useState<Sermon | null>(null);
  const [title, setTitle] = useState('');
  const [preacher, setPreacher] = useState('');
  const [date, setDate] = useState('');
  const [bibleReference, setBibleReference] = useState('');
  const [category, setCategory] = useState<SermonCategory>('video');
  const [description, setDescription] = useState('');
  const [contentText, setContentText] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [downloadUrl, setDownloadUrl] = useState('');

  const reset = () => {
    setEditing(null);
    setTitle('');
    setPreacher('');
    setDate('');
    setBibleReference('');
    setCategory('video');
    setDescription('');
    setContentText('');
    setThumbnailUrl('');
    setMediaUrl('');
    setDownloadUrl('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveSermon(
        {
          title,
          preacher,
          date,
          bibleReference,
          category,
          description,
          contentText,
          thumbnailUrl,
          mediaUrl,
          downloadUrl,
        },
        editing && editing.id !== 'pregacao_exemplo_1' ? editing.id : undefined
      );
      showToast('Pregação publicada com sucesso.');
      reset();
      await onRefresh();
    } catch {
      showToast('Erro ao publicar pregação.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={(e) => void handleSubmit(e)} className="bg-white border border-[#E8E1D2] rounded-xl p-3.5 sm:p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-semibold text-[#1F1B16]">
            {editing ? 'Editar Pregação ou Ensino' : 'Publicar Pregação ou Ensino'}
          </h2>
          {editing && (
            <button type="button" onClick={reset} className="text-xs text-[#5E5649]">
              Cancelar
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título da pregação"
            className="px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as SermonCategory)}
            className="px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          >
            {Object.entries(SERMON_CATEGORY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            required
            value={preacher}
            onChange={(e) => setPreacher(e.target.value)}
            placeholder="Nome do pregador"
            className="px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          />
          <input
            type="text"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            placeholder="Data (ex.: 15 Dez 2026)"
            className="px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          />
          <input
            type="text"
            required
            value={bibleReference}
            onChange={(e) => setBibleReference(e.target.value)}
            placeholder="Referência bíblica (ex.: João 3:16)"
            className="px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={thumbnailUrl}
              onChange={(e) => setThumbnailUrl(e.target.value)}
              placeholder="URL da miniatura (capa)"
              className="flex-1 px-3 py-2 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
            />
            <label className="inline-flex items-center gap-1 px-3 py-2 bg-[#1F1B16] text-white text-xs font-semibold rounded-lg cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Capa
              <input
                type="file"
                accept={IMAGE_ACCEPT_ATTR}
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (!f) return;
                  try {
                    const res = await uploadFileToBackend(f, 'public');
                    setThumbnailUrl(res.fileUrl);
                    showToast('Capa carregada com sucesso.');
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Erro ao carregar capa.', 'error');
                  }
                }}
              />
            </label>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={mediaUrl}
              onChange={(e) => setMediaUrl(e.target.value)}
              placeholder="URL de vídeo/YouTube ou MP3 (ou carregue)"
              className="flex-1 px-3 py-2 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
            />
            <label className="inline-flex items-center gap-1 px-3 py-2 bg-[#1F1B16] text-white text-xs font-semibold rounded-lg cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Áudio/Vídeo
              <input
                type="file"
                accept=".mp3,.mp4"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    const res = await uploadFileToBackend(f, 'public');
                    setMediaUrl(res.fileUrl);
                    setDownloadUrl(res.fileUrl);
                    showToast('Ficheiro carregado com sucesso.');
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Erro ao carregar ficheiro.', 'error');
                  }
                }}
              />
            </label>
          </div>
        </div>

        <input
          type="text"
          value={downloadUrl}
          onChange={(e) => setDownloadUrl(e.target.value)}
          placeholder="URL de descarregamento (opcional: PDF de esboço ou ficheiro áudio)"
          className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
        />

        <textarea
          required
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Resumo da mensagem..."
          className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
        />

        <textarea
          rows={4}
          value={contentText}
          onChange={(e) => setContentText(e.target.value)}
          placeholder="Texto completo da pregação, estudo ou devocional (opcional)..."
          className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
        />

        <button
          type="submit"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#9A6F18] text-white text-xs font-bold uppercase tracking-wider rounded-lg"
        >
          <Plus className="w-4 h-4" />
          Publicar Pregação
        </button>
      </form>

      <div className="bg-white border border-[#E8E1D2] rounded-xl divide-y divide-[#E8E1D2]">
        {sermons.map((s) => (
          <div key={s.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#9A6F18]">
                {SERMON_CATEGORY_LABELS[s.category]} · {s.date}
              </p>
              <p className="font-serif text-lg font-semibold text-[#1F1B16]">{s.title}</p>
              <p className="text-xs text-[#5E5649]">
                {s.preacher} · {s.bibleReference}
              </p>
            </div>
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEditing(s);
                  setTitle(s.title);
                  setPreacher(s.preacher);
                  setDate(s.date);
                  setBibleReference(s.bibleReference);
                  setCategory(s.category);
                  setDescription(s.description);
                  setContentText(s.contentText || '');
                  setThumbnailUrl(s.thumbnailUrl || '');
                  setMediaUrl(s.mediaUrl || '');
                  setDownloadUrl(s.downloadUrl || '');
                }}
                className="px-3 py-1.5 border border-[#E8E1D2] rounded-lg text-xs font-medium"
              >
                Editar
              </button>
              {s.id !== 'pregacao_exemplo_1' && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await deleteSermon(s.id);
                      await onRefresh();
                      showToast('Pregação eliminada.');
                    } catch {
                      showToast('Erro ao eliminar pregação.', 'error');
                    }
                  }}
                  className="px-3 py-1.5 border border-red-200 text-red-700 rounded-lg text-xs font-medium"
                >
                  Eliminar
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
