import React, { useMemo } from 'react';
import { BarChart3, Download, FileSpreadsheet, FileText, Users, Wallet } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../components/Toast';
import { exportFinanceExcel, exportFinancePdf } from '../../utils/financeExport';
import type {
  Announcement,
  ChurchEvent,
  ConversationThread,
  FinanceTransaction,
  GalleryItem,
  LibraryDocument,
  MemberProfile,
  PrayerRequest,
  Sermon,
  Testimonial,
} from '../../types/church';

interface AdminReportsTabProps {
  members: MemberProfile[];
  announcements: Announcement[];
  events: ChurchEvent[];
  sermons: Sermon[];
  libraryDocs: LibraryDocument[];
  galleryItems: GalleryItem[];
  testimonials: Testimonial[];
  prayerRequests: PrayerRequest[];
  conversations: ConversationThread[];
  financeTxs: FinanceTransaction[];
  isGeneralAdmin: boolean;
  isContentManager: boolean;
  isFinancialAdmin: boolean;
}

function escapeCsvCell(value: string | number | boolean | undefined | null): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsvFile(filename: string, headers: string[], rows: (string | number | boolean | undefined | null)[][]) {
  const csv = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ].join('\r\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function AdminReportsTab({
  members,
  announcements,
  events,
  sermons,
  libraryDocs,
  galleryItems,
  testimonials,
  prayerRequests,
  conversations,
  financeTxs,
  isGeneralAdmin,
  isContentManager,
  isFinancialAdmin,
}: AdminReportsTabProps) {
  const { lang, t } = useLanguage();
  const { showToast } = useToast();

  const stats = useMemo(() => {
    const activeMembers = members.filter((m) => (m.status || 'active') === 'active').length;
    const pendingMembers = members.filter((m) => m.status === 'pending').length;
    const inactiveMembers = members.filter(
      (m) => m.status === 'inactive' || m.status === 'suspended'
    ).length;

    const mznIncome = financeTxs
      .filter((tx) => tx.currency === 'MZN' && tx.type === 'income')
      .reduce((s, tx) => s + tx.amount, 0);
    const mznExpense = financeTxs
      .filter((tx) => tx.currency === 'MZN' && tx.type === 'expense')
      .reduce((s, tx) => s + tx.amount, 0);
    const usdIncome = financeTxs
      .filter((tx) => tx.currency === 'USD' && tx.type === 'income')
      .reduce((s, tx) => s + tx.amount, 0);
    const usdExpense = financeTxs
      .filter((tx) => tx.currency === 'USD' && tx.type === 'expense')
      .reduce((s, tx) => s + tx.amount, 0);

    return {
      totalMembers: members.length,
      activeMembers,
      pendingMembers,
      inactiveMembers,
      publishedNotices: announcements.filter((a) => a.status === 'published').length,
      totalEvents: events.length,
      totalSermons: sermons.length,
      totalLibrary: libraryDocs.length,
      totalGallery: galleryItems.length,
      approvedTestimonials: testimonials.filter((x) => x.status === 'approved').length,
      pendingTestimonials: testimonials.filter((x) => x.status === 'pending').length,
      totalPrayers: prayerRequests.length,
      openConversations: conversations.filter((c) => c.status !== 'arquivada').length,
      mznIncome,
      mznExpense,
      mznBalance: mznIncome - mznExpense,
      usdIncome,
      usdExpense,
      usdBalance: usdIncome - usdExpense,
    };
  }, [
    members,
    announcements,
    events,
    sermons,
    libraryDocs,
    galleryItems,
    testimonials,
    prayerRequests,
    conversations,
    financeTxs,
  ]);

  const handleExportSummary = () => {
    const today = new Date().toISOString().slice(0, 10);
    const rows: [string, string | number][] = [];
    if (isGeneralAdmin) {
      rows.push(
        ['Total de Membros', stats.totalMembers],
        ['Membros Activos', stats.activeMembers],
        ['Membros Pendentes', stats.pendingMembers],
        ['Membros Inactivos / Suspensos', stats.inactiveMembers]
      );
    }
    if (isContentManager) {
      rows.push(
        ['Avisos Publicados', stats.publishedNotices],
        ['Eventos', stats.totalEvents],
        ['Pregações', stats.totalSermons],
        ['Documentos da Biblioteca', stats.totalLibrary],
        ['Itens da Galeria', stats.totalGallery],
        ['Testemunhos Aprovados', stats.approvedTestimonials],
        ['Testemunhos Pendentes', stats.pendingTestimonials],
        ['Pedidos de Oração', stats.totalPrayers],
        ['Conversas Activas', stats.openConversations]
      );
    }
    if (isFinancialAdmin) {
      rows.push(
        ['Receitas (MZN)', stats.mznIncome.toFixed(2)],
        ['Despesas (MZN)', stats.mznExpense.toFixed(2)],
        ['Saldo (MZN)', stats.mznBalance.toFixed(2)],
        ['Receitas (USD)', stats.usdIncome.toFixed(2)],
        ['Despesas (USD)', stats.usdExpense.toFixed(2)],
        ['Saldo (USD)', stats.usdBalance.toFixed(2)]
      );
    }
    downloadCsvFile(`mrcl-resumo-${today}.csv`, ['Indicador', 'Valor'], rows);
    showToast(t('admin.reports.exported'));
  };

  const handleExportMembers = () => {
    const today = new Date().toISOString().slice(0, 10);
    downloadCsvFile(
      `mrcl-membros-${today}.csv`,
      ['Nome', 'Email', 'Telefone', 'Estado', 'Idioma', 'Criado Em'],
      members.map((m) => [
        m.displayName,
        m.email,
        m.phone,
        m.status,
        m.preferredLanguage,
        m.createdAt,
      ])
    );
    showToast(t('admin.reports.exported'));
  };

  const handleExportFinance = () => {
    const today = new Date().toISOString().slice(0, 10);
    downloadCsvFile(
      `mrcl-financas-${today}.csv`,
      ['Data', 'Mês', 'Tipo', 'Categoria', 'Valor', 'Moeda', 'Descrição', 'Referência'],
      financeTxs.map((tx) => [
        tx.date,
        tx.monthKey,
        tx.type,
        tx.category,
        tx.amount.toFixed(2),
        tx.currency,
        tx.description,
        tx.reference,
      ])
    );
    showToast(t('admin.reports.exported'));
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#E8E1D2] rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#1F1B16]">
            {t('admin.reports.title')}
          </h2>
          <p className="text-xs sm:text-sm text-[#5E5649] mt-0.5">
            {t('admin.reports.subtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportSummary}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#9A6F18] hover:bg-[#7F5A10] text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[40px] shrink-0"
        >
          <Download className="w-4 h-4" />
          {t('admin.reports.exportSummary')}
        </button>
      </div>

      {/* Consolidated Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
        {isGeneralAdmin && (
          <div className="bg-white border border-[#E8E1D2] rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#9A6F18]">
              <Users className="w-4 h-4" />
              {t('admin.tab.members')}
            </div>
            <div className="divide-y divide-[#E8E1D2] text-xs sm:text-sm">
              <div className="py-1.5 flex justify-between">
                <span className="text-[#5E5649]">{t('admin.kpi.totalMembers')}</span>
                <span className="font-mono font-semibold text-[#1F1B16] tabular-nums">{stats.totalMembers}</span>
              </div>
              <div className="py-1.5 flex justify-between">
                <span className="text-[#5E5649]">{t('admin.kpi.activeMembers')}</span>
                <span className="font-mono font-semibold text-[#9A6F18] tabular-nums">{stats.activeMembers}</span>
              </div>
              <div className="py-1.5 flex justify-between">
                <span className="text-[#5E5649]">{t('admin.kpi.pendingMembers')}</span>
                <span className="font-mono font-semibold text-[#1F1B16] tabular-nums">{stats.pendingMembers}</span>
              </div>
              <div className="py-1.5 flex justify-between">
                <span className="text-[#5E5649]">{t('admin.kpi.inactiveMembers')}</span>
                <span className="font-mono font-semibold text-[#5E5649] tabular-nums">{stats.inactiveMembers}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleExportMembers}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-[#E8E1D2] hover:border-[#1F1B16] text-[#1F1B16] text-xs font-semibold rounded-lg min-h-[38px]"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#9A6F18]" />
              {t('admin.reports.exportMembers')}
            </button>
          </div>
        )}

        {isContentManager && (
          <div className="bg-white border border-[#E8E1D2] rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#9A6F18]">
              <BarChart3 className="w-4 h-4" />
              {lang === 'en' ? 'Content & Outreach' : 'Conteúdo e Pastoral'}
            </div>
            <div className="divide-y divide-[#E8E1D2] text-xs sm:text-sm">
              <div className="py-1.5 flex justify-between">
                <span className="text-[#5E5649]">{t('admin.kpi.announcements')}</span>
                <span className="font-mono font-semibold text-[#1F1B16] tabular-nums">{stats.publishedNotices}</span>
              </div>
              <div className="py-1.5 flex justify-between">
                <span className="text-[#5E5649]">{t('admin.tab.events')}</span>
                <span className="font-mono font-semibold text-[#1F1B16] tabular-nums">{stats.totalEvents}</span>
              </div>
              <div className="py-1.5 flex justify-between">
                <span className="text-[#5E5649]">{t('admin.tab.sermons')}</span>
                <span className="font-mono font-semibold text-[#1F1B16] tabular-nums">{stats.totalSermons}</span>
              </div>
              <div className="py-1.5 flex justify-between">
                <span className="text-[#5E5649]">{t('admin.tab.library')} · {t('admin.tab.gallery')}</span>
                <span className="font-mono font-semibold text-[#1F1B16] tabular-nums">
                  {stats.totalLibrary} · {stats.totalGallery}
                </span>
              </div>
              <div className="py-1.5 flex justify-between">
                <span className="text-[#5E5649]">{t('admin.tab.inbox')}</span>
                <span className="font-mono font-semibold text-[#1F1B16] tabular-nums">
                  {stats.totalPrayers + stats.openConversations}
                </span>
              </div>
            </div>
          </div>
        )}

        {isFinancialAdmin && (
          <div className="bg-white border border-[#E8E1D2] rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#9A6F18]">
              <Wallet className="w-4 h-4" />
              {t('admin.tab.finance')}
            </div>
            <div className="divide-y divide-[#E8E1D2] text-xs sm:text-sm">
              <div className="py-1.5 flex justify-between">
                <span className="text-[#5E5649]">{t('finance.totalIncome')} (MZN)</span>
                <span className="font-mono font-semibold text-[#9A6F18] tabular-nums">
                  {stats.mznIncome.toLocaleString('pt-PT', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="py-1.5 flex justify-between">
                <span className="text-[#5E5649]">{t('finance.totalExpense')} (MZN)</span>
                <span className="font-mono font-semibold text-[#1F1B16] tabular-nums">
                  {stats.mznExpense.toLocaleString('pt-PT', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="py-1.5 flex justify-between">
                <span className="text-[#1F1B16] font-semibold">{t('finance.netBalance')} (MZN)</span>
                <span
                  className={`font-mono font-bold tabular-nums ${
                    stats.mznBalance >= 0 ? 'text-[#9A6F18]' : 'text-rose-700'
                  }`}
                >
                  {stats.mznBalance.toLocaleString('pt-PT', { minimumFractionDigits: 2 })}
                </span>
              </div>
              {(stats.usdIncome > 0 || stats.usdExpense > 0) && (
                <div className="py-1.5 flex justify-between">
                  <span className="text-[#1F1B16] font-semibold">{t('finance.netBalance')} (USD)</span>
                  <span className="font-mono font-semibold text-[#1F1B16] tabular-nums">
                    ${stats.usdBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  exportFinancePdf({
                    txs: financeTxs.filter((tx) => tx.currency === 'MZN'),
                    currency: 'MZN',
                    kind: 'summary',
                    periodLabel: lang === 'en' ? 'All Records' : 'Todos os Registos',
                    lang,
                  });
                  showToast(lang === 'en' ? 'PDF exported.' : 'Relatório PDF exportado.');
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#1F1B16] hover:bg-[#352E25] text-white text-xs font-semibold rounded-lg min-h-[38px]"
              >
                <FileText className="w-3.5 h-3.5" />
                PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  exportFinanceExcel({
                    txs: financeTxs.filter((tx) => tx.currency === 'MZN'),
                    currency: 'MZN',
                    kind: 'summary',
                    periodLabel: lang === 'en' ? 'All Records' : 'Todos os Registos',
                    lang,
                  });
                  showToast(lang === 'en' ? 'Excel exported.' : 'Relatório Excel (.xlsx) exportado.');
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#047857] hover:bg-[#065F46] text-white text-xs font-semibold rounded-lg min-h-[38px]"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Excel
              </button>
              <button
                type="button"
                onClick={handleExportFinance}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-[#E8E1D2] hover:border-[#1F1B16] text-[#1F1B16] text-xs font-semibold rounded-lg min-h-[38px]"
              >
                <Download className="w-3.5 h-3.5 text-[#9A6F18]" />
                CSV
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
