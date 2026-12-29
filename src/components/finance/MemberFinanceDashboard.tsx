import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  ExternalLink,
  EyeOff,
  Loader2,
  Paperclip,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  subscribeToFinanceCategories,
  subscribeToFinanceSummaries,
  subscribeToFinanceTransactions,
  subscribeToFinanceVisibilityDoc,
} from '../../services/firestoreService';
import type {
  FinanceCategoryRecord,
  FinanceCurrency,
  FinanceSummary,
  FinanceTransaction,
  FinanceVisibilitySettings,
} from '../../types/church';
import {
  buildCategoryBreakdown,
  buildTimeSeries,
  computeFinanceKpis,
  filterTransactionsByRange,
  formatMoneyMz,
  getPresetDateRange,
  resolveCategoryMeta,
} from '../../utils/financeAnalytics';
import { getPaymentMethodLabel, mergeFinanceVisibility } from '../../utils/permissions';
import { FinanceChartsPanel } from './FinanceChartsPanel';

interface MemberFinanceDashboardProps {
  fallbackSummaries?: FinanceSummary[];
}

export function MemberFinanceDashboard({ fallbackSummaries = [] }: MemberFinanceDashboardProps) {
  const { user } = useAuth();
  const { lang, t } = useLanguage();

  const [globalVis, setGlobalVis] = useState<Partial<FinanceVisibilitySettings> | null>(null);
  const [memberVis, setMemberVis] = useState<Partial<FinanceVisibilitySettings> | null>(null);
  const [visLoaded, setVisLoaded] = useState(false);

  const [currency, setCurrency] = useState<FinanceCurrency>('MZN');
  const [summaries, setSummaries] = useState<FinanceSummary[]>(fallbackSummaries);
  const [transactions, setTransactions] = useState<FinanceTransaction[]>([]);
  const [customCategories, setCustomCategories] = useState<FinanceCategoryRecord[]>([]);

  // Real-time visibility policy listeners
  useEffect(() => {
    let defaultDone = false;
    let userDone = !user?.uid;
    const checkDone = () => {
      if (defaultDone && userDone) setVisLoaded(true);
    };

    const unsubDefault = subscribeToFinanceVisibilityDoc(
      'default',
      (data) => {
        setGlobalVis(data);
        defaultDone = true;
        checkDone();
      },
      () => {
        defaultDone = true;
        checkDone();
      }
    );

    let unsubUser: (() => void) | undefined;
    if (user?.uid) {
      unsubUser = subscribeToFinanceVisibilityDoc(
        user.uid,
        (data) => {
          setMemberVis(data);
          userDone = true;
          checkDone();
        },
        () => {
          userDone = true;
          checkDone();
        }
      );
    }

    return () => {
      unsubDefault();
      unsubUser?.();
    };
  }, [user?.uid]);

  const effectiveVis = useMemo(
    () => mergeFinanceVisibility(globalVis, memberVis),
    [globalVis, memberVis]
  );

  const needsTransactions =
    effectiveVis.viewTotalBalance ||
    effectiveVis.viewTotalIncome ||
    effectiveVis.viewTotalExpenses ||
    effectiveVis.viewMonthlyReports ||
    effectiveVis.viewAnnualReports ||
    effectiveVis.viewCharts ||
    effectiveVis.viewIncomeCategories ||
    effectiveVis.viewExpenseCategories ||
    effectiveVis.viewTransactions;

  const needsCategories =
    effectiveVis.viewIncomeCategories ||
    effectiveVis.viewExpenseCategories ||
    effectiveVis.viewTransactions ||
    effectiveVis.viewCharts;

  // Conditional Firestore listeners based strictly on granted permissions
  useEffect(() => {
    if (!visLoaded) return;
    const unsubs: Array<() => void> = [];

    if (effectiveVis.viewSummaries) {
      unsubs.push(subscribeToFinanceSummaries(true, setSummaries, () => {}, 50));
    } else {
      setSummaries([]);
    }

    if (needsTransactions) {
      unsubs.push(
        subscribeToFinanceTransactions(setTransactions, () => setTransactions([]), 500)
      );
    } else {
      setTransactions([]);
    }

    if (needsCategories) {
      unsubs.push(
        subscribeToFinanceCategories(setCustomCategories, () => setCustomCategories([]))
      );
    } else {
      setCustomCategories([]);
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [visLoaded, effectiveVis.viewSummaries, needsTransactions, needsCategories]);

  const yearRange = useMemo(() => getPresetDateRange('this_year'), []);
  const yearTxs = useMemo(
    () => filterTransactionsByRange(transactions, currency, yearRange),
    [transactions, currency, yearRange]
  );
  const kpis = useMemo(
    () => computeFinanceKpis(transactions, currency, 'this_year'),
    [transactions, currency]
  );
  const timeSeries = useMemo(() => buildTimeSeries(yearTxs, 'monthly', lang), [yearTxs, lang]);
  const incomeCategories = useMemo(
    () => buildCategoryBreakdown(yearTxs, 'income', customCategories),
    [yearTxs, customCategories]
  );
  const expenseCategories = useMemo(
    () => buildCategoryBreakdown(yearTxs, 'expense', customCategories),
    [yearTxs, customCategories]
  );

  const hasAnySection =
    effectiveVis.viewTotalBalance ||
    effectiveVis.viewTotalIncome ||
    effectiveVis.viewTotalExpenses ||
    effectiveVis.viewMonthlyReports ||
    effectiveVis.viewAnnualReports ||
    effectiveVis.viewCharts ||
    effectiveVis.viewIncomeCategories ||
    effectiveVis.viewExpenseCategories ||
    effectiveVis.viewTransactions ||
    effectiveVis.viewSummaries;

  if (!visLoaded) {
    return (
      <div className="bg-white border border-[#E8E1D2] rounded-xl p-10 flex items-center justify-center gap-2 text-xs text-[#5E5649]">
        <Loader2 className="w-4 h-4 animate-spin text-[#9A6F18]" />
        {lang === 'en' ? 'Checking financial visibility permissions...' : 'A verificar permissões de visibilidade financeira...'}
      </div>
    );
  }

  if (!hasAnySection) {
    return (
      <div className="bg-white border border-[#E8E1D2] rounded-xl p-10 text-center space-y-2">
        <EyeOff className="w-8 h-8 text-[#9A6F18]/70 mx-auto" />
        <p className="text-sm font-semibold text-[#1F1B16]">
          {lang === 'en'
            ? 'Financial details are currently restricted'
            : 'Os dados financeiros estão actualmente restritos'}
        </p>
        <p className="text-xs text-[#5E5649]">
          {lang === 'en'
            ? 'The Super Administrator controls which financial sections are visible in your member portal.'
            : 'O Super Administrador controla quais secções financeiras estão visíveis na Área dos Membros.'}
        </p>
      </div>
    );
  }

  const displaySummaries = effectiveVis.viewSummaries ? summaries : [];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[#5E5649]">{t('portal.financeDisclaimer')}</p>
        {needsTransactions && (
          <div className="inline-flex bg-white border border-[#E8E1D2] rounded-lg p-0.5">
            {(['MZN', 'USD'] as FinanceCurrency[]).map((cur) => (
              <button
                key={cur}
                type="button"
                onClick={() => setCurrency(cur)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${
                  currency === cur ? 'bg-[#1F1B16] text-white' : 'text-[#5E5649]'
                }`}
              >
                {cur}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Authorized KPI Cards */}
      {(effectiveVis.viewTotalBalance ||
        effectiveVis.viewTotalIncome ||
        effectiveVis.viewTotalExpenses ||
        effectiveVis.viewMonthlyReports ||
        effectiveVis.viewAnnualReports) && (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5">
          {effectiveVis.viewTotalBalance && (
            <div className="bg-[#1F1B16] text-white border border-[#9A6F18]/50 rounded-xl p-3">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#E8E1D2]">
                  {lang === 'en' ? 'Total Balance' : 'Saldo Total'}
                </span>
                <Wallet className="w-3.5 h-3.5 text-[#E5C675]" />
              </div>
              <p className="text-base sm:text-lg font-bold font-mono tabular-nums text-[#E5C675] mt-1">
                {formatMoneyMz(kpis.totalBalance, currency)}
              </p>
            </div>
          )}

          {effectiveVis.viewTotalIncome && (
            <div className="bg-white border border-[#E8E1D2] rounded-xl p-3">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#5E5649]">
                  {lang === 'en' ? 'Total Income' : 'Total de Receitas'}
                </span>
                <TrendingUp className="w-3.5 h-3.5 text-[#047857]" />
              </div>
              <p className="text-base sm:text-lg font-bold font-mono tabular-nums text-[#047857] mt-1">
                {formatMoneyMz(kpis.totalIncome, currency)}
              </p>
            </div>
          )}

          {effectiveVis.viewTotalExpenses && (
            <div className="bg-white border border-[#E8E1D2] rounded-xl p-3">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#5E5649]">
                  {lang === 'en' ? 'Total Expenses' : 'Total de Despesas'}
                </span>
                <TrendingDown className="w-3.5 h-3.5 text-[#BE123C]" />
              </div>
              <p className="text-base sm:text-lg font-bold font-mono tabular-nums text-[#BE123C] mt-1">
                {formatMoneyMz(kpis.totalExpense, currency)}
              </p>
            </div>
          )}

          {effectiveVis.viewMonthlyReports && (
            <div className="bg-white border border-[#E8E1D2] rounded-xl p-3 space-y-0.5">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#5E5649]">
                {lang === 'en' ? 'This Month' : 'Resumo Deste Mês'}
              </span>
              <div className="text-xs font-mono tabular-nums space-y-0.5 pt-1">
                {effectiveVis.viewTotalIncome && (
                  <p className="text-[#047857]">
                    {lang === 'en' ? 'Income' : 'Receitas'}: {formatMoneyMz(kpis.monthlyIncome, currency)}
                  </p>
                )}
                {effectiveVis.viewTotalExpenses && (
                  <p className="text-[#BE123C]">
                    {lang === 'en' ? 'Expenses' : 'Despesas'}: {formatMoneyMz(kpis.monthlyExpense, currency)}
                  </p>
                )}
                <p className="font-bold text-[#1F1B16]">
                  {lang === 'en' ? 'Net' : 'Resultado'}: {formatMoneyMz(kpis.monthlyNet, currency)}
                </p>
              </div>
            </div>
          )}

          {effectiveVis.viewAnnualReports && (
            <div className="bg-white border border-[#E8E1D2] rounded-xl p-3 space-y-0.5 col-span-2 lg:col-span-1">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#5E5649]">
                  {lang === 'en' ? `Annual Performance (${new Date().getFullYear()})` : `Desempenho Anual (${new Date().getFullYear()})`}
                </span>
                <BarChart3 className="w-3.5 h-3.5 text-[#9A6F18]" />
              </div>
              <div className="text-xs font-mono tabular-nums space-y-0.5 pt-1">
                {effectiveVis.viewTotalIncome && (
                  <p className="text-[#047857]">
                    {lang === 'en' ? 'Income' : 'Receitas'}: {formatMoneyMz(kpis.annualIncome, currency)}
                  </p>
                )}
                {effectiveVis.viewTotalExpenses && (
                  <p className="text-[#BE123C]">
                    {lang === 'en' ? 'Expenses' : 'Despesas'}: {formatMoneyMz(kpis.annualExpense, currency)}
                  </p>
                )}
                <p className="font-bold text-[#1F1B16]">
                  {lang === 'en' ? 'Net' : 'Resultado'}: {formatMoneyMz(kpis.annualNet, currency)}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Interactive Charts (strictly gated by viewCharts) */}
      {effectiveVis.viewCharts && (
        <FinanceChartsPanel
          currency={currency}
          timeSeries={timeSeries}
          incomeCategories={effectiveVis.viewIncomeCategories ? incomeCategories : []}
          expenseCategories={effectiveVis.viewExpenseCategories ? expenseCategories : []}
          totalIncome={effectiveVis.viewTotalIncome ? kpis.filteredIncome : 0}
          totalExpense={effectiveVis.viewTotalExpenses ? kpis.filteredExpense : 0}
          lang={lang}
          showEvolution={effectiveVis.viewMonthlyReports || effectiveVis.viewAnnualReports || effectiveVis.viewTotalBalance}
          showIncomeCategories={effectiveVis.viewIncomeCategories}
          showExpenseCategories={effectiveVis.viewExpenseCategories}
          showAllocation={effectiveVis.viewTotalIncome && effectiveVis.viewTotalExpenses}
        />
      )}

      {/* Standalone category breakdowns if charts are off but categories are on */}
      {!effectiveVis.viewCharts &&
        (effectiveVis.viewIncomeCategories || effectiveVis.viewExpenseCategories) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {effectiveVis.viewIncomeCategories && incomeCategories.length > 0 && (
              <div className="bg-white border border-[#E8E1D2] rounded-xl p-4 space-y-2">
                <h4 className="text-sm font-semibold text-[#1F1B16]">
                  {lang === 'en' ? 'Income Categories' : 'Categorias de Receitas'}
                </h4>
                {incomeCategories.map((c) => (
                  <div key={c.category} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                      {c.name}
                    </span>
                    <span className="font-mono tabular-nums text-[#047857]">
                      {formatMoneyMz(c.value, currency)} ({c.percent.toFixed(1)}%)
                    </span>
                  </div>
                ))}
              </div>
            )}
            {effectiveVis.viewExpenseCategories && expenseCategories.length > 0 && (
              <div className="bg-white border border-[#E8E1D2] rounded-xl p-4 space-y-2">
                <h4 className="text-sm font-semibold text-[#1F1B16]">
                  {lang === 'en' ? 'Expense Categories' : 'Categorias de Despesas'}
                </h4>
                {expenseCategories.map((c) => (
                  <div key={c.category} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                      {c.name}
                    </span>
                    <span className="font-mono tabular-nums text-[#BE123C]">
                      {formatMoneyMz(c.value, currency)} ({c.percent.toFixed(1)}%)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      {/* Published Summaries */}
      {effectiveVis.viewSummaries && (
        <div className="space-y-2">
          {displaySummaries.length === 0 ? (
            <div className="bg-white border border-[#E8E1D2] rounded-xl p-6 text-center text-xs text-[#5E5649]">
              {t('portal.financeEmpty')}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {displaySummaries.map((summary) => {
                const goalPct =
                  summary.goalAmount && summary.goalAmount > 0
                    ? Math.min(100, Math.round((summary.totalIncome / summary.goalAmount) * 100))
                    : null;
                return (
                  <article
                    key={summary.id}
                    className="bg-white border border-[#E8E1D2] rounded-xl p-3.5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2 border-b border-[#E8E1D2] pb-2">
                      <div>
                        <h3 className="font-serif text-lg font-semibold text-[#1F1B16] leading-tight">
                          {summary.periodLabel}
                        </h3>
                        <p className="text-[11px] text-[#5E5649] font-mono tabular-nums">
                          {summary.monthKey} · {summary.currency}
                        </p>
                      </div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A6F18]">
                        {t('common.published')}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div className="bg-[#FAF8F4] rounded-lg p-2.5 border border-[#E8E1D2]">
                        <p className="text-[10px] uppercase tracking-wider text-[#5E5649] font-semibold">
                          {t('finance.totalIncome')}
                        </p>
                        <p className="text-xs sm:text-sm font-bold text-[#047857] tabular-nums mt-0.5 font-mono">
                          {formatMoneyMz(summary.totalIncome, summary.currency)}
                        </p>
                      </div>
                      <div className="bg-[#FAF8F4] rounded-lg p-2.5 border border-[#E8E1D2]">
                        <p className="text-[10px] uppercase tracking-wider text-[#5E5649] font-semibold">
                          {t('finance.totalExpense')}
                        </p>
                        <p className="text-xs sm:text-sm font-bold text-[#BE123C] tabular-nums mt-0.5 font-mono">
                          {formatMoneyMz(summary.totalExpense, summary.currency)}
                        </p>
                      </div>
                      <div className="bg-[#1F1B16] text-white rounded-lg p-2.5">
                        <p className="text-[10px] uppercase tracking-wider text-[#E8E1D2] font-semibold">
                          {t('finance.netBalance')}
                        </p>
                        <p className="text-xs sm:text-sm font-bold text-[#E5C675] tabular-nums mt-0.5 font-mono">
                          {formatMoneyMz(summary.netBalance, summary.currency)}
                        </p>
                      </div>
                    </div>

                    {goalPct !== null && (
                      <div className="space-y-1 pt-2 border-t border-[#E8E1D2]">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#1F1B16]">
                            {summary.goalLabel || t('finance.goalLabel')}
                          </span>
                          <span className="font-mono font-bold text-[#9A6F18] tabular-nums">
                            {goalPct}%
                          </span>
                        </div>
                        <div className="w-full h-2 bg-[#E8E1D2] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#9A6F18] rounded-full"
                            style={{ width: `${goalPct}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Transactions Table (strictly gated by viewTransactions) */}
      {effectiveVis.viewTransactions && (
        <div className="bg-white border border-[#E8E1D2] rounded-xl overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-[#E8E1D2] bg-[#FAF8F4]">
            <h4 className="font-serif text-sm sm:text-base font-semibold text-[#1F1B16]">
              {lang === 'en' ? 'Recent Transactions' : 'Transacções Financeiras'} ({currency})
            </h4>
          </div>
          {yearTxs.length === 0 ? (
            <p className="p-5 text-center text-xs text-[#5E5649]">
              {lang === 'en' ? 'No transactions registered.' : 'Sem transacções registadas neste período.'}
            </p>
          ) : (
            <div className="divide-y divide-[#E8E1D2]/70">
              {yearTxs.slice(0, 50).map((tx) => {
                const meta = resolveCategoryMeta(tx.category, customCategories);
                return (
                  <div
                    key={tx.id}
                    className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#1F1B16] truncate">{tx.description}</p>
                      <p className="text-[11px] text-[#5E5649]">
                        {tx.date} · {meta.name} · {getPaymentMethodLabel(tx.paymentMethod, lang)}
                      </p>
                      {effectiveVis.viewDocuments && tx.attachmentUrl && (
                        <a
                          href={tx.attachmentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#9A6F18] font-semibold mt-1 hover:underline"
                        >
                          <Paperclip className="w-3 h-3" />
                          {tx.attachmentName || (lang === 'en' ? 'Supporting document' : 'Ver comprovativo')}
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                    </div>
                    <span
                      className={`font-mono font-bold tabular-nums shrink-0 ${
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
      )}
    </div>
  );
}
