import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Calendar,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Filter,
  Loader2,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Tag,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useSiteData } from '../../context/SiteDataContext';
import { useToast } from '../../components/Toast';
import { FinanceChartsPanel } from '../../components/finance/FinanceChartsPanel';
import {
  deleteFinanceCategory,
  deleteFinanceSummary,
  deleteFinanceTransaction,
  logActivity,
  saveFinanceCategory,
  saveFinanceSummary,
  saveFinanceTransaction,
  subscribeToFinanceCategories,
  subscribeToFinanceSummaries,
  subscribeToFinanceTransactions,
} from '../../services/firestoreService';
import {
  mapStorageServiceError,
  uploadToFirebaseStorage,
} from '../../services/storageUploadService';
import type {
  FinanceCategory,
  FinanceCategoryRecord,
  FinanceCurrency,
  FinancePaymentMethod,
  FinanceSummary,
  FinanceTransaction,
  FinanceType,
} from '../../types/church';
import {
  buildCategoryBreakdown,
  buildDuplicateKey,
  buildTimeSeries,
  computeFinanceKpis,
  filterTransactionsByRange,
  findPotentialDuplicate,
  formatMoneyMz,
  getPresetDateRange,
  resolveCategoryList,
  resolveCategoryMeta,
  type FinanceGranularity,
  type FinancePeriodPreset,
} from '../../utils/financeAnalytics';
import {
  exportFinanceCsv,
  exportFinanceExcel,
  exportFinancePdf,
  type FinanceReportKind,
} from '../../utils/financeExport';
import { getPaymentMethodLabel, PAYMENT_METHOD_OPTIONS } from '../../utils/permissions';

const CATEGORY_COLORS = [
  '#9A6F18',
  '#047857',
  '#0D9488',
  '#2563EB',
  '#7C3AED',
  '#D97706',
  '#BE123C',
  '#475569',
];

type SubTab = 'overview' | 'transactions' | 'categories' | 'summaries' | 'reports';

