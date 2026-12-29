import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type {
  FinanceCategoryRecord,
  FinanceCurrency,
  FinanceTransaction,
} from '../types/church';
import {
  buildCategoryBreakdown,
  buildTimeSeries,
  formatMoneyMz,
  resolveCategoryMeta,
  type FinanceGranularity,
} from './financeAnalytics';
import { getPaymentMethodLabel } from './permissions';

export type FinanceReportKind =
  | 'summary'
  | 'monthly'
  | 'annual'
  | 'income'
  | 'expense'
  | 'category';

function safeCsvCell(val: unknown): string {
  const raw = String(val ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function reportTitle(kind: FinanceReportKind, lang: 'pt' | 'en'): string {
  const titles: Record<FinanceReportKind, { pt: string; en: string }> = {
    summary: { pt: 'Relatório Resumo Financeiro', en: 'Financial Summary Report' },
    monthly: { pt: 'Relatório Financeiro Mensal', en: 'Monthly Financial Report' },
    annual: { pt: 'Relatório Financeiro Anual', en: 'Annual Financial Report' },
    income: { pt: 'Relatório de Receitas', en: 'Income Report' },
    expense: { pt: 'Relatório de Despesas', en: 'Expense Report' },
    category: { pt: 'Relatório por Categorias', en: 'Category Breakdown Report' },
  };
  return titles[kind][lang];
}

function filterForReportKind(
  txs: FinanceTransaction[],
  kind: FinanceReportKind
): FinanceTransaction[] {
  if (kind === 'income') return txs.filter((t) => t.type === 'income');
  if (kind === 'expense') return txs.filter((t) => t.type === 'expense');
  return txs;
}

export function exportFinanceCsv(params: {
  txs: FinanceTransaction[];
  currency: FinanceCurrency;
  kind: FinanceReportKind;
  customCategories?: FinanceCategoryRecord[];
  periodLabel: string;
  lang?: 'pt' | 'en';
}): void {
  const lang = params.lang || 'pt';
  const rows = filterForReportKind(params.txs, params.kind);
  const headers = [
    lang === 'en' ? 'Date' : 'Data',
    lang === 'en' ? 'Type' : 'Tipo',
    lang === 'en' ? 'Category' : 'Categoria',
    lang === 'en' ? 'Description' : 'Descrição',
    lang === 'en' ? 'Method' : 'Método de Pagamento',
    lang === 'en' ? 'Reference' : 'Referência',
    lang === 'en' ? 'Amount' : 'Valor',
    lang === 'en' ? 'Currency' : 'Moeda',
    lang === 'en' ? 'Recorded By' : 'Registado por',
  ];
  const lines = [headers.map(safeCsvCell).join(',')];
  for (const tx of rows) {
    const cat = resolveCategoryMeta(tx.category, params.customCategories);
    lines.push(
      [
        tx.date,
        tx.type === 'income' ? (lang === 'en' ? 'Income' : 'Receita') : (lang === 'en' ? 'Expense' : 'Despesa'),
        cat.name,
        tx.description,
        getPaymentMethodLabel(tx.paymentMethod, lang),
        tx.reference || '',
        tx.amount.toFixed(2),
        tx.currency,
        tx.recordedByName || tx.recordedBy,
      ]
        .map(safeCsvCell)
        .join(',')
    );
  }
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  downloadBlob(
    blob,
    `financas-${params.kind}-${params.currency}-${new Date().toISOString().slice(0, 10)}.csv`
  );
}

export function exportFinanceExcel(params: {
  txs: FinanceTransaction[];
  currency: FinanceCurrency;
  kind: FinanceReportKind;
  customCategories?: FinanceCategoryRecord[];
  periodLabel: string;
  churchName?: string;
  lang?: 'pt' | 'en';
}): void {
  const lang = params.lang || 'pt';
  const rows = filterForReportKind(params.txs, params.kind);
  const income = rows.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expense = rows.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const granularity: FinanceGranularity = params.kind === 'annual' ? 'yearly' : 'monthly';
  const series = buildTimeSeries(rows, granularity, lang);
  const incCats = buildCategoryBreakdown(rows, 'income', params.customCategories);
  const expCats = buildCategoryBreakdown(rows, 'expense', params.customCategories);

  const wb = XLSX.utils.book_new();

  // Sheet 1: Summary
  const summarySheet = XLSX.utils.aoa_to_sheet([
    [params.churchName || 'Ministério Reavivamento, Cura e Libertação'],
    [reportTitle(params.kind, lang)],
    [lang === 'en' ? 'Period' : 'Período', params.periodLabel],
    [lang === 'en' ? 'Currency' : 'Moeda', params.currency],
    [lang === 'en' ? 'Generated at' : 'Gerado em', new Date().toLocaleString('pt-PT')],
    [],
    [lang === 'en' ? 'Indicator' : 'Indicador', lang === 'en' ? 'Value' : 'Valor'],
    [lang === 'en' ? 'Total Income' : 'Total de Receitas', income],
    [lang === 'en' ? 'Total Expenses' : 'Total de Despesas', expense],
    [lang === 'en' ? 'Net Balance' : 'Saldo Líquido', income - expense],
    [lang === 'en' ? 'Transactions' : 'Nº de Transacções', rows.length],
  ]);
  XLSX.utils.book_append_sheet(wb, summarySheet, lang === 'en' ? 'Summary' : 'Resumo');

  // Sheet 2: Time series
  const seriesSheet = XLSX.utils.json_to_sheet(
    series.map((s) => ({
      [lang === 'en' ? 'Period' : 'Período']: s.label,
      [lang === 'en' ? 'Income' : 'Receitas']: s.income,
      [lang === 'en' ? 'Expenses' : 'Despesas']: s.expense,
      [lang === 'en' ? 'Net' : 'Saldo']: s.net,
      [lang === 'en' ? 'Cumulative' : 'Saldo Acumulado']: s.cumulativeBalance,
      [lang === 'en' ? 'Transactions' : 'Transacções']: s.count,
    }))
  );
  XLSX.utils.book_append_sheet(wb, seriesSheet, lang === 'en' ? 'Timeline' : 'Evolução');

  // Sheet 3: Categories
  const catRows = [
    ...incCats.map((c) => ({
      [lang === 'en' ? 'Type' : 'Tipo']: lang === 'en' ? 'Income' : 'Receita',
      [lang === 'en' ? 'Category' : 'Categoria']: c.name,
      [lang === 'en' ? 'Amount' : 'Valor']: c.value,
      '%': c.percent,
      [lang === 'en' ? 'Count' : 'Qtd.']: c.count,
    })),
    ...expCats.map((c) => ({
      [lang === 'en' ? 'Type' : 'Tipo']: lang === 'en' ? 'Expense' : 'Despesa',
      [lang === 'en' ? 'Category' : 'Categoria']: c.name,
      [lang === 'en' ? 'Amount' : 'Valor']: c.value,
      '%': c.percent,
      [lang === 'en' ? 'Count' : 'Qtd.']: c.count,
    })),
  ];
  const catSheet = XLSX.utils.json_to_sheet(catRows);
  XLSX.utils.book_append_sheet(wb, catSheet, lang === 'en' ? 'Categories' : 'Categorias');

  // Sheet 4: Transactions
  const txSheet = XLSX.utils.json_to_sheet(
    rows.map((tx) => ({
      [lang === 'en' ? 'Date' : 'Data']: tx.date,
      [lang === 'en' ? 'Type' : 'Tipo']:
        tx.type === 'income' ? (lang === 'en' ? 'Income' : 'Receita') : (lang === 'en' ? 'Expense' : 'Despesa'),
      [lang === 'en' ? 'Category' : 'Categoria']: resolveCategoryMeta(tx.category, params.customCategories).name,
      [lang === 'en' ? 'Description' : 'Descrição']: tx.description,
      [lang === 'en' ? 'Payment Method' : 'Método']: getPaymentMethodLabel(tx.paymentMethod, lang),
      [lang === 'en' ? 'Reference' : 'Referência']: tx.reference || '',
      [lang === 'en' ? 'Amount' : 'Valor']: tx.amount,
      [lang === 'en' ? 'Currency' : 'Moeda']: tx.currency,
      [lang === 'en' ? 'Recorded By' : 'Registado por']: tx.recordedByName || tx.recordedBy,
    }))
  );
  XLSX.utils.book_append_sheet(wb, txSheet, lang === 'en' ? 'Transactions' : 'Transacções');

  const filename = `financas-${params.kind}-${params.currency}-${new Date().toISOString().slice(0, 10)}.xlsx`;
  XLSX.writeFile(wb, filename);
}

export function exportFinancePdf(params: {
  txs: FinanceTransaction[];
  currency: FinanceCurrency;
  kind: FinanceReportKind;
  customCategories?: FinanceCategoryRecord[];
  periodLabel: string;
  churchName?: string;
  lang?: 'pt' | 'en';
}): void {
  const lang = params.lang || 'pt';
  const rows = filterForReportKind(params.txs, params.kind);
  const income = rows.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expense = rows.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const granularity: FinanceGranularity = params.kind === 'annual' ? 'yearly' : 'monthly';
  const series = buildTimeSeries(rows, granularity, lang);
  const incCats = buildCategoryBreakdown(rows, 'income', params.customCategories);
  const expCats = buildCategoryBreakdown(rows, 'expense', params.customCategories);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header band
  doc.setFillColor(31, 27, 22);
  doc.rect(0, 0, pageWidth, 84, 'F');
  doc.setFillColor(154, 111, 24);
  doc.rect(0, 84, pageWidth, 4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(params.churchName || 'Ministério Reavivamento, Cura e Libertação', 40, 34);

  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(232, 225, 210);
  doc.text(reportTitle(params.kind, lang), 40, 54);
  doc.setFontSize(9);
  doc.text(
    `${lang === 'en' ? 'Period' : 'Período'}: ${params.periodLabel}  ·  ${params.currency}  ·  ${new Date().toLocaleDateString('pt-PT')}`,
    40,
    70
  );

  let y = 112;

  // KPI summary table
  autoTable(doc, {
    startY: y,
    head: [
      [
        lang === 'en' ? 'Total Income' : 'Total de Receitas',
        lang === 'en' ? 'Total Expenses' : 'Total de Despesas',
        lang === 'en' ? 'Net Balance' : 'Saldo Líquido',
        lang === 'en' ? 'Records' : 'Lançamentos',
      ],
    ],
    body: [
      [
        formatMoneyMz(income, params.currency),
        formatMoneyMz(expense, params.currency),
        formatMoneyMz(income - expense, params.currency),
        String(rows.length),
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [154, 111, 24], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 10, fontStyle: 'bold', textColor: [31, 27, 22] },
    margin: { left: 40, right: 40 },
  });

  y = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 54;
  y += 18;

  // Category breakdown when relevant
  if ((params.kind === 'category' || params.kind === 'summary' || params.kind === 'monthly' || params.kind === 'annual') && (incCats.length > 0 || expCats.length > 0)) {
    doc.setTextColor(31, 27, 22);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(lang === 'en' ? 'Category Breakdown' : 'Distribuição por Categorias', 40, y);
    y += 8;

    autoTable(doc, {
      startY: y,
      head: [
        [
          lang === 'en' ? 'Type' : 'Tipo',
          lang === 'en' ? 'Category' : 'Categoria',
          lang === 'en' ? 'Count' : 'Qtd.',
          '%',
          lang === 'en' ? 'Total' : 'Total',
        ],
      ],
      body: [
        ...incCats.map((c) => [
          lang === 'en' ? 'Income' : 'Receita',
          c.name,
          String(c.count),
          `${c.percent.toFixed(1)}%`,
          formatMoneyMz(c.value, params.currency),
        ]),
        ...expCats.map((c) => [
          lang === 'en' ? 'Expense' : 'Despesa',
          c.name,
          String(c.count),
          `${c.percent.toFixed(1)}%`,
          formatMoneyMz(c.value, params.currency),
        ]),
      ],
      theme: 'striped',
      headStyles: { fillColor: [31, 27, 22], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5, textColor: [31, 27, 22] },
      margin: { left: 40, right: 40 },
    });

    y = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 60;
    y += 18;
  }

  // Period evolution for monthly / annual / summary
  if ((params.kind === 'monthly' || params.kind === 'annual' || params.kind === 'summary') && series.length > 0) {
    if (y > 680) {
      doc.addPage();
      y = 48;
    }
    doc.setTextColor(31, 27, 22);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(
      params.kind === 'annual'
        ? (lang === 'en' ? 'Annual Performance' : 'Desempenho Anual')
        : (lang === 'en' ? 'Monthly Evolution' : 'Evolução Mensal'),
      40,
      y
    );
    y += 8;

    autoTable(doc, {
      startY: y,
      head: [
        [
          lang === 'en' ? 'Period' : 'Período',
          lang === 'en' ? 'Income' : 'Receitas',
          lang === 'en' ? 'Expenses' : 'Despesas',
          lang === 'en' ? 'Net' : 'Saldo',
          lang === 'en' ? 'Balance' : 'Acumulado',
        ],
      ],
      body: series.map((s) => [
        s.label,
        formatMoneyMz(s.income, params.currency),
        formatMoneyMz(s.expense, params.currency),
        formatMoneyMz(s.net, params.currency),
        formatMoneyMz(s.cumulativeBalance, params.currency),
      ]),
      theme: 'striped',
      headStyles: { fillColor: [31, 27, 22], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5 },
      margin: { left: 40, right: 40 },
    });

    y = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 60;
    y += 18;
  }

  // Transaction details
  if (rows.length > 0 && params.kind !== 'category') {
    if (y > 680) {
      doc.addPage();
      y = 48;
    }
    doc.setTextColor(31, 27, 22);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(lang === 'en' ? 'Transactions' : 'Detalhe de Transacções', 40, y);
    y += 8;

    autoTable(doc, {
      startY: y,
      head: [
        [
          lang === 'en' ? 'Date' : 'Data',
          lang === 'en' ? 'Type' : 'Tipo',
          lang === 'en' ? 'Category' : 'Categoria',
          lang === 'en' ? 'Description' : 'Descrição',
          lang === 'en' ? 'Amount' : 'Valor',
        ],
      ],
      body: rows.slice(0, 200).map((tx) => [
        tx.date,
        tx.type === 'income' ? (lang === 'en' ? 'Income' : 'Receita') : (lang === 'en' ? 'Expense' : 'Despesa'),
        resolveCategoryMeta(tx.category, params.customCategories).name,
        tx.description.slice(0, 52),
        formatMoneyMz(tx.amount, tx.currency),
      ]),
      theme: 'striped',
      headStyles: { fillColor: [31, 27, 22], textColor: 255, fontSize: 8 },
      bodyStyles: { fontSize: 8 },
      margin: { left: 40, right: 40 },
    });
  }

  // Footer pagination
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(120, 113, 108);
    doc.text(
      `${params.churchName || 'Ministério Reavivamento, Cura e Libertação'} · ${lang === 'en' ? 'Page' : 'Página'} ${i} / ${totalPages}`,
      40,
      doc.internal.pageSize.getHeight() - 24
    );
  }

  doc.save(`financas-${params.kind}-${params.currency}-${new Date().toISOString().slice(0, 10)}.pdf`);
}
