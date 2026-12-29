import type {
  FinanceCategoryRecord,
  FinanceCurrency,
  FinanceTransaction,
  FinanceType,
} from '../types/church';
import { BUILT_IN_FINANCE_CATEGORIES } from './permissions';

export type FinancePeriodPreset =
  | 'all'
  | 'today'
  | 'this_week'
  | 'this_month'
  | 'prev_month'
  | 'this_year'
  | 'prev_year'
  | 'custom';

export type FinanceGranularity = 'monthly' | 'quarterly' | 'yearly';

export interface DateRange {
  start: string | null; // YYYY-MM-DD
  end: string | null; // YYYY-MM-DD
}

export interface FinanceKpis {
  totalIncome: number;
  totalExpense: number;
  totalBalance: number;
  availableBalance: number;
  monthlyIncome: number;
  monthlyExpense: number;
  monthlyNet: number;
  annualIncome: number;
  annualExpense: number;
  annualNet: number;
  filteredIncome: number;
  filteredExpense: number;
  filteredNet: number;
  transactionCount: number;
  incomeGrowthPct: number | null;
  expenseGrowthPct: number | null;
  balanceGrowthPct: number | null;
}

export interface TimeSeriesPoint {
  key: string;
  label: string;
  income: number;
  expense: number;
  net: number;
  cumulativeBalance: number;
  count: number;
}

export interface CategoryBreakdownPoint {
  category: string;
  name: string;
  value: number;
  percent: number;
  count: number;
  color: string;
}

const FALLBACK_COLORS = [
  '#9A6F18',
  '#047857',
  '#0D9488',
  '#2563EB',
  '#7C3AED',
  '#D97706',
  '#BE123C',
  '#475569',
];

const PT_MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getPresetDateRange(
  preset: FinancePeriodPreset,
  customStart?: string,
  customEnd?: string,
  now = new Date()
): DateRange {
  const y = now.getFullYear();
  const m = now.getMonth();

  switch (preset) {
    case 'today': {
      const today = toIsoDate(now);
      return { start: today, end: today };
    }
    case 'this_week': {
      const dayOfWeek = now.getDay();
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const monday = new Date(y, m, now.getDate() + diffToMonday);
      const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
      return { start: toIsoDate(monday), end: toIsoDate(sunday) };
    }
    case 'this_month': {
      const start = new Date(y, m, 1);
      const end = new Date(y, m + 1, 0);
      return { start: toIsoDate(start), end: toIsoDate(end) };
    }
    case 'prev_month': {
      const start = new Date(y, m - 1, 1);
      const end = new Date(y, m, 0);
      return { start: toIsoDate(start), end: toIsoDate(end) };
    }
    case 'this_year':
      return { start: `${y}-01-01`, end: `${y}-12-31` };
    case 'prev_year':
      return { start: `${y - 1}-01-01`, end: `${y - 1}-12-31` };
    case 'custom':
      return {
        start: customStart ? customStart.slice(0, 10) : null,
        end: customEnd ? customEnd.slice(0, 10) : null,
      };
    case 'all':
    default:
      return { start: null, end: null };
  }
}

export function getPreviousComparableRange(preset: FinancePeriodPreset, now = new Date()): DateRange {
  const y = now.getFullYear();
  const m = now.getMonth();

  switch (preset) {
    case 'today': {
      const yesterday = new Date(y, m, now.getDate() - 1);
      const iso = toIsoDate(yesterday);
      return { start: iso, end: iso };
    }
    case 'this_week': {
      const dayOfWeek = now.getDay();
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const start = new Date(y, m, now.getDate() + diffToMonday - 7);
      const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
      return { start: toIsoDate(start), end: toIsoDate(end) };
    }
    case 'this_month':
      return {
        start: toIsoDate(new Date(y, m - 1, 1)),
        end: toIsoDate(new Date(y, m, 0)),
      };
    case 'prev_month':
      return {
        start: toIsoDate(new Date(y, m - 2, 1)),
        end: toIsoDate(new Date(y, m - 1, 0)),
      };
    case 'this_year':
      return { start: `${y - 1}-01-01`, end: `${y - 1}-12-31` };
    case 'prev_year':
      return { start: `${y - 2}-01-01`, end: `${y - 2}-12-31` };
    default:
      return { start: null, end: null };
  }
}

export function filterTransactionsByRange(
  txs: FinanceTransaction[],
  currency: FinanceCurrency,
  range: DateRange
): FinanceTransaction[] {
  return txs.filter((tx) => {
    if (tx.currency !== currency) return false;
    const d = (tx.date || '').slice(0, 10);
    if (range.start && d < range.start) return false;
    if (range.end && d > range.end) return false;
    return true;
  });
}