export function AdminFinanceTab() {
  const { user, adminRole, hasModulePermission, isSuperAdmin } = useAuth();
  const { lang, t } = useLanguage();
  const { settings } = useSiteData();
  const { showToast } = useToast();

  const canCreate = isSuperAdmin || hasModulePermission('finance', 'create');
  const canEdit = isSuperAdmin || hasModulePermission('finance', 'edit');
  const canDelete = isSuperAdmin || hasModulePermission('finance', 'delete');
  const canManage = isSuperAdmin || hasModulePermission('finance', 'manage');

  const [transactions, setTransactions] = useState<FinanceTransaction[]>([]);
  const [summaries, setSummaries] = useState<FinanceSummary[]>([]);
  const [customCategories, setCustomCategories] = useState<FinanceCategoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState<SubTab>('overview');

  // Filters
  const [currency, setCurrency] = useState<FinanceCurrency>('MZN');
  const [preset, setPreset] = useState<FinancePeriodPreset>('this_year');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [granularity, setGranularity] = useState<FinanceGranularity>('monthly');
  const [typeFilter, setTypeFilter] = useState<'all' | FinanceType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  // Transaction Modal
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<FinanceTransaction | null>(null);
  const [txForm, setTxForm] = useState<{
    type: FinanceType;
    category: FinanceCategory;
    amount: string;
    currency: FinanceCurrency;
    date: string;
    description: string;
    reference: string;
    paymentMethod: FinancePaymentMethod;
    attachmentUrl: string;
    attachmentName: string;
    attachmentMime: string;
    attachmentPath: string;
  }>({
    type: 'income',
    category: 'dizimo',
    amount: '',
    currency: 'MZN',
    date: new Date().toISOString().slice(0, 10),
    description: '',
    reference: '',
    paymentMethod: 'dinheiro',
    attachmentUrl: '',
    attachmentName: '',
    attachmentMime: '',
    attachmentPath: '',
  });
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [duplicateWarning, setDuplicateWarning] = useState<FinanceTransaction | null>(null);
  const [allowDuplicateOverride, setAllowDuplicateOverride] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Category Form
  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<FinanceType>('income');
  const [catColor, setCatColor] = useState('#047857');
  const [editingCat, setEditingCat] = useState<FinanceCategoryRecord | null>(null);

  // Summary Modal
  const [sumModalOpen, setSumModalOpen] = useState(false);
  const [sumForm, setSumForm] = useState({
    id: '',
    periodLabel: '',
    monthKey: new Date().toISOString().slice(0, 7),
    currency: 'MZN' as FinanceCurrency,
    goalAmount: '',
    goalLabel: '',
    notes: '',
    isPublished: true,
  });

  // Delete Confirm
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: 'tx' | 'sum' | 'cat';
    id: string;
    label: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  // Real-time Firestore subscriptions
  useEffect(() => {
    let loadedTx = false;
    let loadedSum = false;
    const markDone = () => {
      if (loadedTx && loadedSum) setLoading(false);
    };

    const unsubTx = subscribeToFinanceTransactions(
      (rows) => {
        setTransactions(rows);
        loadedTx = true;
        markDone();
      },
      () => {
        loadedTx = true;
        markDone();
        showToast(
          lang === 'en'
            ? 'Could not sync transactions right now.'
            : 'Não foi possível sincronizar as transacções.',
          'error'
        );
      },
      1000
    );

    const unsubSum = subscribeToFinanceSummaries(
      false,
      (rows) => {
        setSummaries(rows);
        loadedSum = true;
        markDone();
      },
      () => {
        loadedSum = true;
        markDone();
      },
      100
    );

    const unsubCat = subscribeToFinanceCategories(
      setCustomCategories,
      () => {
        // Built-in categories still remain available even if custom collection is empty/restricted
      }
    );

    return () => {
      unsubTx();
      unsubSum();
      unsubCat();
    };
  }, [lang, showToast]);

  const allCategories = useMemo(() => resolveCategoryList(customCategories), [customCategories]);

  const availableCategoriesForForm = useMemo(
    () => allCategories.filter((c) => c.type === txForm.type),
    [allCategories, txForm.type]
  );

  const dateRange = useMemo(
    () => getPresetDateRange(preset, customStart, customEnd),
    [preset, customStart, customEnd]
  );

  const rangeTransactions = useMemo(
    () => filterTransactionsByRange(transactions, currency, dateRange),
    [transactions, currency, dateRange]
  );

  const kpis = useMemo(
    () => computeFinanceKpis(transactions, currency, preset, customStart, customEnd),
    [transactions, currency, preset, customStart, customEnd]
  );

  const timeSeries = useMemo(
    () => buildTimeSeries(rangeTransactions, granularity, lang),
    [rangeTransactions, granularity, lang]
  );

  const incomeCategories = useMemo(
    () => buildCategoryBreakdown(rangeTransactions, 'income', customCategories),
    [rangeTransactions, customCategories]
  );

  const expenseCategories = useMemo(
    () => buildCategoryBreakdown(rangeTransactions, 'expense', customCategories),
    [rangeTransactions, customCategories]
  );

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rangeTransactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
      if (!q) return true;
      const catName = resolveCategoryMeta(tx.category, customCategories).name.toLowerCase();
      return (
        tx.description.toLowerCase().includes(q) ||
        (tx.reference || '').toLowerCase().includes(q) ||
        catName.includes(q) ||
        (tx.recordedByName || tx.recordedBy || '').toLowerCase().includes(q)
      );
    });
  }, [rangeTransactions, typeFilter, categoryFilter, search, customCategories]);

  const periodLabel = useMemo(() => {
    const map: Record<FinancePeriodPreset, string> = {
      all: lang === 'en' ? 'All Time' : 'Todo o Histórico',
      today: lang === 'en' ? 'Today' : 'Hoje',
      this_week: lang === 'en' ? 'This Week' : 'Esta Semana',
      this_month: lang === 'en' ? 'This Month' : 'Este Mês',
      prev_month: lang === 'en' ? 'Previous Month' : 'Mês Anterior',
      this_year: lang === 'en' ? 'This Year' : 'Este Ano',
      prev_year: lang === 'en' ? 'Previous Year' : 'Ano Anterior',
      custom: `${customStart || '—'} → ${customEnd || '—'}`,
    };
    return map[preset];
  }, [preset, customStart, customEnd, lang]);

  const openNewTx = (defaultType: FinanceType = 'income') => {
    const firstCat = allCategories.find((c) => c.type === defaultType);
    setEditingTx(null);
    setDuplicateWarning(null);
    setAllowDuplicateOverride(false);
    setTxForm({
      type: defaultType,
      category: firstCat?.id || (defaultType === 'income' ? 'dizimo' : 'despesa_operacional'),
      amount: '',
      currency,
      date: new Date().toISOString().slice(0, 10),
      description: '',
      reference: '',
      paymentMethod: 'dinheiro',
      attachmentUrl: '',
      attachmentName: '',
      attachmentMime: '',
      attachmentPath: '',
    });
    setTxModalOpen(true);
  };

  const openEditTx = (tx: FinanceTransaction) => {
    setEditingTx(tx);
    setDuplicateWarning(null);
    setAllowDuplicateOverride(false);
    setTxForm({
      type: tx.type,
      category: tx.category,
      amount: String(tx.amount),
      currency: tx.currency,
      date: tx.date,
      description: tx.description,
      reference: tx.reference || '',
      paymentMethod: tx.paymentMethod || 'dinheiro',
      attachmentUrl: tx.attachmentUrl || '',
      attachmentName: tx.attachmentName || '',
      attachmentMime: tx.attachmentMime || '',
      attachmentPath: tx.attachmentPath || '',
    });
    setTxModalOpen(true);
  };

  const handleAttachmentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    setUploadPct(0);
    try {
      const fileId = `fin_doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const res = await uploadToFirebaseStorage({
        file,
        folder: 'finance-docs',
        fileId,
        maxSizeBytes: 20 * 1024 * 1024,
        visibility: 'private',
        onProgress: setUploadPct,
      });
      setTxForm((prev) => ({
        ...prev,
        attachmentUrl: res.fileUrl,
        attachmentName: file.name,
        attachmentMime: res.mimeType,
        attachmentPath: res.storagePath,
      }));
      showToast(
        lang === 'en'
          ? 'Supporting document attached.'
          : 'Documento de suporte anexado com sucesso.'
      );
    } catch (err) {
      showToast(mapStorageServiceError(err, lang), 'error');
    } finally {
      setUploadingFile(false);
      setUploadPct(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveTx = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(txForm.amount.replace(',', '.'));
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      showToast(
        lang === 'en' ? 'Enter a valid amount greater than 0.' : 'Insira um valor válido maior que 0.',
        'error'
      );
      return;
    }
    if (!txForm.description.trim()) {
      showToast(
        lang === 'en' ? 'Enter a description.' : 'Insira uma descrição para o lançamento.',
        'error'
      );
      return;
    }

    const dup = findPotentialDuplicate(
      transactions,
      {
        type: txForm.type,
        date: txForm.date,
        currency: txForm.currency,
        amount: numericAmount,
        description: txForm.description,
      },
      editingTx?.id
    );
    if (dup && !allowDuplicateOverride) {
      setDuplicateWarning(dup);
      return;
    }

    setSaving(true);
    try {
      const dedupKey = buildDuplicateKey({
        type: txForm.type,
        date: txForm.date,
        currency: txForm.currency,
        amount: numericAmount,
        description: txForm.description,
      });
      const id = await saveFinanceTransaction(
        {
          type: txForm.type,
          category: txForm.category,
          amount: numericAmount,
          currency: txForm.currency,
          date: txForm.date,
          description: txForm.description.trim(),
          reference: txForm.reference.trim(),
          paymentMethod: txForm.paymentMethod,
          attachmentUrl: txForm.attachmentUrl || undefined,
          attachmentName: txForm.attachmentName || undefined,
          attachmentMime: txForm.attachmentMime || undefined,
          attachmentPath: txForm.attachmentPath || undefined,
          recordedByUid: user?.uid,
          recordedByName: user?.displayName || user?.email || 'Administrador',
          dedupKey,
        },
        editingTx?.id
      );

      await logActivity({
        action: editingTx ? 'update_finance_tx' : 'create_finance_tx',
        module: 'finance',
        targetType: 'finance_transactions',
        targetId: id,
        actorRole: adminRole || 'financial_admin',
        actorName: user?.displayName || user?.email || '',
        summary: `${editingTx ? 'Editou' : 'Registou'} ${txForm.type === 'income' ? 'receita' : 'despesa'}: ${txForm.description.trim()} (${formatMoneyMz(numericAmount, txForm.currency)})`,
        previousValue: editingTx
          ? `${editingTx.type} | ${editingTx.category} | ${editingTx.amount} ${editingTx.currency} | ${editingTx.description}`
          : undefined,
        newValue: `${txForm.type} | ${txForm.category} | ${numericAmount} ${txForm.currency} | ${txForm.description.trim()}`,
      });

      showToast(t('common.saved'));
      setTxModalOpen(false);
      setDuplicateWarning(null);
      setAllowDuplicateOverride(false);
    } catch {
      showToast(
        lang === 'en' ? 'Failed to save transaction.' : 'Erro ao guardar a transacção.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) {
      showToast(lang === 'en' ? 'Enter a category name.' : 'Indique o nome da categoria.', 'error');
      return;
    }
    setSaving(true);
    try {
      const id = await saveFinanceCategory(
        {
          name: catName.trim(),
          type: catType,
          color: catColor,
          isBuiltIn: false,
        },
        editingCat?.id
      );
      await logActivity({
        action: editingCat ? 'update_finance_category' : 'create_finance_category',
        module: 'finance',
        targetType: 'finance_categories',
        targetId: id,
        actorRole: adminRole || 'financial_admin',
        summary: `${editingCat ? 'Editou' : 'Criou'} categoria financeira "${catName.trim()}" (${catType === 'income' ? 'Receita' : 'Despesa'}).`,
        previousValue: editingCat ? `${editingCat.name} (${editingCat.type})` : undefined,
        newValue: `${catName.trim()} (${catType})`,
      });
      setCatName('');
      setEditingCat(null);
      showToast(t('common.saved'));
    } catch {
      showToast(
        lang === 'en' ? 'Failed to save category.' : 'Erro ao guardar categoria.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const openNewSummary = () => {
    const mk = new Date().toISOString().slice(0, 7);
    const label = new Date().toLocaleDateString(lang === 'en' ? 'en-US' : 'pt-PT', {
      month: 'long',
      year: 'numeric',
    });
    setSumForm({
      id: `sum_${mk}_${currency.toLowerCase()}`,
      periodLabel: label.charAt(0).toUpperCase() + label.slice(1),
      monthKey: mk,
      currency,
      goalAmount: '',
      goalLabel: '',
      notes: '',
      isPublished: true,
    });
    setSumModalOpen(true);
  };

  const handleSaveSummary = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const monthTxs = transactions.filter(
        (tx) => tx.monthKey === sumForm.monthKey && tx.currency === sumForm.currency
      );
      const totalIncome = monthTxs
        .filter((tx) => tx.type === 'income')
        .reduce((s, tx) => s + tx.amount, 0);
      const totalExpense = monthTxs
        .filter((tx) => tx.type === 'expense')
        .reduce((s, tx) => s + tx.amount, 0);
      const tithesTotal = monthTxs
        .filter((tx) => tx.category === 'dizimo')
        .reduce((s, tx) => s + tx.amount, 0);
      const offeringsTotal = monthTxs
        .filter((tx) => tx.category === 'oferta')
        .reduce((s, tx) => s + tx.amount, 0);
      const donationsTotal = monthTxs
        .filter((tx) => tx.category === 'doacao')
        .reduce((s, tx) => s + tx.amount, 0);

      await saveFinanceSummary({
        id: sumForm.id || `sum_${sumForm.monthKey}_${sumForm.currency.toLowerCase()}`,
        periodLabel: sumForm.periodLabel.trim() || sumForm.monthKey,
        monthKey: sumForm.monthKey,
        totalIncome,
        totalExpense,
        netBalance: totalIncome - totalExpense,
        tithesTotal,
        offeringsTotal,
        donationsTotal,
        currency: sumForm.currency,
        goalAmount: parseFloat(sumForm.goalAmount) || 0,
        goalLabel: sumForm.goalLabel.trim(),
        notes: sumForm.notes.trim(),
        isPublished: sumForm.isPublished,
      });

      await logActivity({
        action: 'publish_finance_summary',
        module: 'finance',
        targetType: 'finance_summaries',
        targetId: sumForm.id,
        actorRole: adminRole || 'financial_admin',
        summary: `Actualizou resumo financeiro "${sumForm.periodLabel}" (${sumForm.isPublished ? 'publicado' : 'rascunho'}).`,
      });
      showToast(t('common.saved'));
      setSumModalOpen(false);
    } catch {
      showToast(
        lang === 'en' ? 'Failed to save summary.' : 'Erro ao guardar resumo.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      if (deleteTarget.kind === 'tx') {
        await deleteFinanceTransaction(deleteTarget.id);
        await logActivity({
          action: 'delete_finance_tx',
          module: 'finance',
          targetType: 'finance_transactions',
          targetId: deleteTarget.id,
          actorRole: adminRole || 'financial_admin',
          summary: `Eliminou transacção: ${deleteTarget.label}`,
          previousValue: deleteTarget.label,
        });
      } else if (deleteTarget.kind === 'sum') {
        await deleteFinanceSummary(deleteTarget.id);
        await logActivity({
          action: 'delete_finance_summary',
          module: 'finance',
          targetType: 'finance_summaries',
          targetId: deleteTarget.id,
          actorRole: adminRole || 'financial_admin',
          summary: `Eliminou resumo financeiro: ${deleteTarget.label}`,
        });
      } else {
        await deleteFinanceCategory(deleteTarget.id);
        await logActivity({
          action: 'delete_finance_category',
          module: 'finance',
          targetType: 'finance_categories',
          targetId: deleteTarget.id,
          actorRole: adminRole || 'financial_admin',
          summary: `Eliminou categoria personalizada: ${deleteTarget.label}`,
        });
      }
      showToast(t('common.deleted'));
      setDeleteTarget(null);
    } catch {
      showToast(lang === 'en' ? 'Delete failed.' : 'Erro ao eliminar registo.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = (format: 'pdf' | 'xlsx' | 'csv', kind: FinanceReportKind) => {
    if (rangeTransactions.length === 0) {
      showToast(
        lang === 'en'
          ? 'No transactions to export for this period.'
          : 'Sem transacções para exportar neste período.',
        'error'
      );
      return;
    }
    const opts = {
      txs: rangeTransactions,
      currency,
      kind,
      customCategories,
      periodLabel,
      churchName: settings.churchName || 'Ministério Reavivamento, Cura e Libertação',
      lang,
    };
    if (format === 'pdf') exportFinancePdf(opts);
    else if (format === 'xlsx') exportFinanceExcel(opts);
    else exportFinanceCsv(opts);

    void logActivity({
      action: 'export_finance_report',
      module: 'finance',
      targetType: 'finance_reports',
      targetId: `${kind}_${format}`,
      actorRole: adminRole || 'financial_admin',
      summary: `Exportou relatório financeiro (${kind.toUpperCase()} / ${format.toUpperCase()} / ${currency}).`,
    });
    showToast(
      lang === 'en'
        ? `Report exported (${format.toUpperCase()}).`
        : `Relatório exportado em ${format.toUpperCase()}.`
    );
  };

  const renderGrowthBadge = (pct: number | null, invertGood = false) => {
    if (pct === null) {
      return (
        <span className="text-[10px] font-medium text-[#5E5649]">
          {lang === 'en' ? 'No prior baseline' : 'Sem base anterior'}
        </span>
      );
    }
    const positive = pct >= 0;
    const isGood = invertGood ? !positive : positive;
    return (
      <span
        className={`inline-flex items-center gap-0.5 text-[11px] font-semibold font-mono tabular-nums ${
          pct === 0 ? 'text-[#5E5649]' : isGood ? 'text-[#047857]' : 'text-[#BE123C]'
        }`}
      >
        {positive ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
        {pct > 0 ? `+${pct.toFixed(1)}%` : `${pct.toFixed(1)}%`}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="bg-white border border-[#E8E1D2] rounded-xl p-12 flex flex-col items-center gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-[#9A6F18]" />
        <p className="text-xs text-[#5E5649]">
          {lang === 'en' ? 'Loading real-time financial ledger...' : 'A carregar painel financeiro em tempo real...'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Header Toolbar */}
      <div className="bg-[#1F1B16] text-white rounded-xl p-3.5 sm:p-4 border border-[#9A6F18]/40 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-[#E5C675] text-[10.5px] font-bold uppercase tracking-[0.16em]">
              <Wallet className="w-3.5 h-3.5" />
              {lang === 'en' ? 'Real-Time Financial Control' : 'Gestão Financeira em Tempo Real'}
            </div>
            <h2 className="font-serif text-lg sm:text-xl font-semibold leading-tight">
              {lang === 'en' ? 'Ministry Treasury & Analytics' : 'Tesouraria e Análise Financeira'}
            </h2>
            <p className="text-[11.5px] text-[#E8E1D2]/80">
              {periodLabel} · {kpis.transactionCount}{' '}
              {lang === 'en' ? 'records' : 'lançamentos'} · {currency}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Currency toggle */}
            <div className="inline-flex bg-white/10 rounded-lg p-0.5 border border-white/15">
              {(['MZN', 'USD'] as FinanceCurrency[]).map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => setCurrency(cur)}
                  className={`px-2.5 py-1 rounded-md text-[11.5px] font-bold transition-colors ${
                    currency === cur ? 'bg-[#9A6F18] text-white' : 'text-[#E8E1D2] hover:text-white'
                  }`}
                >
                  {cur}
                </button>
              ))}
            </div>

            {canCreate && (
              <>
                <button
                  type="button"
                  onClick={() => openNewTx('income')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#047857] hover:bg-[#065F46] text-white text-[11.5px] font-semibold min-h-[34px]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {lang === 'en' ? 'Income' : 'Nova Receita'}
                </button>
                <button
                  type="button"
                  onClick={() => openNewTx('expense')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#BE123C] hover:bg-[#9F1239] text-white text-[11.5px] font-semibold min-h-[34px]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {lang === 'en' ? 'Expense' : 'Nova Despesa'}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => handleExport('pdf', 'summary')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#9A6F18] hover:bg-[#7F5A10] text-white text-[11.5px] font-semibold min-h-[34px]"
            >
              <Download className="w-3.5 h-3.5" />
              PDF
            </button>
          </div>
        </div>

        {/* Sub-navigation */}
        <div className="flex flex-wrap gap-1 mt-3 pt-2.5 border-t border-white/10">
          {(
            [
              { id: 'overview', labelPt: 'Visão Geral e Gráficos', labelEn: 'Overview & Charts', icon: BarChart3 },
              { id: 'transactions', labelPt: 'Transacções', labelEn: 'Transactions', icon: Wallet },
              { id: 'categories', labelPt: 'Categorias', labelEn: 'Categories', icon: Tag },
              { id: 'summaries', labelPt: 'Transparência (Membros)', labelEn: 'Member Summaries', icon: Eye },
              { id: 'reports', labelPt: 'Relatórios e Exportações', labelEn: 'Reports & Exports', icon: FileSpreadsheet },
            ] as Array<{ id: SubTab; labelPt: string; labelEn: string; icon: React.ComponentType<{ className?: string }> }>
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11.5px] font-semibold transition-colors ${
                  subTab === tab.id
                    ? 'bg-white text-[#1F1B16]'
                    : 'text-[#E8E1D2] hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {lang === 'en' ? tab.labelEn : tab.labelPt}
              </button>
            );
          })}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white border border-[#E8E1D2] rounded-xl p-2.5 flex flex-col xl:flex-row xl:items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-[#9A6F18] shrink-0" />
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value as FinancePeriodPreset)}
            className="text-xs font-semibold bg-[#FAF8F4] border border-[#E8E1D2] rounded-lg px-2.5 py-1.5 text-[#1F1B16]"
          >
            <option value="today">{lang === 'en' ? 'Today' : 'Hoje'}</option>
            <option value="this_week">{lang === 'en' ? 'This week' : 'Esta semana'}</option>
            <option value="this_month">{lang === 'en' ? 'This month' : 'Este mês'}</option>
            <option value="prev_month">{lang === 'en' ? 'Previous month' : 'Mês anterior'}</option>
            <option value="this_year">{lang === 'en' ? 'This year' : 'Este ano'}</option>
            <option value="prev_year">{lang === 'en' ? 'Previous year' : 'Ano anterior'}</option>
            <option value="all">{lang === 'en' ? 'All time' : 'Todo o histórico'}</option>
            <option value="custom">{lang === 'en' ? 'Custom range' : 'Intervalo personalizado'}</option>
          </select>

          {preset === 'custom' && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="text-xs border border-[#E8E1D2] rounded-lg px-2.5 py-1.5"
              />
              <span className="text-xs text-[#5E5649]">→</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="text-xs border border-[#E8E1D2] rounded-lg px-2.5 py-1.5"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Calendar className="w-4 h-4 text-[#5E5649] shrink-0" />
          <div className="inline-flex bg-[#FAF8F4] border border-[#E8E1D2] rounded-lg p-0.5">
            {(
              [
                { value: 'monthly', pt: 'Mensal', en: 'Monthly' },
                { value: 'quarterly', pt: 'Trimestral', en: 'Quarterly' },
                { value: 'yearly', pt: 'Anual', en: 'Yearly' },
              ] as Array<{ value: FinanceGranularity; pt: string; en: string }>
            ).map((g) => (
              <button
                key={g.value}
                type="button"
                onClick={() => setGranularity(g.value)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                  granularity === g.value
                    ? 'bg-[#9A6F18] text-white'
                    : 'text-[#5E5649] hover:text-[#1F1B16]'
                }`}
              >
                {lang === 'en' ? g.en : g.pt}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* OVERVIEW & CHARTS */}
      {subTab === 'overview' && (
        <div className="space-y-3">
          {/* 8 KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            <div className="bg-white border border-[#E5D4AC] rounded-xl p-3 shadow-xs">
              <div className="flex items-center justify-between gap-1">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#5E5649] truncate">
                  {lang === 'en' ? 'Total Balance' : 'Saldo Total'}
                </p>
                <Wallet className="w-3.5 h-3.5 text-[#9A6F18] shrink-0" />
              </div>
              <p
                className={`text-[15px] sm:text-lg font-bold font-mono tabular-nums mt-1 leading-tight truncate ${
                  kpis.totalBalance >= 0 ? 'text-[#1F1B16]' : 'text-[#BE123C]'
                }`}
              >
                {formatMoneyMz(kpis.totalBalance, currency)}
              </p>
              <div className="mt-0.5 flex items-center justify-between">
                <span className="text-[10px] text-[#5E5649] truncate">
                  {lang === 'en' ? 'Available balance' : 'Disponível'}: {formatMoneyMz(kpis.availableBalance, currency)}
                </span>
              </div>
            </div>

            <div className="bg-white border border-[#E8E1D2] rounded-xl p-3 shadow-xs">
              <div className="flex items-center justify-between gap-1">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#5E5649] truncate">
                  {lang === 'en' ? 'Total Income' : 'Total de Receitas'}
                </p>
                <TrendingUp className="w-3.5 h-3.5 text-[#047857] shrink-0" />
              </div>
              <p className="text-[15px] sm:text-lg font-bold font-mono tabular-nums text-[#047857] mt-1 leading-tight truncate">
                {formatMoneyMz(kpis.filteredIncome, currency)}
              </p>
              <div className="mt-0.5 flex items-center justify-between gap-1">
                <span className="text-[10px] text-[#5E5649] truncate">{periodLabel}</span>
                {renderGrowthBadge(kpis.incomeGrowthPct)}
              </div>
            </div>

            <div className="bg-white border border-[#E8E1D2] rounded-xl p-3 shadow-xs">
              <div className="flex items-center justify-between gap-1">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#5E5649] truncate">
                  {lang === 'en' ? 'Total Expenses' : 'Total de Despesas'}
                </p>
                <TrendingDown className="w-3.5 h-3.5 text-[#BE123C] shrink-0" />
              </div>
              <p className="text-[15px] sm:text-lg font-bold font-mono tabular-nums text-[#BE123C] mt-1 leading-tight truncate">
                {formatMoneyMz(kpis.filteredExpense, currency)}
              </p>
              <div className="mt-0.5 flex items-center justify-between gap-1">
                <span className="text-[10px] text-[#5E5649] truncate">{periodLabel}</span>
                {renderGrowthBadge(kpis.expenseGrowthPct, true)}
              </div>
            </div>

            <div className="bg-[#FAF8F4] border border-[#E8E1D2] rounded-xl p-3 shadow-xs">
              <div className="flex items-center justify-between gap-1">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#5E5649] truncate">
                  {lang === 'en' ? 'Period Net Result' : 'Resultado do Período'}
                </p>
                <BarChart3 className="w-3.5 h-3.5 text-[#9A6F18] shrink-0" />
              </div>
              <p
                className={`text-[15px] sm:text-lg font-bold font-mono tabular-nums mt-1 leading-tight truncate ${
                  kpis.filteredNet >= 0 ? 'text-[#047857]' : 'text-[#BE123C]'
                }`}
              >
                {formatMoneyMz(kpis.filteredNet, currency)}
              </p>
              <div className="mt-0.5 flex items-center justify-between gap-1">
                <span className="text-[10px] text-[#5E5649] truncate">
                  {lang === 'en' ? 'Growth vs prior' : 'Evolução'}
                </span>
                {renderGrowthBadge(kpis.balanceGrowthPct)}
              </div>
            </div>

            {/* Secondary Row: Monthly & Annual */}
            <div className="bg-white border border-[#E8E1D2] rounded-xl p-2.5 sm:p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#5E5649] truncate">
                {lang === 'en' ? 'Monthly Income' : 'Receitas do Mês'}
              </p>
              <p className="text-sm sm:text-[15px] font-bold font-mono tabular-nums text-[#047857] mt-0.5 truncate">
                {formatMoneyMz(kpis.monthlyIncome, currency)}
              </p>
            </div>
            <div className="bg-white border border-[#E8E1D2] rounded-xl p-2.5 sm:p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#5E5649] truncate">
                {lang === 'en' ? 'Monthly Expenses' : 'Despesas do Mês'}
              </p>
              <p className="text-sm sm:text-[15px] font-bold font-mono tabular-nums text-[#BE123C] mt-0.5 truncate">
                {formatMoneyMz(kpis.monthlyExpense, currency)}
              </p>
            </div>
            <div className="bg-white border border-[#E8E1D2] rounded-xl p-2.5 sm:p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#5E5649] truncate">
                {lang === 'en' ? 'Annual Performance' : 'Desempenho Anual'} ({new Date().getFullYear()})
              </p>
              <p
                className={`text-sm sm:text-[15px] font-bold font-mono tabular-nums mt-0.5 truncate ${
                  kpis.annualNet >= 0 ? 'text-[#047857]' : 'text-[#BE123C]'
                }`}
              >
                {formatMoneyMz(kpis.annualNet, currency)}
              </p>
            </div>
            <div className="bg-white border border-[#E8E1D2] rounded-xl p-2.5 sm:p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#5E5649] truncate">
                {lang === 'en' ? 'Annual Inflow / Outflow' : 'Entradas / Saídas Anuais'}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-[#1F1B16] mt-0.5 truncate">
                <span className="text-[#047857] font-semibold">+{formatMoneyMz(kpis.annualIncome, currency)}</span>
                <span className="mx-1 text-[#5E5649]">·</span>
                <span className="text-[#BE123C] font-semibold">-{formatMoneyMz(kpis.annualExpense, currency)}</span>
              </p>
            </div>
          </div>

          {/* Interactive Charts */}
          <FinanceChartsPanel
            currency={currency}
            timeSeries={timeSeries}
            incomeCategories={incomeCategories}
            expenseCategories={expenseCategories}
            totalIncome={kpis.filteredIncome}
            totalExpense={kpis.filteredExpense}
            lang={lang}
            onSelectCategory={(category, type) => {
              setTypeFilter(type);
              setCategoryFilter(category);
              setSubTab('transactions');
            }}
          />

          {/* Recent Financial Activity */}
          <div className="bg-white border border-[#E8E1D2] rounded-xl p-3.5 sm:p-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-serif text-base font-semibold text-[#1F1B16]">
                {lang === 'en' ? 'Recent Financial Activity' : 'Transacções Recentes'}
              </h3>
              <button
                type="button"
                onClick={() => setSubTab('transactions')}
                className="text-xs font-semibold text-[#9A6F18] hover:underline"
              >
                {lang === 'en' ? 'View all →' : 'Ver todas →'}
              </button>
            </div>

            {rangeTransactions.length === 0 ? (
              <p className="text-xs text-[#5E5649] py-4 text-center">
                {lang === 'en' ? 'No transactions registered yet.' : 'Nenhuma transacção registada neste período.'}
              </p>
            ) : (
              <div className="divide-y divide-[#E8E1D2]/70">
                {rangeTransactions.slice(0, 6).map((tx) => {
                  const meta = resolveCategoryMeta(tx.category, customCategories);
                  return (
                    <div key={tx.id} className="py-2 flex items-center justify-between gap-2.5">
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-medium text-[#1F1B16] truncate">{tx.description}</p>
                        <p className="text-[11px] text-[#5E5649] truncate">
                          {tx.date} · {meta.name} · {getPaymentMethodLabel(tx.paymentMethod, lang)} ·{' '}
                          {tx.recordedByName || tx.recordedBy}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-bold font-mono tabular-nums shrink-0 ${
                          tx.type === 'income' ? 'text-[#047857]' : 'text-[#BE123C]'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatMoneyMz(tx.amount, tx.currency)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TRANSACTIONS TAB */}
      {subTab === 'transactions' && (
        <div className="space-y-2.5">
          <div className="bg-white border border-[#E8E1D2] rounded-xl p-2.5 flex flex-col md:flex-row md:items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#5E5649] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  lang === 'en'
                    ? 'Search description, reference, category, admin...'
                    : 'Pesquisar descrição, referência, categoria, responsável...'
                }
                className="w-full pl-9 pr-3 py-2 text-xs border border-[#E8E1D2] rounded-lg bg-[#FAF8F4]"
              />
            </div>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | FinanceType)}
              className="text-xs border border-[#E8E1D2] rounded-lg px-3 py-2 bg-[#FAF8F4]"
            >
              <option value="all">{lang === 'en' ? 'All types' : 'Todos os tipos'}</option>
              <option value="income">{lang === 'en' ? 'Income only' : 'Apenas receitas'}</option>
              <option value="expense">{lang === 'en' ? 'Expenses only' : 'Apenas despesas'}</option>
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="text-xs border border-[#E8E1D2] rounded-lg px-3 py-2 bg-[#FAF8F4]"
            >
              <option value="all">{lang === 'en' ? 'All categories' : 'Todas as categorias'}</option>
              {allCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.type === 'income' ? 'R' : 'D'})
                </option>
              ))}
            </select>

            {(typeFilter !== 'all' || categoryFilter !== 'all' || search) && (
              <button
                type="button"
                onClick={() => {
                  setTypeFilter('all');
                  setCategoryFilter('all');
                  setSearch('');
                }}
                className="text-xs font-semibold text-[#9A6F18] px-2 py-2 hover:underline"
              >
                {lang === 'en' ? 'Clear' : 'Limpar'}
              </button>
            )}
          </div>

          <div className="bg-white border border-[#E8E1D2] rounded-xl overflow-hidden">
            {filteredTransactions.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#5E5649]">
                {lang === 'en' ? 'No transactions found.' : 'Nenhuma transacção encontrada com os filtros actuais.'}
              </div>
            ) : (
              <>
                {/* Desktop table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAF8F4] border-b border-[#E8E1D2] text-[#5E5649] uppercase tracking-wider text-[10px]">
                      <tr>
                        <th className="py-2 px-3">{lang === 'en' ? 'Date' : 'Data'}</th>
                        <th className="py-2 px-3">{lang === 'en' ? 'Category' : 'Categoria'}</th>
                        <th className="py-2 px-3">{lang === 'en' ? 'Description' : 'Descrição'}</th>
                        <th className="py-2 px-3">{lang === 'en' ? 'Method' : 'Método'}</th>
                        <th className="py-2 px-3">{lang === 'en' ? 'Admin' : 'Responsável'}</th>
                        <th className="py-2 px-3 text-right">{lang === 'en' ? 'Amount' : 'Valor'}</th>
                        <th className="py-2 px-3 text-right">{lang === 'en' ? 'Actions' : 'Acções'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8E1D2]/70">
                      {filteredTransactions.map((tx) => {
                        const meta = resolveCategoryMeta(tx.category, customCategories);
                        return (
                          <tr key={tx.id} className="hover:bg-[#FAF8F4]/70">
                            <td className="py-2 px-3 font-mono tabular-nums text-[#5E5649] whitespace-nowrap">
                              {tx.date}
                            </td>
                            <td className="py-2 px-3 whitespace-nowrap">
                              <span
                                className="inline-flex items-center gap-1.5 font-medium text-[#1F1B16]"
                              >
                                <span
                                  className="w-2 h-2 rounded-full"
                                  style={{ backgroundColor: meta.color }}
                                />
                                {meta.name}
                              </span>
                            </td>
                            <td className="py-2 px-3 max-w-[260px]">
                              <p className="font-medium text-[#1F1B16] truncate">{tx.description}</p>
                              <div className="flex items-center gap-2 mt-0.5 text-[10px] text-[#5E5649]">
                                {tx.reference && <span>Ref: {tx.reference}</span>}
                                {tx.attachmentUrl && (
                                  <a
                                    href={tx.attachmentUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-0.5 text-[#9A6F18] hover:underline font-semibold"
                                  >
                                    <Paperclip className="w-3 h-3" />
                                    {tx.attachmentName || (lang === 'en' ? 'Receipt' : 'Comprovativo')}
                                    <ExternalLink className="w-2.5 h-2.5" />
                                  </a>
                                )}
                              </div>
                            </td>
                            <td className="py-2 px-3 text-[#5E5649] whitespace-nowrap">
                              {getPaymentMethodLabel(tx.paymentMethod, lang)}
                            </td>
                            <td className="py-2 px-3 text-[#5E5649] truncate max-w-[140px]">
                              {tx.recordedByName || tx.recordedBy}
                            </td>
                            <td
                              className={`py-2 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                                tx.type === 'income' ? 'text-[#047857]' : 'text-[#BE123C]'
                              }`}
                            >
                              {tx.type === 'income' ? '+' : '-'}
                              {formatMoneyMz(tx.amount, tx.currency)}
                            </td>
                            <td className="py-2 px-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-0.5">
                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={() => openEditTx(tx)}
                                    className="p-1.5 rounded-lg hover:bg-[#FAF8F4] text-[#5E5649] hover:text-[#9A6F18]"
                                    aria-label={lang === 'en' ? 'Edit' : 'Editar'}
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {canDelete && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDeleteTarget({
                                        kind: 'tx',
                                        id: tx.id,
                                        label: `${tx.description} (${formatMoneyMz(tx.amount, tx.currency)})`,
                                      })
                                    }
                                    className="p-1.5 rounded-lg hover:bg-rose-50 text-[#5E5649] hover:text-[#BE123C]"
                                    aria-label={lang === 'en' ? 'Delete' : 'Eliminar'}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards */}
                <div className="md:hidden divide-y divide-[#E8E1D2]">
                  {filteredTransactions.map((tx) => {
                    const meta = resolveCategoryMeta(tx.category, customCategories);
                    return (
                      <div key={tx.id} className="p-3 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold text-[#1F1B16]">{tx.description}</p>
                            <p className="text-[11px] text-[#5E5649] mt-0.5">
                              {tx.date} · {meta.name} · {getPaymentMethodLabel(tx.paymentMethod, lang)}
                            </p>
                          </div>
                          <span
                            className={`text-sm font-bold font-mono tabular-nums shrink-0 ${
                              tx.type === 'income' ? 'text-[#047857]' : 'text-[#BE123C]'
                            }`}
                          >
                            {tx.type === 'income' ? '+' : '-'}
                            {formatMoneyMz(tx.amount, tx.currency)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-[#5E5649]">
                          <span className="truncate">{tx.recordedByName || tx.recordedBy}</span>
                          <div className="flex items-center gap-2">
                            {tx.attachmentUrl && (
                              <a
                                href={tx.attachmentUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[#9A6F18] font-semibold"
                              >
                                <Paperclip className="w-3 h-3" />
                                {lang === 'en' ? 'Doc' : 'Anexo'}
                              </a>
                            )}
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => openEditTx(tx)}
                                className="text-[#1F1B16] font-semibold"
                              >
                                {lang === 'en' ? 'Edit' : 'Editar'}
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteTarget({
                                    kind: 'tx',
                                    id: tx.id,
                                    label: `${tx.description} (${formatMoneyMz(tx.amount, tx.currency)})`,
                                  })
                                }
                                className="text-[#BE123C] font-semibold"
                              >
                                {lang === 'en' ? 'Delete' : 'Eliminar'}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* CUSTOM CATEGORIES TAB */}
      {subTab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {(canCreate || canEdit) && (
            <form
              onSubmit={handleSaveCategory}
              className="bg-white border border-[#E8E1D2] rounded-xl p-3.5 sm:p-4 space-y-3 h-fit"
            >
              <h3 className="font-serif text-base font-semibold text-[#1F1B16]">
                {editingCat
                  ? lang === 'en' ? 'Edit Category' : 'Editar Categoria'
                  : lang === 'en' ? 'New Custom Category' : 'Nova Categoria Personalizada'}
              </h3>
              <div>
                <label className="block text-[11.5px] font-semibold text-[#1F1B16] mb-1">
                  {lang === 'en' ? 'Category Name' : 'Nome da Categoria'}
                </label>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder={lang === 'en' ? 'e.g. Missions Fund' : 'ex. Fundo de Missões'}
                  className="w-full px-2.5 py-1.5 text-xs border border-[#E8E1D2] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-semibold text-[#1F1B16] mb-1">
                  {lang === 'en' ? 'Type' : 'Tipo'}
                </label>
                <select
                  value={catType}
                  onChange={(e) => setCatType(e.target.value as FinanceType)}
                  className="w-full px-2.5 py-1.5 text-xs border border-[#E8E1D2] rounded-lg bg-white"
                >
                  <option value="income">{lang === 'en' ? 'Income' : 'Receita'}</option>
                  <option value="expense">{lang === 'en' ? 'Expense' : 'Despesa'}</option>
                </select>
              </div>
              <div>
                <label className="block text-[11.5px] font-semibold text-[#1F1B16] mb-1">
                  {lang === 'en' ? 'Chart Color' : 'Cor nos Gráficos'}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORY_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setCatColor(hex)}
                      className={`w-6 h-6 rounded-full border-2 transition-transform ${
                        catColor === hex ? 'border-[#1F1B16] scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={hex}
                    />
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#9A6F18] hover:bg-[#7F5A10] text-white text-xs font-bold disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editingCat ? t('common.save') : (lang === 'en' ? 'Add Category' : 'Adicionar Categoria')}
                </button>
                {editingCat && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCat(null);
                      setCatName('');
                    }}
                    className="px-3 py-2 rounded-lg border border-[#E8E1D2] text-xs font-semibold text-[#5E5649]"
                  >
                    {t('common.cancel')}
                  </button>
                )}
              </div>
            </form>
          )}

          <div className={`${canCreate || canEdit ? 'lg:col-span-2' : 'lg:col-span-3'} bg-white border border-[#E8E1D2] rounded-xl p-3.5 sm:p-4 space-y-3`}>
            <h3 className="font-serif text-base font-semibold text-[#1F1B16]">
              {lang === 'en' ? 'Active Financial Categories' : 'Categorias Financeiras Activas'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
              {allCategories.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-[#E8E1D2] bg-[#FAF8F4]"
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: c.color || '#9A6F18' }}
                    />
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-semibold text-[#1F1B16] truncate">{c.name}</p>
                      <p className="text-[10px] uppercase tracking-wider text-[#5E5649]">
                        {c.type === 'income' ? (lang === 'en' ? 'Income' : 'Receita') : (lang === 'en' ? 'Expense' : 'Despesa')}
                        {c.isBuiltIn ? (lang === 'en' ? ' · Built-in' : ' · Padrão') : (lang === 'en' ? ' · Custom' : ' · Personalizada')}
                      </p>
                    </div>
                  </div>
                  {!c.isBuiltIn && (
                    <div className="flex items-center gap-1 shrink-0">
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCat(c);
                            setCatName(c.name);
                            setCatType(c.type);
                            setCatColor(c.color || '#9A6F18');
                          }}
                          className="p-1.5 rounded hover:bg-white text-[#5E5649] hover:text-[#9A6F18]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({ kind: 'cat', id: c.id, label: c.name })
                          }
                          className="p-1.5 rounded hover:bg-rose-50 text-[#5E5649] hover:text-[#BE123C]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MEMBER TRANSPARENCY SUMMARIES TAB */}
      {subTab === 'summaries' && (
        <div className="space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white border border-[#E8E1D2] rounded-xl p-3.5">
            <div>
              <h3 className="font-serif text-base font-semibold text-[#1F1B16]">
                {lang === 'en' ? 'Published Member Transparency Summaries' : 'Resumos Publicados para Membros'}
              </h3>
              <p className="text-[11.5px] text-[#5E5649]">
                {lang === 'en'
                  ? 'Detailed visibility switches for members are managed exclusively by the Super Administrator in the Owner Control Center.'
                  : 'As 11 permissões de visibilidade financeira dos membros são controladas exclusivamente pelo Super Administrador no Centro do Proprietário.'}
              </p>
            </div>
            {(canCreate || canManage) && (
              <button
                type="button"
                onClick={openNewSummary}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#9A6F18] hover:bg-[#7F5A10] text-white text-xs font-bold shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                {lang === 'en' ? 'Publish Monthly Summary' : 'Publicar Resumo Mensal'}
              </button>
            )}
          </div>

          {summaries.length === 0 ? (
            <div className="bg-white border border-[#E8E1D2] rounded-xl p-8 text-center text-xs text-[#5E5649]">
              {lang === 'en' ? 'No summaries created yet.' : 'Ainda não existem resumos publicados.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
              {summaries.map((s) => (
                <div key={s.id} className="bg-white border border-[#E8E1D2] rounded-xl p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2 border-b border-[#E8E1D2] pb-2">
                    <div>
                      <h4 className="font-serif text-base font-semibold text-[#1F1B16] leading-tight">
                        {s.periodLabel}
                      </h4>
                      <p className="text-[11px] font-mono text-[#5E5649]">
                        {s.monthKey} · {s.currency}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-[10.5px] font-bold uppercase ${
                        s.isPublished ? 'text-[#047857]' : 'text-[#5E5649]'
                      }`}
                    >
                      {s.isPublished ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      {s.isPublished ? (lang === 'en' ? 'Published' : 'Publicado') : (lang === 'en' ? 'Draft' : 'Rascunho')}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-xs">
                    <div className="bg-[#FAF8F4] rounded-lg p-2">
                      <span className="text-[10px] text-[#5E5649] block">{lang === 'en' ? 'Income' : 'Receitas'}</span>
                      <span className="font-mono font-bold text-[#047857] text-[11.5px]">{formatMoneyMz(s.totalIncome, s.currency)}</span>
                    </div>
                    <div className="bg-[#FAF8F4] rounded-lg p-2">
                      <span className="text-[10px] text-[#5E5649] block">{lang === 'en' ? 'Expenses' : 'Despesas'}</span>
                      <span className="font-mono font-bold text-[#BE123C] text-[11.5px]">{formatMoneyMz(s.totalExpense, s.currency)}</span>
                    </div>
                    <div className="bg-[#1F1B16] rounded-lg p-2 text-white">
                      <span className="text-[10px] text-[#E8E1D2] block">{lang === 'en' ? 'Balance' : 'Saldo'}</span>
                      <span className="font-mono font-bold text-[#E5C675] text-[11.5px]">{formatMoneyMz(s.netBalance, s.currency)}</span>
                    </div>
                  </div>
                  {canDelete && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({ kind: 'sum', id: s.id, label: s.periodLabel })
                        }
                        className="text-[11.5px] text-[#BE123C] font-semibold hover:underline"
                      >
                        {lang === 'en' ? 'Remove summary' : 'Eliminar resumo'}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* REPORTS & EXPORTS TAB */}
      {subTab === 'reports' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {(
            [
              { kind: 'summary', titlePt: 'Resumo Executivo', titleEn: 'Executive Summary', descPt: 'KPIs, evolução, categorias e lançamentos.', descEn: 'KPIs, timeline, categories, and entries.' },
              { kind: 'monthly', titlePt: 'Relatório Mensal', titleEn: 'Monthly Report', descPt: 'Agrupamento mensal detalhado.', descEn: 'Detailed monthly breakdown.' },
              { kind: 'annual', titlePt: 'Relatório Anual', titleEn: 'Annual Report', descPt: 'Desempenho anual consolidado.', descEn: 'Consolidated annual performance.' },
              { kind: 'income', titlePt: 'Relatório de Receitas', titleEn: 'Income Report', descPt: 'Todas as entradas do período.', descEn: 'All inflows for the selected period.' },
              { kind: 'expense', titlePt: 'Relatório de Despesas', titleEn: 'Expense Report', descPt: 'Todas as saídas do período.', descEn: 'All outflows for the selected period.' },
              { kind: 'category', titlePt: 'Relatório por Categorias', titleEn: 'Category Report', descPt: 'Percentagens e totais por categoria.', descEn: 'Percentages and totals per category.' },
            ] as Array<{ kind: FinanceReportKind; titlePt: string; titleEn: string; descPt: string; descEn: string }>
          ).map((rep) => (
            <div key={rep.kind} className="bg-white border border-[#E8E1D2] rounded-xl p-3.5 sm:p-4 flex flex-col justify-between gap-3">
              <div>
                <h4 className="font-serif text-base font-semibold text-[#1F1B16]">
                  {lang === 'en' ? rep.titleEn : rep.titlePt}
                </h4>
                <p className="text-[11.5px] text-[#5E5649] mt-0.5">
                  {lang === 'en' ? rep.descEn : rep.descPt}
                </p>
                <p className="text-[10.5px] font-mono text-[#9A6F18] mt-1.5">
                  {periodLabel} · {currency}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => handleExport('pdf', rep.kind)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1F1B16] hover:bg-[#352E25] text-white text-[11.5px] font-semibold"
                >
                  <FileText className="w-3.5 h-3.5" />
                  PDF
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('xlsx', rep.kind)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#047857] hover:bg-[#065F46] text-white text-[11.5px] font-semibold"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Excel (.xlsx)
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('csv', rep.kind)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E8E1D2] hover:border-[#9A6F18] text-[#1F1B16] text-[11.5px] font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TRANSACTION MODAL */}
      {txModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-lg w-full shadow-xl border border-[#E8E1D2] my-auto">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#E8E1D2]">
              <h3 className="font-serif text-lg font-semibold text-[#1F1B16]">
                {editingTx
                  ? lang === 'en' ? 'Edit Transaction' : 'Editar Transacção'
                  : txForm.type === 'income'
                    ? lang === 'en' ? 'Register Income' : 'Registar Nova Receita'
                    : lang === 'en' ? 'Register Expense' : 'Registar Nova Despesa'}
              </h3>
              <button
                type="button"
                onClick={() => setTxModalOpen(false)}
                className="p-1 rounded-lg hover:bg-[#FAF8F4] text-[#5E5649]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTx} className="p-4 space-y-2.5">
              {duplicateWarning && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 space-y-2">
                  <div className="flex items-start gap-2 text-amber-900">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <div className="text-xs">
                      <p className="font-bold">
                        {lang === 'en'
                          ? 'Possible duplicate transaction detected!'
                          : 'Possível transacção duplicada detectada!'}
                      </p>
                      <p className="mt-0.5">
                        {duplicateWarning.date} · {duplicateWarning.description} ·{' '}
                        {formatMoneyMz(duplicateWarning.amount, duplicateWarning.currency)}
                      </p>
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-amber-900 font-medium">
                    <input
                      type="checkbox"
                      checked={allowDuplicateOverride}
                      onChange={(e) => setAllowDuplicateOverride(e.target.checked)}
                    />
                    {lang === 'en'
                      ? 'Confirm this is a separate valid entry'
                      : 'Confirmo que se trata de um lançamento distinto e válido'}
                  </label>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                    {lang === 'en' ? 'Type' : 'Tipo'}
                  </label>
                  <select
                    value={txForm.type}
                    onChange={(e) => {
                      const nextType = e.target.value as FinanceType;
                      const first = allCategories.find((c) => c.type === nextType);
                      setTxForm((prev) => ({
                        ...prev,
                        type: nextType,
                        category: first?.id || (nextType === 'income' ? 'dizimo' : 'despesa_operacional'),
                      }));
                    }}
                    className="w-full px-3 py-2 text-sm border border-[#E8E1D2] rounded-lg bg-white"
                  >
                    <option value="income">{lang === 'en' ? 'Income' : 'Receita'}</option>
                    <option value="expense">{lang === 'en' ? 'Expense' : 'Despesa'}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                    {lang === 'en' ? 'Category' : 'Categoria'}
                  </label>
                  <select
                    value={txForm.category}
                    onChange={(e) => setTxForm((prev) => ({ ...prev, category: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E8E1D2] rounded-lg bg-white"
                  >
                    {availableCategoriesForForm.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                    {lang === 'en' ? 'Amount' : 'Valor'}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={txForm.amount}
                    onChange={(e) => {
                      setTxForm((prev) => ({ ...prev, amount: e.target.value }));
                      setDuplicateWarning(null);
                    }}
                    placeholder="0.00"
                    className="w-full px-3 py-2 text-sm border border-[#E8E1D2] rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                    {lang === 'en' ? 'Currency' : 'Moeda'}
                  </label>
                  <select
                    value={txForm.currency}
                    onChange={(e) =>
                      setTxForm((prev) => ({ ...prev, currency: e.target.value as FinanceCurrency }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E8E1D2] rounded-lg bg-white"
                  >
                    <option value="MZN">MZN</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                    {lang === 'en' ? 'Date' : 'Data'}
                  </label>
                  <input
                    type="date"
                    required
                    value={txForm.date}
                    onChange={(e) => {
                      setTxForm((prev) => ({ ...prev, date: e.target.value }));
                      setDuplicateWarning(null);
                    }}
                    className="w-full px-3 py-2 text-sm border border-[#E8E1D2] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                    {lang === 'en' ? 'Payment Method' : 'Método de Pagamento'}
                  </label>
                  <select
                    value={txForm.paymentMethod}
                    onChange={(e) =>
                      setTxForm((prev) => ({
                        ...prev,
                        paymentMethod: e.target.value as FinancePaymentMethod,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E8E1D2] rounded-lg bg-white"
                  >
                    {PAYMENT_METHOD_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {lang === 'en' ? m.labelEn : m.labelPt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                  {lang === 'en' ? 'Description' : 'Descrição'}
                </label>
                <input
                  type="text"
                  required
                  value={txForm.description}
                  onChange={(e) => {
                    setTxForm((prev) => ({ ...prev, description: e.target.value }));
                    setDuplicateWarning(null);
                  }}
                  placeholder={lang === 'en' ? 'e.g. Sunday worship offering' : 'ex. Oferta do culto de domingo'}
                  className="w-full px-3 py-2 text-sm border border-[#E8E1D2] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                  {lang === 'en' ? 'Reference / Receipt No. (optional)' : 'Referência / N.º Recibo (opcional)'}
                </label>
                <input
                  type="text"
                  value={txForm.reference}
                  onChange={(e) => setTxForm((prev) => ({ ...prev, reference: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#E8E1D2] rounded-lg"
                />
              </div>

              {/* Supporting Document Upload */}
              <div className="bg-[#FAF8F4] border border-dashed border-[#9A6F18]/50 rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#1F1B16] flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5 text-[#9A6F18]" />
                    {lang === 'en' ? 'Supporting Document (max 20 MB)' : 'Comprovativo / Documento (máx. 20 MB)'}
                  </span>
                  <button
                    type="button"
                    disabled={uploadingFile}
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs font-semibold text-[#9A6F18] hover:underline disabled:opacity-50"
                  >
                    {uploadingFile
                      ? `${uploadPct}%`
                      : txForm.attachmentUrl
                        ? (lang === 'en' ? 'Replace file' : 'Substituir')
                        : (lang === 'en' ? 'Attach file' : 'Anexar ficheiro')}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt"
                    className="hidden"
                    onChange={handleAttachmentUpload}
                  />
                </div>
                {txForm.attachmentName && (
                  <div className="flex items-center justify-between text-xs text-[#5E5649]">
                    <span className="truncate">{txForm.attachmentName}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setTxForm((prev) => ({
                          ...prev,
                          attachmentUrl: '',
                          attachmentName: '',
                          attachmentMime: '',
                          attachmentPath: '',
                        }))
                      }
                      className="text-[#BE123C] font-semibold ml-2 shrink-0"
                    >
                      {lang === 'en' ? 'Remove' : 'Remover'}
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTxModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#E8E1D2] text-xs font-semibold text-[#5E5649]"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingFile || (Boolean(duplicateWarning) && !allowDuplicateOverride)}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#9A6F18] hover:bg-[#7F5A10] text-white text-xs font-bold disabled:opacity-50"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editingTx ? t('common.save') : (lang === 'en' ? 'Save Transaction' : 'Registar Transacção')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SUMMARY MODAL */}
      {sumModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3">
          <div className="bg-white rounded-xl max-w-md w-full shadow-xl border border-[#E8E1D2]">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#E8E1D2]">
              <h3 className="font-serif text-lg font-semibold text-[#1F1B16]">
                {lang === 'en' ? 'Publish Financial Summary' : 'Publicar Resumo Financeiro'}
              </h3>
              <button
                type="button"
                onClick={() => setSumModalOpen(false)}
                className="p-1 rounded-lg hover:bg-[#FAF8F4] text-[#5E5649]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveSummary} className="p-4 space-y-2.5">
              <div>
                <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                  {lang === 'en' ? 'Period Label' : 'Título do Período'}
                </label>
                <input
                  type="text"
                  required
                  value={sumForm.periodLabel}
                  onChange={(e) => setSumForm((p) => ({ ...p, periodLabel: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#E8E1D2] rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                    {lang === 'en' ? 'Month' : 'Mês'}
                  </label>
                  <input
                    type="month"
                    required
                    value={sumForm.monthKey}
                    onChange={(e) =>
                      setSumForm((p) => ({
                        ...p,
                        monthKey: e.target.value,
                        id: `sum_${e.target.value}_${p.currency.toLowerCase()}`,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E8E1D2] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                    {lang === 'en' ? 'Currency' : 'Moeda'}
                  </label>
                  <select
                    value={sumForm.currency}
                    onChange={(e) =>
                      setSumForm((p) => ({
                        ...p,
                        currency: e.target.value as FinanceCurrency,
                        id: `sum_${p.monthKey}_${e.target.value.toLowerCase()}`,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E8E1D2] rounded-lg bg-white"
                  >
                    <option value="MZN">MZN</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                    {lang === 'en' ? 'Goal Label (optional)' : 'Nome da Meta (opcional)'}
                  </label>
                  <input
                    type="text"
                    value={sumForm.goalLabel}
                    onChange={(e) => setSumForm((p) => ({ ...p, goalLabel: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E8E1D2] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                    {lang === 'en' ? 'Goal Amount' : 'Valor da Meta'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={sumForm.goalAmount}
                    onChange={(e) => setSumForm((p) => ({ ...p, goalAmount: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E8E1D2] rounded-lg font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                  {lang === 'en' ? 'Notes (optional)' : 'Notas (opcional)'}
                </label>
                <textarea
                  rows={2}
                  value={sumForm.notes}
                  onChange={(e) => setSumForm((p) => ({ ...p, notes: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#E8E1D2] rounded-lg"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-[#1F1B16]">
                <input
                  type="checkbox"
                  checked={sumForm.isPublished}
                  onChange={(e) => setSumForm((p) => ({ ...p, isPublished: e.target.checked }))}
                />
                {lang === 'en' ? 'Publish to member area immediately' : 'Publicar imediatamente na Área dos Membros'}
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSumModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#E8E1D2] text-xs font-semibold text-[#5E5649]"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-[#9A6F18] hover:bg-[#7F5A10] text-white text-xs font-bold disabled:opacity-50"
                >
                  {t('common.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRM MODAL */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3">
          <div className="bg-white rounded-xl max-w-sm w-full p-4 space-y-3 border border-[#E8E1D2] shadow-xl">
            <h4 className="font-serif text-base font-semibold text-[#1F1B16]">
              {lang === 'en' ? 'Confirm Removal' : 'Confirmar Eliminação'}
            </h4>
            <p className="text-xs text-[#5E5649]">
              {lang === 'en'
                ? `Are you sure you want to permanently remove "${deleteTarget.label}"?`
                : `Tem a certeza que deseja eliminar permanentemente "${deleteTarget.label}"?`}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#E8E1D2] text-xs font-semibold text-[#5E5649]"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={confirmDelete}
                className="px-4 py-2 rounded-lg bg-[#BE123C] hover:bg-[#9F1239] text-white text-xs font-bold disabled:opacity-50"
              >
                {lang === 'en' ? 'Delete' : 'Eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
