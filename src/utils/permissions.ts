import type {
  AdminPermissionMatrix,
  FinanceCategoryRecord,
  FinancePaymentMethod,
  FinanceVisibilitySettings,
  PermissionAction,
  PermissionModule,
  StaffRole,
} from '../types/church';

export const ROOT_ADMIN_EMAIL = 'carthagemauricio@gmail.com';

export const PERMISSION_MODULES: Array<{
  key: PermissionModule;
  labelPt: string;
  labelEn: string;
  ownerOnly?: boolean;
}> = [
  { key: 'dashboard', labelPt: 'Visão Geral', labelEn: 'Dashboard Overview' },
  { key: 'finance', labelPt: 'Gestão Financeira', labelEn: 'Financial Management' },
  { key: 'members', labelPt: 'Membros', labelEn: 'Members' },
  { key: 'admins', labelPt: 'Administradores (Proprietário)', labelEn: 'Administrators (Owner Only)', ownerOnly: true },
  { key: 'prayers', labelPt: 'Pedidos de Oração', labelEn: 'Prayer Requests' },
  { key: 'testimonials', labelPt: 'Testemunhos', labelEn: 'Testimonials' },
  { key: 'messages', labelPt: 'Mensagens e Contactos', labelEn: 'Messages & Contacts' },
  { key: 'content', labelPt: 'Conteúdo do Site (Galeria, Biblioteca, Avisos, Cultos)', labelEn: 'Site Content (Gallery, Library, Notices, Services)' },
  { key: 'reports', labelPt: 'Relatórios e Exportações', labelEn: 'Reports & Exports' },
  { key: 'activity', labelPt: 'Registo de Actividades', labelEn: 'Activity Log' },
  { key: 'settings', labelPt: 'Definições Gerais', labelEn: 'General Settings' },
];

export const PERMISSION_ACTIONS: Array<{
  key: PermissionAction;
  labelPt: string;
  labelEn: string;
}> = [
  { key: 'view', labelPt: 'Ver', labelEn: 'View' },
  { key: 'create', labelPt: 'Criar', labelEn: 'Create' },
  { key: 'edit', labelPt: 'Editar', labelEn: 'Edit' },
  { key: 'delete', labelPt: 'Eliminar', labelEn: 'Delete' },
  { key: 'manage', labelPt: 'Gerir', labelEn: 'Manage' },
];

export const FULL_MODULE_PERMS = {
  view: true,
  create: true,
  edit: true,
  delete: true,
  manage: true,
};

export const NO_MODULE_PERMS = {
  view: false,
  create: false,
  edit: false,
  delete: false,
  manage: false,
};

