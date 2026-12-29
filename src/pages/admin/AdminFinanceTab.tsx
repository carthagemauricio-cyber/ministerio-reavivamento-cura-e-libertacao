import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  CheckCircle2,
  Edit3,
  Globe,
  Plus,
  ShieldCheck,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  deleteFinanceTransaction,
  subscribeToFinanceSummaries,
  subscribeToFinanceTransactions,
  logActivity,
  saveFinanceSummary,
  saveFinanceTransaction,
} from '../../services/firestoreService';
import type {
  FinanceCategory,
  FinanceCurrency,
  FinanceSummary,
  FinanceTransaction,
  FinanceType,
} from '../../types/church';

const INCOME_CATEGORIES: FinanceCategory[] = ['dizimo', 'oferta', 'doacao', 'outra_receita'];
const EXPENSE_CATEGORIES: FinanceCategory[] = [
  'despesa_operacional',
  'accao_social',
  'construcao',
  'outra_despesa',
];

function formatMoney(amount: number, currency: FinanceCurrency): string {
  return `${amount.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}

export function AdminFinanceTab() {
  const { adminRole } = useAuth();
  const { t, lang, translateFinanceCategory } = useLanguage();
  const [txs, setTxs] = useState<FinanceTransaction[]>([]);
  const [summaries, setSummaries] = useState<FinanceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [currencyFilter, setCurrencyFilter] = useState<FinanceCurrency>('MZN');
  const [monthFilter, setMonthFilter] = useState<string>('all');

  const [txModal, setTxModal] = useState(false);
  const [editing, setEditing] = useState<FinanceTransaction | null>(null);
  const [txType, setTxType] = useState<FinanceType>('income');
  const [txCategory, setTxCategory] = useState<FinanceCategory>('dizimo');
  const [txAmount, setTxAmount] = useState('');
  const [txCurrency, setTxCurrency] = useState<FinanceCurrency>('MZN');
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [txDescription, setTxDescription] = useState('');
  const [txRef, setTxRef] = useState('');
  const [saving, setSaving] = useState(false);

  const [pubModal, setPubModal] = useState(false);
  const [pubLabel, setPubLabel] = useState('');
  const [pubGoalAmount, setPubGoalAmount] = useState('');
  const [pubGoalLabel, setPubGoalLabel] = useState('');
  const [pubNotes, setPubNotes] = useState('');

  useEffect(() => {
    setLoading(true);
    setError(null);
    let txReady = false;
    let sumReady = false;
    const done = () => {
      if (txReady && sumReady) setLoading(false);
    };
    const handleErr = () => {
      setError(
        lang === 'en'
          ? 'Could not load financial records. Only authorized Financial Administrators can access this module.'
          : 'Não foi possível carregar os registos financeiros. Apenas administradores financeiros autorizados têm acesso.'
      );
      setLoading(false);
    };
    const unsubTx = subscribeToFinanceTransactions((list) => {
      setTxs(list);
      txReady = true;
      done();
    }, handleErr);
    const unsubSum = subscribeToFinanceSummaries(
      false,
      (list) => {
        setSummaries(list);
        sumReady = true;
        done();
      },
      handleErr
    );
    return () => {
      unsubTx();
      unsubSum();
    };
  }, [lang]);

  const load = useCallback(async () => {
    // Synchronized in real time via Firestore listeners
  }, []);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    txs.filter((tx) => tx.currency === currencyFilter).forEach((tx) => set.add(tx.monthKey));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [txs, currencyFilter]);

  const scoped = useMemo(() => {
    return txs.filter(
      (tx) =>
        tx.currency === currencyFilter &&
        (monthFilter === 'all' || tx.monthKey === monthFilter)
    );
  }, [txs, currencyFilter, monthFilter]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    let tithes = 0;
    let offerings = 0;
    let donations = 0;
    const byCategory: Record<string, number> = {};

    scoped.forEach((tx) => {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
      if (tx.category === 'dizimo') tithes += tx.amount;
      if (tx.category === 'oferta') offerings += tx.amount;
      if (tx.category === 'doacao') donations += tx.amount;
      byCategory[tx.category] = (byCategory[tx.category] || 0) + tx.amount;
    });

    return { income, expense, net: income - expense, tithes, offerings, donations, byCategory };
  }, [scoped]);

  const monthlySeries = useMemo(() => {
    const map = new Map<string, { month: string; income: number; expense: number }>();
    txs
      .filter((tx) => tx.currency === currencyFilter)
      .forEach((tx) => {
        const entry = map.get(tx.monthKey) || { month: tx.monthKey, income: 0, expense: 0 };
        if (tx.type === 'income') entry.income += tx.amount;
        else entry.expense += tx.amount;
        map.set(tx.monthKey, entry);
      });
    return Array.from(map.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-6);
  }, [txs, currencyFilter]);

  const maxSeriesValue = Math.max(
    1,
    ...monthlySeries.flatMap((m) => [m.income, m.expense])
  );

  const openAddTx = () => {
    setEditing(null);
    setTxType('income');
    setTxCategory('dizimo');
    setTxAmount('');
    setTxCurrency(currencyFilter);
    setTxDate(new Date().toISOString().slice(0, 10));
    setTxDescription('');
    setTxRef('');
    setTxModal(true);
  };

  const openEditTx = (tx: FinanceTransaction) => {
    setEditing(tx);
    setTxType(tx.type);
    setTxCategory(tx.category);
    setTxAmount(String(tx.amount));
    setTxCurrency(tx.currency);
    setTxDate(tx.date);
    setTxDescription(tx.description);
    setTxRef(tx.reference || '');
    setTxModal(true);
  };

  const handleSaveTx = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(txAmount.replace(',', '.'));
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError(lang === 'en' ? 'Enter a valid amount greater than zero.' : 'Introduza um valor válido superior a zero.');
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const id = await saveFinanceTransaction(
        {
          type: txType,
          category: txCategory,
          amount: numericAmount,
          currency: txCurrency,
          date: txDate,
          description: txDescription,
          reference: txRef,
        },
        editing?.id
      );
      await logActivity({
        action: editing ? 'finance_tx_updated' : 'finance_tx_created',
        targetType: 'finance',
        targetId: id,
        actorRole: adminRole || 'financial_admin',
        summary: `${txType === 'income' ? 'Receita' : 'Despesa'} ${formatMoney(numericAmount, txCurrency)} (${txCategory})`,
      });
      setTxModal(false);
      setNotice(t('common.savedSuccess'));
      await load();
    } catch {
      setError(t('common.errorGeneric'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTx = async (tx: FinanceTransaction) => {
    try {
      await deleteFinanceTransaction(tx.id);
      await logActivity({
        action: 'finance_tx_deleted',
        targetType: 'finance',
        targetId: tx.id,
        actorRole: adminRole || 'financial_admin',
        summary: `Eliminou lançamento ${formatMoney(tx.amount, tx.currency)}`,
      });
      await load();
    } catch {
      setError(t('common.errorGeneric'));
    }
  };

  const openPublishModal = () => {
    const label =
      monthFilter === 'all'
        ? `${lang === 'en' ? 'Overall Summary' : 'Resumo Geral'} (${currencyFilter})`
        : `${monthFilter} (${currencyFilter})`;
    setPubLabel(label);
    setPubGoalAmount('');
    setPubGoalLabel('');
    setPubNotes('');
    setPubModal(true);
  };

  const handlePublishSummary = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const key = monthFilter === 'all' ? `geral_${currencyFilter}` : `${monthFilter}_${currencyFilter}`;
      await saveFinanceSummary({
        id: key.replace(/[^a-zA-Z0-9_-]/g, '_'),
        periodLabel: pubLabel,
        monthKey: monthFilter === 'all' ? 'geral' : monthFilter,
        totalIncome: totals.income,
        totalExpense: totals.expense,
        netBalance: totals.net,
        tithesTotal: totals.tithes,
        offeringsTotal: totals.offerings,
        donationsTotal: totals.donations,
        currency: currencyFilter,
        goalAmount: Number(pubGoalAmount.replace(',', '.')) || 0,
        goalLabel: pubGoalLabel,
        notes: pubNotes,
        isPublished: true,
      });
      await logActivity({
        action: 'finance_summary_published',
        targetType: 'finance_summary',
        targetId: key,
        actorRole: adminRole || 'financial_admin',
        summary: `Publicou resumo financeiro: ${pubLabel}`,
      });
      setPubModal(false);
      setNotice(t('finance.summaryPublished'));
      await load();
    } catch {
      setError(t('common.errorGeneric'));
    } finally {
      setSaving(false);
    }
  };

  const publishedForCurrency = summaries.filter((s) => s.currency === currencyFilter && s.isPublished);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-church-gold mb-1">
            <ShieldCheck className="w-4 h-4" />
            {lang === 'en' ? 'Protected Financial Area' : 'Área Financeira Protegida'}
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-church-brown">
            {t('finance.title')}
          </h2>
          <p className="text-sm text-church-muted mt-1">{t('finance.subtitle')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={openPublishModal}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-church-brown/25 bg-white text-church-brown text-sm font-medium hover:bg-church-cream"
          >
            <Globe className="w-4 h-4" />
            {t('finance.publishSummary')}
          </button>
          <button
            onClick={openAddTx}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-church-gold text-white text-sm font-medium hover:bg-church-gold-dark"
          >
            <Plus className="w-4 h-4" />
            {t('finance.addTx')}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center bg-white border border-church-beige rounded-xl p-4">
        <select
          value={currencyFilter}
          onChange={(e) => {
            setCurrencyFilter(e.target.value as FinanceCurrency);
            setMonthFilter('all');
          }}
          className="min-h-[44px] px-3 rounded-lg border border-church-beige text-sm bg-white"
        >
          <option value="MZN">MZN (Meticais)</option>
          <option value="USD">USD (Dólares)</option>
        </select>
        <select
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
          className="min-h-[44px] px-3 rounded-lg border border-church-beige text-sm bg-white"
        >
          <option value="all">{lang === 'en' ? 'All Months' : 'Todos os Meses'}</option>
          {availableMonths.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <span className="text-xs text-church-muted ml-auto">
          {publishedForCurrency.length}{' '}
          {lang === 'en' ? 'published member summaries' : 'resumos publicados no portal'}
        </span>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {notice}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        <div className="bg-white border border-church-beige rounded-xl p-4 xl:col-span-2">
          <p className="text-xs uppercase tracking-wider text-church-muted flex items-center gap-1.5">
            <Wallet className="w-3.5 h-3.5 text-church-brown" />
            {t('finance.netBalance')}
          </p>
          <p
            className={`text-2xl font-semibold mt-1 ${
              totals.net >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatMoney(totals.net, currencyFilter)}
          </p>
        </div>
        <div className="bg-white border border-church-beige rounded-xl p-4">
          <p className="text-xs uppercase tracking-wider text-church-muted flex items-center gap-1">
            <ArrowUpCircle className="w-3.5 h-3.5 text-emerald-600" />
            {t('finance.totalIncome')}
          </p>
          <p className="text-lg font-semibold text-emerald-700 mt-1">
            {formatMoney(totals.income, currencyFilter)}
          </p>
        </div>
        <div className="bg-white border border-church-beige rounded-xl p-4">
          <p className="text-xs uppercase tracking-wider text-church-muted flex items-center gap-1">
            <ArrowDownCircle className="w-3.5 h-3.5 text-rose-600" />
            {t('finance.totalExpense')}
          </p>
          <p className="text-lg font-semibold text-rose-700 mt-1">
            {formatMoney(totals.expense, currencyFilter)}
          </p>
        </div>
        <div className="bg-white border border-church-beige rounded-xl p-4">
          <p className="text-xs uppercase tracking-wider text-church-muted">
            {t('finance.tithes')}
          </p>
          <p className="text-lg font-semibold text-church-brown mt-1">
            {formatMoney(totals.tithes, currencyFilter)}
          </p>
        </div>
        <div className="bg-white border border-church-beige rounded-xl p-4">
          <p className="text-xs uppercase tracking-wider text-church-muted">
            {t('finance.offerings')}
          </p>
          <p className="text-lg font-semibold text-church-brown mt-1">
            {formatMoney(totals.offerings, currencyFilter)}
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-church-beige rounded-xl p-5">
          <h3 className="font-serif text-lg font-semibold text-church-brown mb-4">
            {t('finance.monthlyChart')}
          </h3>
          {monthlySeries.length === 0 ? (
            <p className="text-sm text-church-muted">{t('common.noResults')}</p>
          ) : (
            <div className="space-y-3">
              {monthlySeries.map((m) => (
                <div key={m.month} className="space-y-1">
                  <div className="flex justify-between text-xs text-church-muted">
                    <span className="font-medium text-church-ink">{m.month}</span>
                    <span>
                      +{m.income.toLocaleString('pt-PT')} / -{m.expense.toLocaleString('pt-PT')}{' '}
                      {currencyFilter}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full"
                        style={{ width: `${Math.min(100, (m.income / maxSeriesValue) * 100)}%` }}
                      />
                    </div>
                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-sky-800/80 rounded-full"
                        style={{ width: `${Math.min(100, (m.expense / maxSeriesValue) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
              <div className="flex items-center gap-4 text-xs text-church-muted pt-2">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-2 rounded bg-emerald-600" />
                  {t('finance.income')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-2 rounded bg-sky-800/80" />
                  {t('finance.expense')}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="bg-white border border-church-beige rounded-xl p-5">
          <h3 className="font-serif text-lg font-semibold text-church-brown mb-4">
            {t('finance.breakdown')}
          </h3>
          {Object.keys(totals.byCategory).length === 0 ? (
            <p className="text-sm text-church-muted">{t('common.noResults')}</p>
          ) : (
            <div className="space-y-3">
              {Object.entries(totals.byCategory)
                .sort((a, b) => b[1] - a[1])
                .map(([cat, val]) => {
                  const base = Math.max(1, totals.income + totals.expense);
                  const pct = Math.round((val / base) * 100);
                  const isInc = INCOME_CATEGORIES.includes(cat as FinanceCategory);
                  return (
                    <div key={cat} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-church-ink">
                          {translateFinanceCategory(cat)}
                        </span>
                        <span className="text-church-muted">
                          {formatMoney(val, currencyFilter)} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${isInc ? 'bg-church-gold' : 'bg-church-brown'}`}
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      </div>

      {/* Transaction History */}
      <div className="bg-white border border-church-beige rounded-xl overflow-hidden">
        <div className="p-4 border-b border-church-beige">
          <h3 className="font-serif text-lg font-semibold text-church-brown">
            {t('finance.history')}
          </h3>
        </div>
        {loading ? (
          <div className="p-8 text-center text-sm text-church-muted">{t('common.loading')}</div>
        ) : scoped.length === 0 ? (
          <div className="p-8 text-center text-sm text-church-muted">{t('common.noResults')}</div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-church-cream/80 text-xs uppercase tracking-wider text-church-brown border-b border-church-beige">
                  <tr>
                    <th className="px-4 py-3">{t('common.date')}</th>
                    <th className="px-4 py-3">{t('common.category')}</th>
                    <th className="px-4 py-3">{t('common.description')}</th>
                    <th className="px-4 py-3">{t('finance.reference')}</th>
                    <th className="px-4 py-3 text-right">{t('finance.amount')}</th>
                    <th className="px-4 py-3 text-right">{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-church-beige/60">
                  {scoped.map((tx) => (
                    <tr key={tx.id} className="hover:bg-church-cream/40">
                      <td className="px-4 py-3 text-church-muted whitespace-nowrap">{tx.date}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded ${
                            tx.type === 'income'
                              ? 'bg-emerald-50 text-emerald-800'
                              : 'bg-sky-50 text-sky-900'
                          }`}
                        >
                          {translateFinanceCategory(tx.category)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-church-ink">{tx.description}</td>
                      <td className="px-4 py-3 text-church-muted">{tx.reference || '—'}</td>
                      <td
                        className={`px-4 py-3 text-right font-semibold whitespace-nowrap ${
                          tx.type === 'income' ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatMoney(tx.amount, tx.currency)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1">
                          <button
                            onClick={() => openEditTx(tx)}
                            className="p-2 rounded-lg text-church-brown hover:bg-church-cream"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => void handleDeleteTx(tx)}
                            className="p-2 rounded-lg text-rose-700 hover:bg-rose-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-church-beige">
              {scoped.map((tx) => (
                <div key={tx.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs text-church-muted">
                        {tx.date} · {translateFinanceCategory(tx.category)}
                      </p>
                      <p className="text-sm font-medium text-church-ink mt-0.5">{tx.description}</p>
                    </div>
                    <p
                      className={`text-sm font-semibold whitespace-nowrap ${
                        tx.type === 'income' ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatMoney(tx.amount, tx.currency)}
                    </p>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => openEditTx(tx)}
                      className="min-h-[40px] px-3 rounded-lg border border-church-beige text-xs text-church-brown"
                    >
                      {t('common.edit')}
                    </button>
                    <button
                      onClick={() => void handleDeleteTx(tx)}
                      className="min-h-[40px] px-3 rounded-lg border border-rose-200 text-xs text-rose-700"
                    >
                      {t('common.delete')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Add/Edit Transaction Modal */}
      {txModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto border border-church-beige shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b border-church-beige">
              <h3 className="font-serif text-xl font-semibold text-church-brown">
                {editing ? t('common.edit') : t('finance.addTx')}
              </h3>
              <button onClick={() => setTxModal(false)} className="p-2 text-church-muted">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveTx} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setTxType('income');
                    setTxCategory('dizimo');
                  }}
                  className={`min-h-[44px] rounded-lg border text-sm font-medium ${
                    txType === 'income'
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'border-church-beige text-church-brown'
                  }`}
                >
                  {t('finance.income')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTxType('expense');
                    setTxCategory('despesa_operacional');
                  }}
                  className={`min-h-[44px] rounded-lg border text-sm font-medium ${
                    txType === 'expense'
                      ? 'bg-church-brown text-white border-church-brown'
                      : 'border-church-beige text-church-brown'
                  }`}
                >
                  {t('finance.expense')}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-church-brown mb-1">
                    {t('common.category')}
                  </label>
                  <select
                    value={txCategory}
                    onChange={(e) => setTxCategory(e.target.value as FinanceCategory)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-church-beige text-sm bg-white"
                  >
                    {(txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                      <option key={c} value={c}>
                        {translateFinanceCategory(c)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-church-brown mb-1">
                    {t('common.date')}
                  </label>
                  <input
                    type="date"
                    required
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-church-beige text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-church-brown mb-1">
                    {t('finance.amount')}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-church-beige text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-church-brown mb-1">
                    {t('finance.currency')}
                  </label>
                  <select
                    value={txCurrency}
                    onChange={(e) => setTxCurrency(e.target.value as FinanceCurrency)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-church-beige text-sm bg-white"
                  >
                    <option value="MZN">MZN</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-church-brown mb-1">
                  {t('common.description')}
                </label>
                <input
                  type="text"
                  required
                  value={txDescription}
                  onChange={(e) => setTxDescription(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-church-beige text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-church-brown mb-1">
                  {t('finance.reference')}
                </label>
                <input
                  type="text"
                  value={txRef}
                  onChange={(e) => setTxRef(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-church-beige text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-church-beige">
                <button
                  type="button"
                  onClick={() => setTxModal(false)}
                  className="min-h-[44px] px-4 rounded-lg border border-church-beige text-sm"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-5 rounded-lg bg-church-gold text-white text-sm font-medium disabled:opacity-60"
                >
                  {saving ? t('common.saving') : t('common.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Publish Summary Modal */}
      {pubModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg border border-church-beige shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b border-church-beige">
              <h3 className="font-serif text-xl font-semibold text-church-brown">
                {t('finance.publishSummary')}
              </h3>
              <button onClick={() => setPubModal(false)} className="p-2 text-church-muted">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handlePublishSummary} className="p-5 space-y-4">
              <p className="text-xs text-church-muted bg-church-cream p-3 rounded-lg">
                {lang === 'en'
                  ? 'Only aggregate totals will be visible to signed-in members. Individual transactions and member names stay strictly private.'
                  : 'Apenas os totais agregados ficarão visíveis aos membros autenticados. As transacções individuais e nomes permanecem estritamente privados.'}
              </p>
              <div>
                <label className="block text-xs font-medium text-church-brown mb-1">
                  {t('common.title')}
                </label>
                <input
                  type="text"
                  required
                  value={pubLabel}
                  onChange={(e) => setPubLabel(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-church-beige text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-church-brown mb-1">
                    {t('finance.goalLabel')}
                  </label>
                  <input
                    type="text"
                    value={pubGoalLabel}
                    onChange={(e) => setPubGoalLabel(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-church-beige text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-church-brown mb-1">
                    {t('finance.goalAmount')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={pubGoalAmount}
                    onChange={(e) => setPubGoalAmount(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-church-beige text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-church-brown mb-1">
                  {t('common.notes')}
                </label>
                <textarea
                  rows={3}
                  value={pubNotes}
                  onChange={(e) => setPubNotes(e.target.value)}
                  className="w-full p-3 rounded-lg border border-church-beige text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-church-beige">
                <button
                  type="button"
                  onClick={() => setPubModal(false)}
                  className="min-h-[44px] px-4 rounded-lg border border-church-beige text-sm"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-5 rounded-lg bg-church-gold text-white text-sm font-medium disabled:opacity-60"
                >
                  {saving ? t('common.saving') : t('common.publish')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