export function computeGrowthPct(current: number, previous: number): number | null {
  if (previous === 0) {
    return current === 0 ? 0 : null;
  }
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
}

export function computeFinanceKpis(
  allTxs: FinanceTransaction[],
  currency: FinanceCurrency,
  preset: FinancePeriodPreset,
  customStart?: string,
  customEnd?: string,
  now = new Date()
): FinanceKpis {
  const currencyTxs = allTxs.filter((t) => t.currency === currency);
  const totalIncome = currencyTxs
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const totalExpense = currencyTxs
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const totalBalance = totalIncome - totalExpense;

  const thisMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const thisYearKey = String(now.getFullYear());

  const monthlyIncome = currencyTxs
    .filter((t) => t.type === 'income' && (t.monthKey || t.date.slice(0, 7)) === thisMonthKey)
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const monthlyExpense = currencyTxs
    .filter((t) => t.type === 'expense' && (t.monthKey || t.date.slice(0, 7)) === thisMonthKey)
    .reduce((s, t) => s + Number(t.amount || 0), 0);

  const annualIncome = currencyTxs
    .filter((t) => t.type === 'income' && (t.date || t.monthKey || '').startsWith(thisYearKey))
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const annualExpense = currencyTxs
    .filter((t) => t.type === 'expense' && (t.date || t.monthKey || '').startsWith(thisYearKey))
    .reduce((s, t) => s + Number(t.amount || 0), 0);

  const range = getPresetDateRange(preset, customStart, customEnd, now);
  const filtered = filterTransactionsByRange(allTxs, currency, range);
  const filteredIncome = filtered
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const filteredExpense = filtered
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + Number(t.amount || 0), 0);

  // Comparison period (default to current vs previous month when preset === 'all' or 'custom')
  const compPreset: FinancePeriodPreset =
    preset === 'all' || preset === 'custom' ? 'this_month' : preset;
  const currRange = getPresetDateRange(compPreset, undefined, undefined, now);
  const prevRange = getPreviousComparableRange(compPreset, now);
  const currTxs = filterTransactionsByRange(allTxs, currency, currRange);
  const prevTxs = filterTransactionsByRange(allTxs, currency, prevRange);

  const currInc = currTxs.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0);
  const currExp = currTxs.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0);
  const prevInc = prevTxs.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0);
  const prevExp = prevTxs.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0);

  return {
    totalIncome,
    totalExpense,
    totalBalance,
    availableBalance: totalBalance,
    monthlyIncome,
    monthlyExpense,
    monthlyNet: monthlyIncome - monthlyExpense,
    annualIncome,
    annualExpense,
    annualNet: annualIncome - annualExpense,
    filteredIncome,
    filteredExpense,
    filteredNet: filteredIncome - filteredExpense,
    transactionCount: filtered.length,
    incomeGrowthPct: computeGrowthPct(currInc, prevInc),
    expenseGrowthPct: computeGrowthPct(currExp, prevExp),
    balanceGrowthPct: computeGrowthPct(currInc - currExp, prevInc - prevExp),
  };
}

export function buildTimeSeries(
  txs: FinanceTransaction[],
  granularity: FinanceGranularity,
  lang: 'pt' | 'en' = 'pt'
): TimeSeriesPoint[] {
  const monthNames = lang === 'en' ? EN_MONTHS : PT_MONTHS;
  const bucketMap = new Map<string, { income: number; expense: number; count: number; label: string }>();

  for (const tx of txs) {
    const iso = (tx.date || '').slice(0, 10);
    const match = iso.match(/^(\d{4})-(\d{2})/);
    if (!match) continue;
    const year = match[1];
    const monthNum = parseInt(match[2], 10);
    let key = '';
    let label = '';

    if (granularity === 'yearly') {
      key = year;
      label = year;
    } else if (granularity === 'quarterly') {
      const q = Math.ceil(monthNum / 3);
      key = `${year}-Q${q}`;
      label = `${q}º Trim ${year}`;
      if (lang === 'en') label = `Q${q} ${year}`;
    } else {
      key = `${year}-${match[2]}`;
      label = `${monthNames[Math.max(0, Math.min(11, monthNum - 1))]} ${year.slice(2)}`;
    }

    const entry = bucketMap.get(key) || { income: 0, expense: 0, count: 0, label };
    const amt = Number(tx.amount || 0);
    if (tx.type === 'income') entry.income += amt;
    else entry.expense += amt;
    entry.count += 1;
    bucketMap.set(key, entry);
  }

  const keys = Array.from(bucketMap.keys()).sort((a, b) => a.localeCompare(b));
  let running = 0;
  return keys.map((key) => {
    const entry = bucketMap.get(key)!;
    const net = entry.income - entry.expense;
    running += net;
    return {
      key,
      label: entry.label,
      income: Math.round(entry.income * 100) / 100,
      expense: Math.round(entry.expense * 100) / 100,
      net: Math.round(net * 100) / 100,
      cumulativeBalance: Math.round(running * 100) / 100,
      count: entry.count,
    };
  });
}