export const DEFAULT_ROLE_PERMISSIONS: Record<StaffRole, AdminPermissionMatrix> = {
  super_admin: {
    dashboard: { ...FULL_MODULE_PERMS },
    finance: { ...FULL_MODULE_PERMS },
    members: { ...FULL_MODULE_PERMS },
    admins: { ...FULL_MODULE_PERMS },
    prayers: { ...FULL_MODULE_PERMS },
    testimonials: { ...FULL_MODULE_PERMS },
    messages: { ...FULL_MODULE_PERMS },
    content: { ...FULL_MODULE_PERMS },
    reports: { ...FULL_MODULE_PERMS },
    activity: { ...FULL_MODULE_PERMS },
    settings: { ...FULL_MODULE_PERMS },
  },
  full_admin: {
    dashboard: { view: true, create: false, edit: false, delete: false, manage: false },
    finance: { ...FULL_MODULE_PERMS },
    members: { ...FULL_MODULE_PERMS },
    admins: { ...NO_MODULE_PERMS }, // Owner-only exclusive protection
    prayers: { ...FULL_MODULE_PERMS },
    testimonials: { ...FULL_MODULE_PERMS },
    messages: { ...FULL_MODULE_PERMS },
    content: { ...FULL_MODULE_PERMS },
    reports: { ...FULL_MODULE_PERMS },
    activity: { view: true, create: false, edit: false, delete: false, manage: false },
    settings: { view: true, create: false, edit: true, delete: false, manage: false },
  },
  admin: {
    dashboard: { view: true, create: false, edit: false, delete: false, manage: false },
    finance: { ...NO_MODULE_PERMS }, // Must be explicitly granted by Super Admin
    members: { ...FULL_MODULE_PERMS },
    admins: { ...NO_MODULE_PERMS },
    prayers: { ...FULL_MODULE_PERMS },
    testimonials: { ...FULL_MODULE_PERMS },
    messages: { ...FULL_MODULE_PERMS },
    content: { ...FULL_MODULE_PERMS },
    reports: { view: true, create: false, edit: false, delete: false, manage: false },
    activity: { view: true, create: false, edit: false, delete: false, manage: false },
    settings: { view: true, create: false, edit: true, delete: false, manage: false },
  },
  financial_admin: {
    dashboard: { view: true, create: false, edit: false, delete: false, manage: false },
    finance: { ...FULL_MODULE_PERMS },
    members: { ...NO_MODULE_PERMS },
    admins: { ...NO_MODULE_PERMS },
    prayers: { ...NO_MODULE_PERMS },
    testimonials: { ...NO_MODULE_PERMS },
    messages: { ...NO_MODULE_PERMS },
    content: { ...NO_MODULE_PERMS },
    reports: { view: true, create: false, edit: false, delete: false, manage: false },
    activity: { ...NO_MODULE_PERMS },
    settings: { ...NO_MODULE_PERMS },
  },
  content_manager: {
    dashboard: { view: true, create: false, edit: false, delete: false, manage: false },
    finance: { ...NO_MODULE_PERMS },
    members: { ...NO_MODULE_PERMS },
    admins: { ...NO_MODULE_PERMS },
    prayers: { view: true, create: true, edit: true, delete: false, manage: true },
    testimonials: { view: true, create: true, edit: true, delete: false, manage: true },
    messages: { view: true, create: true, edit: true, delete: false, manage: true },
    content: { ...FULL_MODULE_PERMS },
    reports: { view: true, create: false, edit: false, delete: false, manage: false },
    activity: { ...NO_MODULE_PERMS },
    settings: { ...NO_MODULE_PERMS },
  },
  editor: {
    dashboard: { view: true, create: false, edit: false, delete: false, manage: false },
    finance: { ...NO_MODULE_PERMS },
    members: { ...NO_MODULE_PERMS },
    admins: { ...NO_MODULE_PERMS },
    prayers: { view: true, create: false, edit: true, delete: false, manage: false },
    testimonials: { view: true, create: false, edit: true, delete: false, manage: false },
    messages: { view: true, create: false, edit: true, delete: false, manage: false },
    content: { view: true, create: true, edit: true, delete: false, manage: false },
    reports: { ...NO_MODULE_PERMS },
    activity: { ...NO_MODULE_PERMS },
    settings: { ...NO_MODULE_PERMS },
  },
};

export function resolveEffectivePermissions(
  role: StaffRole | null | undefined,
  custom?: AdminPermissionMatrix | null,
  isRoot = false
): AdminPermissionMatrix {
  if (isRoot || role === 'super_admin') {
    return DEFAULT_ROLE_PERMISSIONS.super_admin;
  }
  const base = role ? DEFAULT_ROLE_PERMISSIONS[role] : null;
  if (!base) return {};
  if (!custom) return base;

  const merged: AdminPermissionMatrix = {};
  for (const mod of PERMISSION_MODULES) {
    // Owner-only module can never be granted to non-super-admins via custom overrides
    if (mod.ownerOnly) {
      merged[mod.key] = { ...NO_MODULE_PERMS };
      continue;
    }
    const baseMod = base[mod.key] || NO_MODULE_PERMS;
    const customMod = custom[mod.key];
    if (!customMod) {
      merged[mod.key] = { ...baseMod };
    } else {
      merged[mod.key] = {
        view: typeof customMod.view === 'boolean' ? customMod.view : Boolean(baseMod.view),
        create: typeof customMod.create === 'boolean' ? customMod.create : Boolean(baseMod.create),
        edit: typeof customMod.edit === 'boolean' ? customMod.edit : Boolean(baseMod.edit),
        delete: typeof customMod.delete === 'boolean' ? customMod.delete : Boolean(baseMod.delete),
        manage: typeof customMod.manage === 'boolean' ? customMod.manage : Boolean(baseMod.manage),
      };
    }
  }
  return merged;
}

