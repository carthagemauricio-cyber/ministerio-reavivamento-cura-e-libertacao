import React, { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, PieChart as PieIcon, TrendingUp } from 'lucide-react';
import type { FinanceCurrency } from '../../types/church';
import {
  formatMoneyMz,
  type CategoryBreakdownPoint,
  type TimeSeriesPoint,
} from '../../utils/financeAnalytics';

interface FinanceChartsPanelProps {
  currency: FinanceCurrency;
  timeSeries: TimeSeriesPoint[];
  incomeCategories: CategoryBreakdownPoint[];
  expenseCategories: CategoryBreakdownPoint[];
  totalIncome: number;
  totalExpense: number;
  lang: 'pt' | 'en';
  showEvolution?: boolean;
  showIncomeCategories?: boolean;
  showExpenseCategories?: boolean;
  showAllocation?: boolean;
  onSelectCategory?: (category: string, type: 'income' | 'expense') => void;
  onSelectPeriod?: (periodKey: string) => void;
}

type ChartMode = 'line' | 'bar' | 'pie';

export function FinanceChartsPanel({
  currency,
  timeSeries,
  incomeCategories,
  expenseCategories,
  totalIncome,
  totalExpense,
  lang,
  showEvolution = true,
  showIncomeCategories = true,
  showExpenseCategories = true,
  showAllocation = true,
  onSelectCategory,
  onSelectPeriod,
}: FinanceChartsPanelProps) {
  const [chartMode, setChartMode] = useState<ChartMode>('line');

  const allocationTotal = totalIncome + totalExpense;
  const allocationData =
    allocationTotal > 0
      ? [
          {
            name: lang === 'en' ? 'Income' : 'Receitas',
            value: Math.round(totalIncome * 100) / 100,
            percent: Math.round((totalIncome / allocationTotal) * 1000) / 10,
            color: '#047857',
          },
          {
            name: lang === 'en' ? 'Expenses' : 'Despesas',
            value: Math.round(totalExpense * 100) / 100,
            percent: Math.round((totalExpense / allocationTotal) * 1000) / 10,
            color: '#BE123C',
          },
        ]
      : [];

  const categoryComparisonData = [
    ...incomeCategories.map((c) => ({
      name: c.name,
      category: c.category,
      type: 'income' as const,
      income: c.value,
      expense: 0,
      color: c.color,
    })),
    ...expenseCategories.map((c) => ({
      name: c.name,
      category: c.category,
      type: 'expense' as const,
      income: 0,
      expense: c.value,
      color: c.color,
    })),
  ];

  const hasAnyData =
    timeSeries.length > 0 || incomeCategories.length > 0 || expenseCategories.length > 0;

  if (!hasAnyData) {
    return (
      <div className="bg-white border border-[#E8E1D2] rounded-xl p-8 text-center">
        <TrendingUp className="w-8 h-8 text-[#9A6F18]/60 mx-auto mb-2" />
        <p className="text-sm font-medium text-[#1F1B16]">
          {lang === 'en'
            ? 'No financial records for the selected period'
            : 'Sem registos financeiros para o período seleccionado'}
        </p>
        <p className="text-xs text-[#5E5649] mt-1">
          {lang === 'en'
            ? 'Charts will automatically update as real transactions are registered.'
            : 'Os gráficos serão actualizados automaticamente assim que forem registadas transacções reais.'}
        </p>
      </div>
    );
  }

  const formatShort = (v: number) => {
    if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
    if (Math.abs(v) >= 1_000) return `${(v / 1_000).toFixed(0)}k`;
    return `${v}`;
  };

  const tooltipStyle = {
    backgroundColor: '#1F1B16',
    border: '1px solid #9A6F18',
    borderRadius: '10px',
    color: '#FFFFFF',
    fontSize: '12px',
  };

  return (
    <div className="space-y-3">
      {/* Chart Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-serif text-base sm:text-lg font-semibold text-[#1F1B16]">
          {lang === 'en' ? 'Interactive Financial Analytics' : 'Análise Financeira Interactiva'}
        </h3>
        <div className="inline-flex items-center bg-[#FAF8F4] border border-[#E8E1D2] rounded-lg p-0.5 gap-0.5">
          <button
            type="button"
            onClick={() => setChartMode('line')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11.5px] font-semibold transition-colors ${
              chartMode === 'line'
                ? 'bg-[#1F1B16] text-white'
                : 'text-[#5E5649] hover:text-[#1F1B16]'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            {lang === 'en' ? 'Lines' : 'Linhas'}
          </button>
          <button
            type="button"
            onClick={() => setChartMode('bar')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11.5px] font-semibold transition-colors ${
              chartMode === 'bar'
                ? 'bg-[#1F1B16] text-white'
                : 'text-[#5E5649] hover:text-[#1F1B16]'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            {lang === 'en' ? 'Bars' : 'Barras'}
          </button>
          <button
            type="button"
            onClick={() => setChartMode('pie')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11.5px] font-semibold transition-colors ${
              chartMode === 'pie'
                ? 'bg-[#1F1B16] text-white'
                : 'text-[#5E5649] hover:text-[#1F1B16]'
            }`}
          >
            <PieIcon className="w-3.5 h-3.5" />
            {lang === 'en' ? 'Pie / Donut' : 'Circular / Donut'}
          </button>
        </div>
      </div>

      {/* LINE MODE */}
      {chartMode === 'line' && showEvolution && timeSeries.length > 0 && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
          <div className="bg-white border border-[#E8E1D2] rounded-xl p-3 sm:p-4">
            <div className="mb-2">
              <h4 className="text-[13px] font-semibold text-[#1F1B16]">
                {lang === 'en' ? 'Income vs Expenses Evolution' : 'Evolução de Receitas vs Despesas'}
              </h4>
              <p className="text-[11px] text-[#5E5649]">
                {lang === 'en' ? 'Hover or tap points for exact values' : 'Passe o cursor ou toque para ver valores exactos'}
              </p>
            </div>
            <div className="h-[220px] sm:h-[235px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={timeSeries}
                  onClick={(state) => {
                    const idx = state?.activeTooltipIndex;
                    if (typeof idx === 'number' && timeSeries[idx] && onSelectPeriod) {
                      onSelectPeriod(timeSeries[idx].key);
                    }
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8E1D2" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#5E5649' }} />
                  <YAxis tickFormatter={formatShort} tick={{ fontSize: 11, fill: '#5E5649' }} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value: unknown, name: unknown) => [
                      formatMoneyMz(Number(value || 0), currency),
                      String(name || ''),
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line
                    type="monotone"
                    dataKey="income"
                    name={lang === 'en' ? 'Income' : 'Receitas'}
                    stroke="#047857"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="expense"
                    name={lang === 'en' ? 'Expenses' : 'Despesas'}
                    stroke="#BE123C"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-[#E8E1D2] rounded-xl p-3 sm:p-4">
            <div className="mb-2">
              <h4 className="text-[13px] font-semibold text-[#1F1B16]">
                {lang === 'en' ? 'Historical Balance Evolution' : 'Evolução Histórica do Saldo Acumulado'}
              </h4>
              <p className="text-[11px] text-[#5E5649]">
                {lang === 'en' ? 'Cumulative net cash position over time' : 'Posição líquida acumulada ao longo do tempo'}
              </p>
            </div>
            <div className="h-[220px] sm:h-[235px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timeSeries}>
                  <defs>
                    <linearGradient id="goldBalanceFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#9A6F18" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#9A6F18" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8E1D2" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#5E5649' }} />
                  <YAxis tickFormatter={formatShort} tick={{ fontSize: 11, fill: '#5E5649' }} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value: unknown, name: unknown) => [
                      formatMoneyMz(Number(value || 0), currency),
                      String(name || ''),
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Area
                    type="monotone"
                    dataKey="cumulativeBalance"
                    name={lang === 'en' ? 'Cumulative Balance' : 'Saldo Acumulado'}
                    stroke="#9A6F18"
                    strokeWidth={2.5}
                    fill="url(#goldBalanceFill)"
                  />
                  <Line
                    type="monotone"
                    dataKey="net"
                    name={lang === 'en' ? 'Period Net' : 'Resultado do Período'}
                    stroke="#1F1B16"
                    strokeDasharray="4 4"
                    strokeWidth={1.8}
                    dot={{ r: 3 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* BAR MODE */}
      {chartMode === 'bar' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
          {showEvolution && timeSeries.length > 0 && (
            <div className="bg-white border border-[#E8E1D2] rounded-xl p-3 sm:p-4">
              <div className="mb-2">
                <h4 className="text-[13px] font-semibold text-[#1F1B16]">
                  {lang === 'en' ? 'Income & Expense Comparison by Period' : 'Comparação de Receitas e Despesas por Período'}
                </h4>
                <p className="text-[11px] text-[#5E5649]">
                  {lang === 'en' ? 'Side-by-side totals per selected interval' : 'Totais lado a lado por intervalo seleccionado'}
                </p>
              </div>
              <div className="h-[220px] sm:h-[235px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={timeSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8E1D2" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#5E5649' }} />
                    <YAxis tickFormatter={formatShort} tick={{ fontSize: 11, fill: '#5E5649' }} />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value: unknown, name: unknown) => [
                        formatMoneyMz(Number(value || 0), currency),
                        String(name || ''),
                      ]}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar
                      dataKey="income"
                      name={lang === 'en' ? 'Income' : 'Receitas'}
                      fill="#047857"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="expense"
                      name={lang === 'en' ? 'Expenses' : 'Despesas'}
                      fill="#BE123C"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {(showIncomeCategories || showExpenseCategories) && categoryComparisonData.length > 0 && (
            <div className="bg-white border border-[#E8E1D2] rounded-xl p-3 sm:p-4">
              <div className="mb-2">
                <h4 className="text-[13px] font-semibold text-[#1F1B16]">
                  {lang === 'en' ? 'Category Comparison' : 'Comparação entre Categorias Financeiras'}
                </h4>
                <p className="text-[11px] text-[#5E5649]">
                  {lang === 'en' ? 'Click any bar to inspect category entries' : 'Clique numa barra para filtrar os lançamentos'}
                </p>
              </div>
              <div className="h-[220px] sm:h-[235px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={categoryComparisonData.filter((d) =>
                      d.type === 'income' ? showIncomeCategories : showExpenseCategories
                    )}
                    layout="vertical"
                    margin={{ left: 20, right: 16 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8E1D2" />
                    <XAxis type="number" tickFormatter={formatShort} tick={{ fontSize: 11, fill: '#5E5649' }} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={110}
                      tick={{ fontSize: 10.5, fill: '#1F1B16' }}
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value: unknown, name: unknown) => [
                        formatMoneyMz(Number(value || 0), currency),
                        String(name || ''),
                      ]}
                    />
                    <Bar
                      dataKey="income"
                      stackId="a"
                      name={lang === 'en' ? 'Income' : 'Receita'}
                      fill="#047857"
                      radius={[0, 4, 4, 0]}
                      onClick={(data) => {
                        const payload = data as { category?: string };
                        if (payload?.category && onSelectCategory) {
                          onSelectCategory(payload.category, 'income');
                        }
                      }}
                    />
                    <Bar
                      dataKey="expense"
                      stackId="a"
                      name={lang === 'en' ? 'Expense' : 'Despesa'}
                      fill="#BE123C"
                      radius={[0, 4, 4, 0]}
                      onClick={(data) => {
                        const payload = data as { category?: string };
                        if (payload?.category && onSelectCategory) {
                          onSelectCategory(payload.category, 'expense');
                        }
                      }}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PIE / DONUT MODE — also always visible as concise summary row below line/bar when desired */}
      {chartMode === 'pie' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {showIncomeCategories && (
            <div className="bg-white border border-[#E8E1D2] rounded-xl p-3 sm:p-4">
              <h4 className="text-[13px] font-semibold text-[#1F1B16] mb-0.5">
                {lang === 'en' ? 'Income by Source' : 'Receitas por Fonte'}
              </h4>
              <p className="text-[11px] text-[#5E5649] mb-1.5">
                {lang === 'en' ? 'Percentage distribution of inflows' : 'Distribuição percentual das entradas'}
              </p>
              {incomeCategories.length === 0 ? (
                <p className="text-xs text-[#5E5649] py-8 text-center">
                  {lang === 'en' ? 'No income in period' : 'Sem receitas neste período'}
                </p>
              ) : (
                <>
                  <div className="h-[180px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={incomeCategories}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={50}
                          outerRadius={80}
                          paddingAngle={2}
                          onClick={(entry) => {
                            const cat = (entry?.payload as CategoryBreakdownPoint | undefined)?.category;
                            if (cat && onSelectCategory) onSelectCategory(cat, 'income');
                          }}
                        >
                          {incomeCategories.map((entry) => (
                            <Cell key={entry.category} fill={entry.color} cursor="pointer" />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={tooltipStyle}
                          formatter={(value: unknown, _name: unknown, props: { payload?: CategoryBreakdownPoint }) => [
                            `${formatMoneyMz(Number(value || 0), currency)} (${props?.payload?.percent ?? 0}%)`,
                            props?.payload?.name || '',
                          ]}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-1.5 mt-2">
                    {incomeCategories.map((c) => (
                      <button
                        key={c.category}
                        type="button"
                        onClick={() => onSelectCategory?.(c.category, 'income')}
                        className="w-full flex items-center justify-between text-xs py-1 px-1.5 rounded hover:bg-[#FAF8F4] text-left"
                      >
                        <span className="flex items-center gap-2 truncate">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: c.color }}
                          />
                          <span className="truncate text-[#1F1B16]">{c.name}</span>
                        </span>
                        <span className="font-mono tabular-nums text-[#5E5649] shrink-0 ml-2">
                          {c.percent.toFixed(1)}%
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {showExpenseCategories && (
            <div className="bg-white border border-[#E8E1D2] rounded-xl p-3 sm:p-4">
              <h4 className="text-[13px] font-semibold text-[#1F1B16] mb-0.5">
                {lang === 'en' ? 'Expenses by Category' : 'Despesas por Categoria'}
              </h4>
              <p className="text-[11px] text-[#5E5649] mb-1.5">
                {lang === 'en' ? 'Percentage distribution of outflows' : 'Distribuição percentual das despesas'}
              </p>
              {expenseCategories.length === 0 ? (
                <p className="text-xs text-[#5E5649] py-8 text-center">
                  {lang === 'en' ? 'No expenses in period' : 'Sem despesas neste período'}
                </p>
              ) : (
                <>
                  <div className="h-[180px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={expenseCategories}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={50}
                          outerRadius={80}
                          paddingAngle={2}
                          onClick={(entry) => {
                            const cat = (entry?.payload as CategoryBreakdownPoint | undefined)?.category;
                            if (cat && onSelectCategory) onSelectCategory(cat, 'expense');
                          }}
                        >
                          {expenseCategories.map((entry) => (
                            <Cell key={entry.category} fill={entry.color} cursor="pointer" />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={tooltipStyle}
                          formatter={(value: unknown, _name: unknown, props: { payload?: CategoryBreakdownPoint }) => [
                            `${formatMoneyMz(Number(value || 0), currency)} (${props?.payload?.percent ?? 0}%)`,
                            props?.payload?.name || '',
                          ]}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-1.5 mt-2">
                    {expenseCategories.map((c) => (
                      <button
                        key={c.category}
                        type="button"
                        onClick={() => onSelectCategory?.(c.category, 'expense')}
                        className="w-full flex items-center justify-between text-xs py-1 px-1.5 rounded hover:bg-[#FAF8F4] text-left"
                      >
                        <span className="flex items-center gap-2 truncate">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: c.color }}
                          />
                          <span className="truncate text-[#1F1B16]">{c.name}</span>
                        </span>
                        <span className="font-mono tabular-nums text-[#5E5649] shrink-0 ml-2">
                          {c.percent.toFixed(1)}%
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {showAllocation && (
            <div className="bg-white border border-[#E8E1D2] rounded-xl p-3 sm:p-4">
              <h4 className="text-[13px] font-semibold text-[#1F1B16] mb-0.5">
                {lang === 'en' ? 'Financial Allocation Overview' : 'Visão Geral de Alocação Financeira'}
              </h4>
              <p className="text-[11px] text-[#5E5649] mb-1.5">
                {lang === 'en' ? 'Balance between total inflows and outflows' : 'Proporção entre receitas e despesas totais'}
              </p>
              {allocationData.length === 0 ? (
                <p className="text-xs text-[#5E5649] py-8 text-center">
                  {lang === 'en' ? 'No allocation data' : 'Sem dados de alocação'}
                </p>
              ) : (
                <>
                  <div className="h-[180px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={allocationData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={50}
                          outerRadius={80}
                          paddingAngle={3}
                        >
                          {allocationData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={tooltipStyle}
                          formatter={(value: unknown, _name: unknown, props: { payload?: { name: string; percent: number } }) => [
                            `${formatMoneyMz(Number(value || 0), currency)} (${props?.payload?.percent ?? 0}%)`,
                            props?.payload?.name || '',
                          ]}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-1.5 mt-2">
                    {allocationData.map((d) => (
                      <div key={d.name} className="flex items-center justify-between text-xs py-1 px-1.5">
                        <span className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: d.color }}
                          />
                          <span className="text-[#1F1B16]">{d.name}</span>
                        </span>
                        <span className="font-mono tabular-nums text-[#5E5649]">
                          {formatMoneyMz(d.value, currency)} ({d.percent.toFixed(1)}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