export function resolveCategoryList(customCategories: FinanceCategoryRecord[]): FinanceCategoryRecord[] {
  const byId = new Map<string, FinanceCategoryRecord>();
  for (const built of BUILT_IN_FINANCE_CATEGORIES) {
    byId.set(built.id, built);
  }
  for (const custom of customCategories) {
    byId.set(custom.id, custom);
  }
  return Array.from(byId.values());
}

export function resolveCategoryMeta(
  categoryId: string,
  customCategories: FinanceCategoryRecord[] = [],
  index = 0
): { id: string; name: string; color: string } {
  const foundCustom = customCategories.find((c) => c.id === categoryId || c.name === categoryId);
  if (foundCustom) {
    return {
      id: foundCustom.id,
      name: foundCustom.name,
      color: foundCustom.color || FALLBACK_COLORS[index % FALLBACK_COLORS.length],
    };
  }
  const foundBuiltIn = BUILT_IN_FINANCE_CATEGORIES.find((c) => c.id === categoryId);
  if (foundBuiltIn) {
    return {
      id: foundBuiltIn.id,
      name: foundBuiltIn.name,
      color: foundBuiltIn.color || FALLBACK_COLORS[index % FALLBACK_COLORS.length],
    };
  }
  return {
    id: categoryId,
    name: categoryId.replace(/_/g, ' '),
    color: FALLBACK_COLORS[index % FALLBACK_COLORS.length],
  };
}

export function buildCategoryBreakdown(
  txs: FinanceTransaction[],
  type: FinanceType,
  customCategories: FinanceCategoryRecord[] = []
): CategoryBreakdownPoint[] {
  const filtered = txs.filter((t) => t.type === type);
  const total = filtered.reduce((s, t) => s + Number(t.amount || 0), 0);
  const grouped = new Map<string, { value: number; count: number }>();

  for (const tx of filtered) {
    const prev = grouped.get(tx.category) || { value: 0, count: 0 };
    prev.value += Number(tx.amount || 0);
    prev.count += 1;
    grouped.set(tx.category, prev);
  }

  return Array.from(grouped.entries())
    .sort((a, b) => b[1].value - a[1].value)
    .map(([category, info], idx) => {
      const meta = resolveCategoryMeta(category, customCategories, idx);
      return {
        category,
        name: meta.name,
        value: Math.round(info.value * 100) / 100,
        percent: total > 0 ? Math.round((info.value / total) * 1000) / 10 : 0,
        count: info.count,
        color: meta.color,
      };
    });
}

export function buildDuplicateKey(candidate: {
  type: FinanceType;
  date: string;
  currency: FinanceCurrency;
  amount: number;
  description: string;
}): string {
  const amt = Math.max(0.01, Number(candidate.amount) || 0).toFixed(2);
  const desc = candidate.description.toLowerCase().trim().replace(/\s+/g, ' ');
  return `${candidate.type}|${candidate.date.slice(0, 10)}|${candidate.currency}|${amt}|${desc}`;
}

export function findPotentialDuplicate(
  existingTxs: FinanceTransaction[],
  candidate: {
    type: FinanceType;
    date: string;
    currency: FinanceCurrency;
    amount: number;
    description: string;
  },
  excludeId?: string
): FinanceTransaction | null {
  const key = buildDuplicateKey(candidate);
  return (
    existingTxs.find((tx) => {
      if (excludeId && tx.id === excludeId) return false;
      const existingKey =
        tx.dedupKey ||
        buildDuplicateKey({
          type: tx.type,
          date: tx.date,
          currency: tx.currency,
          amount: tx.amount,
          description: tx.description,
        });
      return existingKey === key;
    }) || null
  );
}

export function formatMoneyMz(amount: number, currency: FinanceCurrency = 'MZN'): string {
  const formatted = Number(amount || 0).toLocaleString('pt-PT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${formatted} ${currency}`;
}