export function checkModulePermission(
  role: StaffRole | null | undefined,
  custom: AdminPermissionMatrix | null | undefined,
  module: PermissionModule,
  action: PermissionAction,
  isRoot = false,
  isActive = true
): boolean {
  if (!isActive) return false;
  if (isRoot || role === 'super_admin') return true;
  if (module === 'admins') return false;
  const effective = resolveEffectivePermissions(role, custom, isRoot);
  return Boolean(effective[module]?.[action]);
}

export function getStaffRoleLabel(role: StaffRole, lang: 'pt' | 'en' = 'pt'): string {
  const labels: Record<StaffRole, { pt: string; en: string }> = {
    super_admin: { pt: 'Super Administrador (Proprietário)', en: 'Super Administrator (Owner)' },
    full_admin: { pt: 'Administrador de Acesso Total', en: 'Full Access Administrator' },
    admin: { pt: 'Administrador Geral', en: 'General Administrator' },
    financial_admin: { pt: 'Gestor Financeiro', en: 'Financial Manager' },
    content_manager: { pt: 'Gestor de Conteúdo', en: 'Content Manager' },
    editor: { pt: 'Editor', en: 'Editor' },
  };
  return labels[role]?.[lang] || role;
}

export const FINANCE_VISIBILITY_FIELDS: Array<{
  key: Exclude<keyof FinanceVisibilitySettings, 'updatedBy' | 'updatedAt'>;
  labelPt: string;
  labelEn: string;
  descPt: string;
  descEn: string;
}> = [
  {
    key: 'viewTotalBalance',
    labelPt: 'Ver saldo total',
    labelEn: 'View total balance',
    descPt: 'Mostra o saldo total e disponível do ministério.',
    descEn: 'Displays total and available ministry balance.',
  },
  {
    key: 'viewTotalIncome',
    labelPt: 'Ver total de receitas',
    labelEn: 'View total income',
    descPt: 'Permite visualizar os totais de entradas e receitas.',
    descEn: 'Allows viewing total inflows and income.',
  },
  {
    key: 'viewTotalExpenses',
    labelPt: 'Ver total de despesas',
    labelEn: 'View total expenses',
    descPt: 'Permite visualizar os totais de saídas e despesas.',
    descEn: 'Allows viewing total outflows and expenses.',
  },
  {
    key: 'viewMonthlyReports',
    labelPt: 'Ver relatórios mensais',
    labelEn: 'View monthly reports',
    descPt: 'Acesso aos indicadores e resumos mensais.',
    descEn: 'Access to monthly figures and breakdowns.',
  },
  {
    key: 'viewAnnualReports',
    labelPt: 'Ver relatórios anuais',
    labelEn: 'View annual reports',
    descPt: 'Acesso ao desempenho financeiro anual.',
    descEn: 'Access to annual financial performance.',
  },
  {
    key: 'viewCharts',
    labelPt: 'Ver gráficos financeiros',
    labelEn: 'View financial charts',
    descPt: 'Mostra gráficos de evolução, distribuição e comparação.',
    descEn: 'Shows evolution, distribution, and comparison charts.',
  },
  {
    key: 'viewExpenseCategories',
    labelPt: 'Ver categorias de despesas',
    labelEn: 'View expense categories',
    descPt: 'Detalha a distribuição de despesas por categoria.',
    descEn: 'Breaks down expenses by category.',
  },
  {
    key: 'viewIncomeCategories',
    labelPt: 'Ver categorias de receitas',
    labelEn: 'View income categories',
    descPt: 'Detalha a distribuição de receitas por fonte.',
    descEn: 'Breaks down income by source.',
  },
  {
    key: 'viewTransactions',
    labelPt: 'Ver transacções financeiras',
    labelEn: 'View financial transactions',
    descPt: 'Mostra a lista de lançamentos individuais (requer permissão).',
    descEn: 'Shows individual transaction rows (restricted).',
  },
  {
    key: 'viewSummaries',
    labelPt: 'Ver resumos financeiros',
    labelEn: 'View financial summaries',
    descPt: 'Mostra os resumos de transparência publicados pela gestão.',
    descEn: 'Shows published transparency summaries.',
  },
  {
    key: 'viewDocuments',
    labelPt: 'Ver documentos financeiros',
    labelEn: 'View financial documents',
    descPt: 'Permite abrir comprovativos e anexos das transacções.',
    descEn: 'Allows opening transaction receipts and attachments.',
  },
];

export const DEFAULT_FINANCE_VISIBILITY: FinanceVisibilitySettings = {
  viewTotalBalance: false,
  viewTotalIncome: false,
  viewTotalExpenses: false,
  viewMonthlyReports: false,
  viewAnnualReports: false,
  viewCharts: false,
  viewExpenseCategories: false,
  viewIncomeCategories: false,
  viewTransactions: false,
  viewSummaries: true,
  viewDocuments: false,
};

export function mergeFinanceVisibility(
  globalSettings?: Partial<FinanceVisibilitySettings> | null,
  memberOverride?: Partial<FinanceVisibilitySettings> | null
): FinanceVisibilitySettings {
  const base = { ...DEFAULT_FINANCE_VISIBILITY };
  if (globalSettings) {
    for (const f of FINANCE_VISIBILITY_FIELDS) {
      if (typeof globalSettings[f.key] === 'boolean') {
        base[f.key] = globalSettings[f.key]!;
      }
    }
  }
  if (memberOverride) {
    for (const f of FINANCE_VISIBILITY_FIELDS) {
      if (typeof memberOverride[f.key] === 'boolean') {
        base[f.key] = memberOverride[f.key]!;
      }
    }
  }
  return base;
}

export const BUILT_IN_FINANCE_CATEGORIES: FinanceCategoryRecord[] = [
  { id: 'dizimo', name: 'Dízimo', type: 'income', color: '#9A6F18', isBuiltIn: true },
  { id: 'oferta', name: 'Oferta', type: 'income', color: '#047857', isBuiltIn: true },
  { id: 'doacao', name: 'Doação', type: 'income', color: '#0D9488', isBuiltIn: true },
  { id: 'outra_receita', name: 'Outra Receita', type: 'income', color: '#2563EB', isBuiltIn: true },
  { id: 'despesa_operacional', name: 'Despesa Operacional', type: 'expense', color: '#BE123C', isBuiltIn: true },
  { id: 'accao_social', name: 'Acção Social', type: 'expense', color: '#D97706', isBuiltIn: true },
  { id: 'construcao', name: 'Construção', type: 'expense', color: '#7C3AED', isBuiltIn: true },
  { id: 'outra_despesa', name: 'Outra Despesa', type: 'expense', color: '#64748B', isBuiltIn: true },
];

export const PAYMENT_METHOD_OPTIONS: Array<{
  value: FinancePaymentMethod;
  labelPt: string;
  labelEn: string;
}> = [
  { value: 'dinheiro', labelPt: 'Dinheiro (Numerário)', labelEn: 'Cash' },
  { value: 'transferencia', labelPt: 'Transferência Bancária', labelEn: 'Bank Transfer' },
  { value: 'mpesa', labelPt: 'M-Pesa', labelEn: 'M-Pesa' },
  { value: 'emola', labelPt: 'e-Mola', labelEn: 'e-Mola' },
  { value: 'mkesh', labelPt: 'mKesh', labelEn: 'mKesh' },
  { value: 'deposito', labelPt: 'Depósito Bancário', labelEn: 'Bank Deposit' },
  { value: 'cheque', labelPt: 'Cheque', labelEn: 'Cheque' },
  { value: 'cartao', labelPt: 'Cartão (POS)', labelEn: 'Card (POS)' },
  { value: 'outro', labelPt: 'Outro', labelEn: 'Other' },
];

export function getPaymentMethodLabel(method?: string, lang: 'pt' | 'en' = 'pt'): string {
  if (!method) return lang === 'en' ? 'Unspecified' : 'Não especificado';
  const match = PAYMENT_METHOD_OPTIONS.find((opt) => opt.value === method);
  return match ? (lang === 'en' ? match.labelEn : match.labelPt) : method;
}
