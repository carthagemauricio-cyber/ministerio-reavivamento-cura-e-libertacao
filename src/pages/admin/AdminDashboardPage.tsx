import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  Eye,
  EyeOff,
  FileText,
  Globe,
  History,
  Image as ImageIcon,
  Inbox,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  MessageSquareHeart,
  RefreshCw,
  Settings,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { ChurchLogo } from '../../components/ChurchLogo';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useSiteData } from '../../context/SiteDataContext';
import {
  listActivityLogs,
  listAdminUsers,
  listAllMembers,
  listAnnouncements,
  listContactMessages,
  listConversationsForAdmin,
  listFinanceTransactions,
  listGalleryItems,
  listLibraryDocuments,
  listNotificationsForAdmin,
  listPrayerRequests,
  listTestimonials,
} from '../../services/firestoreService';
import type {
  ActivityLog,
  AdminUserRecord,
  Announcement,
  ContactMessage,
  ConversationThread,
  FinanceTransaction,
  GalleryItem,
  LibraryDocument,
  MemberProfile,
  PortalNotification,
  PrayerRequest,
  Testimonial,
} from '../../types/church';
import { useToast } from '../../components/Toast';
import { AdminLibraryTab } from './AdminLibraryTab';
import { AdminGalleryTab } from './AdminGalleryTab';
import {
  AdminEventsTab,
  AdminGeneralSettingsTab,
  AdminHistoryTab,
  AdminMinistriesTab,
  AdminSermonsTab,
} from './AdminContentTabs';
import { AdminContactsTab, AdminTestimonialsTab } from './AdminEngagementTabs';
import { AdminInboxTab } from './AdminInboxTab';
import { AdminSettingsTab } from './AdminSettingsTab';
import { AdminMembersTab } from './AdminMembersTab';
import { AdminAnnouncementsTab } from './AdminAnnouncementsTab';
import { AdminFinanceTab } from './AdminFinanceTab';
import { AdminActivityTab } from './AdminActivityTab';
import { AdminReportsTab } from './AdminReportsTab';

type TabScope = 'any' | 'content' | 'general' | 'finance';

interface AdminTabDef {
  id: string;
  titleKey: string;
  icon: React.ComponentType<{ className?: string }>;
  scope: TabScope;
}

const ADMIN_TABS: AdminTabDef[] = [
  { id: 'overview', titleKey: 'admin.tab.overview', icon: LayoutDashboard, scope: 'any' },
  { id: 'inbox', titleKey: 'admin.tab.inbox', icon: Inbox, scope: 'content' },
  { id: 'members', titleKey: 'admin.tab.members', icon: UserCog, scope: 'general' },
  { id: 'announcements', titleKey: 'admin.tab.announcements', icon: Megaphone, scope: 'content' },
  { id: 'general', titleKey: 'admin.tab.homepage', icon: Globe, scope: 'content' },
  { id: 'history', titleKey: 'admin.tab.history', icon: History, scope: 'content' },
  { id: 'ministries', titleKey: 'admin.tab.leadership', icon: Users, scope: 'content' },
  { id: 'events', titleKey: 'admin.tab.events', icon: Calendar, scope: 'content' },
  { id: 'sermons', titleKey: 'admin.tab.sermons', icon: BookOpen, scope: 'content' },
  { id: 'library', titleKey: 'admin.tab.library', icon: FileText, scope: 'content' },
  { id: 'gallery', titleKey: 'admin.tab.gallery', icon: ImageIcon, scope: 'content' },
  { id: 'testimonials', titleKey: 'admin.tab.testimonials', icon: MessageSquareHeart, scope: 'content' },
  { id: 'finance', titleKey: 'admin.tab.finance', icon: Wallet, scope: 'finance' },
  { id: 'reports', titleKey: 'admin.tab.reports', icon: BarChart3, scope: 'any' },
  { id: 'contacts', titleKey: 'contact.title', icon: Mail, scope: 'content' },
  { id: 'activity', titleKey: 'admin.tab.activity', icon: Activity, scope: 'general' },
  { id: 'settings', titleKey: 'admin.tab.settings', icon: Settings, scope: 'general' },
];

export function AdminDashboardPage() {
  const {
    user,
    authReady,
    isSuperAdmin,
    isGeneralAdmin,
    isContentManager,
    isFinancialAdmin,
    isAnyStaff,
    adminRole,
    checkingRole,
    signInWithEmail,
    signInWithGoogle,
    resetPassword,
    resendVerificationEmail,
    refreshUserSession,
    logout,
  } = useAuth();
  const { lang, setLang, t, translateRole, formatDisplayDate } = useLanguage();
  const { navigate } = useRouter();
  const {
    settings,
    historyMilestones,
    ministries,
    events,
    sermons,
    testimonials,
    refreshSiteData,
  } = useSiteData();
  const { showToast } = useToast();

  // Login Gate States
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Dashboard States
  const [activeTab, setActiveTab] = useState<string>('overview');
  const [autoOpenGalleryUpload, setAutoOpenGalleryUpload] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [conversations, setConversations] = useState<ConversationThread[]>([]);
  const [notifications, setNotifications] = useState<PortalNotification[]>([]);
  const [prayerRequests, setPrayerRequests] = useState<PrayerRequest[]>([]);
  const [contactMessages, setContactMessages] = useState<ContactMessage[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUserRecord[]>([]);
  const [allMembers, setAllMembers] = useState<MemberProfile[]>([]);
  const [allAnnouncements, setAllAnnouncements] = useState<Announcement[]>([]);
  const [allLibraryDocs, setAllLibraryDocs] = useState<LibraryDocument[]>([]);
  const [allGalleryItems, setAllGalleryItems] = useState<GalleryItem[]>([]);
  const [allTestimonials, setAllTestimonials] = useState<Testimonial[]>([]);
  const [allFinanceTxs, setAllFinanceTxs] = useState<FinanceTransaction[]>([]);
  const [recentLogs, setRecentLogs] = useState<ActivityLog[]>([]);

  const visibleTabs = useMemo(() => {
    return ADMIN_TABS.filter((tab) => {
      if (tab.scope === 'any') return isAnyStaff;
      if (tab.scope === 'content') return isContentManager;
      if (tab.scope === 'general') return isGeneralAdmin;
      if (tab.scope === 'finance') return isFinancialAdmin;
      return false;
    });
  }, [isAnyStaff, isContentManager, isGeneralAdmin, isFinancialAdmin]);

  useEffect(() => {
    if (visibleTabs.length > 0 && !visibleTabs.some((tab) => tab.id === activeTab)) {
      setActiveTab(visibleTabs[0].id);
    }
  }, [visibleTabs, activeTab]);

  const loadAdminOnlyData = useCallback(async () => {
    if (!authReady || !isAnyStaff) return;
    const tasks: Promise<void>[] = [];
    const logErr = (label: string) => (err: unknown) => {
      console.warn(`Aviso ao carregar ${label} no painel administrativo:`, err);
    };

    if (isContentManager) {
      tasks.push(
        listConversationsForAdmin().then(setConversations).catch(logErr('conversas')),
        listNotificationsForAdmin().then(setNotifications).catch(logErr('notificações')),
        listPrayerRequests().then(setPrayerRequests).catch(logErr('pedidos de oração')),
        listContactMessages().then(setContactMessages).catch(logErr('contactos')),
        listAnnouncements('all').then(setAllAnnouncements).catch(logErr('avisos')),
        listLibraryDocuments('all').then(setAllLibraryDocs).catch(logErr('biblioteca')),
        listGalleryItems(true).then(setAllGalleryItems).catch(logErr('galeria')),
        listTestimonials(true).then(setAllTestimonials).catch(logErr('testemunhos'))
      );
    }

    if (isGeneralAdmin) {
      tasks.push(
        listAdminUsers().then(setAdminUsers).catch(logErr('administradores')),
        listAllMembers(300).then(setAllMembers).catch(logErr('membros')),
        listActivityLogs(15).then(setRecentLogs).catch(logErr('actividades'))
      );
    }

    if (isFinancialAdmin) {
      tasks.push(listFinanceTransactions(500).then(setAllFinanceTxs).catch(logErr('finanças')));
    }

    await Promise.allSettled(tasks);
  }, [authReady, isAnyStaff, isContentManager, isGeneralAdmin, isFinancialAdmin]);

  useEffect(() => {
    void loadAdminOnlyData();
  }, [loadAdminOnlyData]);

  const handleRefreshAll = async () => {
    await Promise.all([refreshSiteData(), loadAdminOnlyData()]);
  };

  const unreadInboxCount = useMemo(
    () => conversations.filter((c) => c.unreadByAdmin).length,
    [conversations]
  );

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const kpis = useMemo(() => {
    const activeMembers = allMembers.filter((m) => (m.status || 'active') === 'active').length;
    const inactiveMembers = allMembers.filter(
      (m) => m.status === 'inactive' || m.status === 'suspended'
    ).length;
    const pendingMembers = allMembers.filter((m) => m.status === 'pending').length;
    const publishedNotices = allAnnouncements.filter((a) => a.status === 'published').length;
    const upcomingEvents = events.filter(
      (e) => e.status === 'agendado' || e.status === 'em_curso'
    ).length;
    const pendingPrayers =
      prayerRequests.filter((p) => p.status === 'new').length +
      conversations.filter((c) => c.status === 'nova' || c.status === 'pendente').length;
    const mznIncome = allFinanceTxs
      .filter((tx) => tx.currency === 'MZN' && tx.type === 'income')
      .reduce((sum, tx) => sum + tx.amount, 0);
    const mznExpense = allFinanceTxs
      .filter((tx) => tx.currency === 'MZN' && tx.type === 'expense')
      .reduce((sum, tx) => sum + tx.amount, 0);

    return {
      totalMembers: allMembers.length,
      activeMembers,
      inactiveMembers,
      pendingMembers,
      publishedNotices,
      upcomingEvents,
      pendingPrayers,
      netBalanceMzn: mznIncome - mznExpense,
    };
  }, [allMembers, allAnnouncements, events, prayerRequests, conversations, allFinanceTxs]);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthSubmitting(true);
    try {
      if (forgotMode) {
        await resetPassword(loginEmail);
        showToast(
          lang === 'en'
            ? 'Password reset email sent. Check your inbox.'
            : 'E-mail de recuperação enviado. Verifique a sua caixa de entrada.'
        );
        setForgotMode(false);
      } else {
        await signInWithEmail(loginEmail, loginPassword);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (
        msg.includes('invalid-credential') ||
        msg.includes('wrong-password') ||
        msg.includes('user-not-found')
      ) {
        showToast(
          lang === 'en'
            ? 'Invalid administrator email or password.'
            : 'E-mail ou palavra-passe de administrador incorrectos.',
          'error'
        );
      } else {
        showToast(
          lang === 'en'
            ? 'Unable to complete sign in. Please verify your details.'
            : 'Não foi possível concluir a autenticação. Verifique os seus dados.',
          'error'
        );
      }
    } finally {
      setAuthSubmitting(false);
    }
  };

  if (!authReady || checkingRole) {
    return (
      <div className="min-h-screen bg-church-cream flex items-center justify-center p-6">
        <p className="text-sm text-church-muted">{t('common.loading')}</p>
      </div>
    );
  }

  // Protected Login Gate
  if (!user) {
    return (
      <div className="min-h-screen bg-church-cream flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-md w-full bg-white border border-church-beige rounded-xl p-7 sm:p-8 space-y-6 shadow-xs">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-church-muted hover:text-church-brown min-h-[36px]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {t('gateway.backToGateway')}
            </button>
            <div className="inline-flex items-center border border-church-beige rounded-lg bg-church-cream p-0.5">
              <button
                type="button"
                onClick={() => setLang('pt')}
                className={`px-2 py-1 text-[11px] font-bold rounded-md ${
                  lang === 'pt' ? 'bg-church-brown text-white' : 'text-church-muted'
                }`}
              >
                PT
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-1 text-[11px] font-bold rounded-md ${
                  lang === 'en' ? 'bg-church-brown text-white' : 'text-church-muted'
                }`}
              >
                EN
              </button>
            </div>
          </div>

          <div className="flex justify-center pt-1">
            <ChurchLogo logoUrl={settings.logoUrl} size="lg" variant="dark" />
          </div>

          <div className="text-center space-y-1.5">
            <p className="text-[11px] uppercase tracking-[0.2em] text-church-gold font-bold">
              {lang === 'en' ? 'Private Portal' : 'Área Privada'}
            </p>
            <h1 className="font-serif text-3xl font-semibold text-church-brown">
              {forgotMode
                ? lang === 'en'
                  ? 'Password Recovery'
                  : 'Recuperar Palavra-passe'
                : lang === 'en'
                  ? 'Administrator Login'
                  : 'Login do Administrador'}
            </h1>
            <p className="text-xs sm:text-sm text-church-muted leading-relaxed">
              {lang === 'en'
                ? 'Restricted to authorized leadership of Ministério Reavivamento, Cura e Libertação.'
                : 'Acesso reservado à liderança autorizada do Ministério Reavivamento, Cura e Libertação.'}
            </p>
          </div>

          <form onSubmit={(e) => void handleEmailLogin(e)} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-church-brown mb-1">
                {t('common.email')}
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@igreja.org"
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-church-cream/60 border border-church-beige rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-church-gold/40"
              />
            </div>

            {!forgotMode && (
              <div>
                <label className="block text-xs font-semibold text-church-brown mb-1">
                  {lang === 'en' ? 'Password' : 'Palavra-passe'}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full min-h-[44px] px-3.5 py-2.5 pr-11 bg-church-cream/60 border border-church-beige rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-church-gold/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 px-3 flex items-center text-church-muted hover:text-church-brown"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 bg-church-brown hover:bg-church-brown-soft disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[46px]"
            >
              {forgotMode ? (
                <KeyRound className="w-4 h-4 text-emerald-300" />
              ) : (
                <Lock className="w-4 h-4 text-emerald-300" />
              )}
              {authSubmitting
                ? t('common.loading')
                : forgotMode
                  ? lang === 'en'
                    ? 'Send Reset Link'
                    : 'Enviar Ligação'
                  : lang === 'en'
                    ? 'Sign In'
                    : 'Entrar no Painel'}
            </button>
          </form>

          {!forgotMode ? (
            <>
              <div className="flex items-center gap-3 text-[11px] text-church-muted">
                <div className="flex-1 h-px bg-church-beige" />
                <span>{lang === 'en' ? 'OR' : 'OU'}</span>
                <div className="flex-1 h-px bg-church-beige" />
              </div>

              <button
                type="button"
                onClick={async () => {
                  try {
                    await signInWithGoogle();
                  } catch {
                    showToast(t('common.errorGeneric'), 'error');
                  }
                }}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-5 bg-church-cream hover:bg-church-beige-light border border-church-beige text-church-brown text-xs font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[44px]"
              >
                {lang === 'en' ? 'Sign In with Google' : 'Iniciar Sessão com Google'}
              </button>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => setForgotMode(true)}
                  className="text-xs font-semibold text-church-muted hover:text-church-brown underline"
                >
                  {lang === 'en' ? 'Forgot password?' : 'Esqueceu a palavra-passe?'}
                </button>
              </div>
            </>
          ) : (
            <div className="text-center pt-2 border-t border-church-beige">
              <button
                type="button"
                onClick={() => setForgotMode(false)}
                className="text-xs font-semibold text-church-brown underline"
              >
                {t('common.back')}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!user.emailVerified) {
    return (
      <div className="min-h-screen bg-church-cream flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-lg w-full bg-white border border-church-beige rounded-xl p-8 text-center space-y-5">
          <Mail className="w-10 h-10 text-church-gold mx-auto" />
          <h1 className="font-serif text-2xl font-semibold text-church-brown">
            {lang === 'en' ? 'Email Verification Required' : 'Verificação de E-mail Necessária'}
          </h1>
          <p className="text-sm text-church-muted leading-relaxed">
            {lang === 'en'
              ? `For security, your email (${user.email}) must be verified before accessing private church records.`
              : `Por segurança, o e-mail (${user.email}) deve ser verificado antes de aceder ao painel administrativo.`}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={async () => {
                await refreshUserSession();
                showToast(t('common.savedSuccess'));
              }}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 bg-church-gold text-white text-xs font-bold uppercase tracking-wider rounded-lg"
            >
              <RefreshCw className="w-4 h-4" />
              {lang === 'en' ? 'I Have Verified' : 'Já Verifiquei'}
            </button>
            <button
              type="button"
              onClick={async () => {
                try {
                  await resendVerificationEmail();
                  showToast(lang === 'en' ? 'Verification email sent.' : 'E-mail reenviado.');
                } catch {
                  showToast(t('common.errorGeneric'), 'error');
                }
              }}
              className="min-h-[44px] px-5 border border-church-beige text-church-brown text-xs font-bold uppercase tracking-wider rounded-lg"
            >
              {lang === 'en' ? 'Resend Email' : 'Reenviar E-mail'}
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 bg-church-brown text-white text-xs font-bold uppercase tracking-wider rounded-lg"
            >
              <LogOut className="w-4 h-4" />
              {t('common.logout')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isAnyStaff) {
    return (
      <div className="min-h-screen bg-church-cream flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-lg w-full bg-white border border-church-beige rounded-xl p-8 text-center space-y-5">
          <Lock className="w-10 h-10 text-church-gold mx-auto" />
          <h1 className="font-serif text-2xl font-semibold text-church-brown">
            {lang === 'en'
              ? 'Unauthorized Administrator Access'
              : 'Acesso Administrativo Não Autorizado'}
          </h1>
          <p className="text-sm text-church-muted leading-relaxed">
            {lang === 'en' ? 'The account' : 'A conta'}{' '}
            <strong className="text-church-brown">{user.email}</strong>{' '}
            {lang === 'en'
              ? 'does not have staff permissions for this ministry.'
              : 'não possui permissões administrativas neste ministério.'}
          </p>
          <div className="bg-church-cream border border-church-beige rounded-lg p-3 text-xs text-church-muted">
            <p className="mb-1 font-semibold text-church-brown">UID:</p>
            <code className="font-mono break-all select-all">{user.uid}</code>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => void logout()}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 bg-church-brown text-white text-xs font-bold uppercase tracking-wider rounded-lg"
            >
              <LogOut className="w-4 h-4" />
              {t('common.logout')}
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="min-h-[44px] px-5 border border-church-beige text-church-brown text-xs font-bold uppercase tracking-wider rounded-lg"
            >
              {t('gateway.backToGateway')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-church-cream text-church-ink flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <div className="lg:hidden sticky top-0 z-30 h-[52px] bg-white border-b border-church-beige px-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          aria-label="Abrir menu administrativo"
          className="inline-flex items-center gap-1.5 px-2.5 border border-church-beige rounded-lg text-xs font-semibold min-h-[40px] text-church-brown shrink-0"
        >
          <Menu className="w-4 h-4" />
          <span>{lang === 'en' ? 'Menu' : 'Menu'}</span>
        </button>
        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center border border-church-beige rounded-lg bg-church-cream p-0.5">
            <button
              type="button"
              onClick={() => setLang('pt')}
              className={`px-2 py-1 text-[11px] font-bold rounded min-h-[30px] ${
                lang === 'pt' ? 'bg-church-brown text-white' : 'text-church-muted'
              }`}
            >
              PT
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-2 py-1 text-[11px] font-bold rounded min-h-[30px] ${
                lang === 'en' ? 'bg-church-brown text-white' : 'text-church-muted'
              }`}
            >
              EN
            </button>
          </div>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-xs font-semibold text-church-brown underline px-1 whitespace-nowrap"
          >
            {lang === 'en' ? 'Portals' : 'Portais'}
          </button>
        </div>
      </div>

      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 max-w-[85vw] bg-church-brown text-white flex flex-col transition-transform lg:static lg:translate-x-0 shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between">
          <ChurchLogo logoUrl={settings.logoUrl} size="sm" variant="light" />
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-2 text-white/80"
            aria-label={t('nav.closeMenu')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-2.5 space-y-0.5">
          {visibleTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium text-left transition-colors min-h-[40px] ${
                  active
                    ? 'bg-church-gold text-white font-semibold'
                    : 'text-white/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{t(tab.titleKey)}</span>
                </span>
                {tab.id === 'inbox' && unreadInboxCount > 0 && (
                  <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-white text-church-brown tabular-nums">
                    {unreadInboxCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-white/10 space-y-2.5">
          <div className="text-xs text-white/75 truncate">
            <span className="block text-white font-medium truncate">
              {user.displayName || user.email}
            </span>
            <span className="text-[11px] text-emerald-300">
              {translateRole(adminRole || 'admin')}
            </span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex-1 min-h-[38px] py-1.5 px-2.5 bg-white/10 hover:bg-white/20 text-xs font-semibold rounded-lg text-center"
            >
              {lang === 'en' ? 'Portals' : 'Portais'}
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="min-h-[38px] inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 border border-white/20 hover:border-emerald-300 text-xs font-semibold rounded-lg"
            >
              <LogOut className="w-3.5 h-3.5" />
              {lang === 'en' ? 'Out' : 'Sair'}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 p-3.5 sm:p-5 lg:p-6 max-w-7xl w-full mx-auto">
        <div className="mb-4 pb-3 border-b border-church-beige flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.2em] text-church-gold font-semibold">
              {t('admin.title')} · {translateRole(adminRole || 'admin')}
            </p>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-church-brown truncate">
              {(() => {
                const current = ADMIN_TABS.find((tab) => tab.id === activeTab);
                return current ? t(current.titleKey) : '';
              })()}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isContentManager && (
              <button
                type="button"
                onClick={() => setActiveTab('inbox')}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-church-beige hover:border-church-gold rounded-lg text-xs font-semibold text-church-brown min-h-[40px]"
              >
                <Bell className="w-4 h-4 text-church-gold" />
                <span className="font-mono tabular-nums">{unreadNotificationsCount}</span>
              </button>
            )}

            <div className="hidden lg:inline-flex items-center border border-church-beige rounded-lg bg-white p-0.5">
              <button
                type="button"
                onClick={() => setLang('pt')}
                className={`px-2.5 py-1 text-xs font-bold rounded-md ${
                  lang === 'pt' ? 'bg-church-brown text-white' : 'text-church-muted'
                }`}
              >
                PT
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1 text-xs font-bold rounded-md ${
                  lang === 'en' ? 'bg-church-brown text-white' : 'text-church-muted'
                }`}
              >
                EN
              </button>
            </div>

            {isContentManager && activeTab !== 'gallery' && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('gallery');
                  setAutoOpenGalleryUpload(true);
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-church-gold hover:bg-church-gold-dark text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[40px]"
              >
                {lang === 'en' ? '+ UPLOAD MEDIA' : '+ CARREGAR MÉDIA'}
              </button>
            )}
          </div>
        </div>

        {/* OVERVIEW (Section A) */}
        {activeTab === 'overview' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
              {isGeneralAdmin && (
                <>
                  <div className="bg-white border border-church-beige rounded-xl p-3.5">
                    <p className="text-[11px] text-church-muted">{t('admin.kpi.totalMembers')}</p>
                    <p className="text-xl sm:text-2xl font-semibold text-church-brown mt-0.5 tabular-nums">
                      {kpis.totalMembers}
                    </p>
                  </div>
                  <div className="bg-white border border-church-beige rounded-xl p-3.5">
                    <p className="text-[11px] text-church-muted">{t('admin.kpi.activeMembers')}</p>
                    <p className="text-xl sm:text-2xl font-semibold text-emerald-700 mt-0.5 tabular-nums">
                      {kpis.activeMembers}
                    </p>
                  </div>
                  <div className="bg-white border border-church-beige rounded-xl p-3.5">
                    <p className="text-[11px] text-church-muted">{t('admin.kpi.inactiveMembers')}</p>
                    <p className="text-xl sm:text-2xl font-semibold text-slate-700 mt-0.5 tabular-nums">
                      {kpis.inactiveMembers}
                    </p>
                  </div>
                  <div className="bg-white border border-church-beige rounded-xl p-3.5">
                    <p className="text-[11px] text-church-muted">{t('admin.kpi.pendingMembers')}</p>
                    <p className="text-xl sm:text-2xl font-semibold text-sky-700 mt-0.5 tabular-nums">
                      {kpis.pendingMembers}
                    </p>
                  </div>
                </>
              )}

              {isContentManager && (
                <>
                  <div className="bg-white border border-church-beige rounded-xl p-3.5">
                    <p className="text-[11px] text-church-muted">{t('admin.kpi.announcements')}</p>
                    <p className="text-xl sm:text-2xl font-semibold text-church-brown mt-0.5 tabular-nums">
                      {kpis.publishedNotices}
                    </p>
                  </div>
                  <div className="bg-white border border-church-beige rounded-xl p-3.5">
                    <p className="text-[11px] text-church-muted">{t('admin.kpi.upcomingEvents')}</p>
                    <p className="text-xl sm:text-2xl font-semibold text-church-gold mt-0.5 tabular-nums">
                      {kpis.upcomingEvents}
                    </p>
                  </div>
                  <div className="bg-white border border-church-beige rounded-xl p-3.5">
                    <p className="text-[11px] text-church-muted">{t('admin.kpi.pendingPrayers')}</p>
                    <p className="text-xl sm:text-2xl font-semibold text-sky-800 mt-0.5 tabular-nums">
                      {kpis.pendingPrayers}
                    </p>
                  </div>
                </>
              )}

              {isFinancialAdmin && (
                <div className="bg-white border border-church-beige rounded-xl p-3.5">
                  <p className="text-[11px] text-church-muted">{t('admin.kpi.netBalance')} (MZN)</p>
                  <p
                    className={`text-lg sm:text-xl font-semibold mt-0.5 tabular-nums ${
                      kpis.netBalanceMzn >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {kpis.netBalanceMzn.toLocaleString('pt-PT', { minimumFractionDigits: 2 })} MZN
                  </p>
                </div>
              )}
            </div>

            {/* Quick actions */}
            <div className="bg-white border border-church-beige rounded-xl p-5">
              <h3 className="font-serif text-lg font-semibold text-church-brown mb-3">
                {t('admin.quickActions')}
              </h3>
              <div className="flex flex-wrap gap-2">
                {isContentManager && (
                  <>
                    <button
                      onClick={() => setActiveTab('announcements')}
                      className="min-h-[44px] px-4 rounded-lg bg-church-gold text-white text-xs font-semibold"
                    >
                      {t('ann.new')}
                    </button>
                    <button
                      onClick={() => setActiveTab('events')}
                      className="min-h-[44px] px-4 rounded-lg border border-church-beige text-church-brown text-xs font-semibold"
                    >
                      {t('admin.tab.events')}
                    </button>
                    <button
                      onClick={() => setActiveTab('inbox')}
                      className="min-h-[44px] px-4 rounded-lg border border-church-beige text-church-brown text-xs font-semibold"
                    >
                      {t('admin.tab.inbox')} ({unreadInboxCount})
                    </button>
                  </>
                )}
                {isGeneralAdmin && (
                  <button
                    onClick={() => setActiveTab('members')}
                    className="min-h-[44px] px-4 rounded-lg border border-church-beige text-church-brown text-xs font-semibold"
                  >
                    {t('admin.tab.members')}
                  </button>
                )}
                {isFinancialAdmin && (
                  <button
                    onClick={() => setActiveTab('finance')}
                    className="min-h-[44px] px-4 rounded-lg bg-church-brown text-white text-xs font-semibold"
                  >
                    {t('admin.tab.finance')}
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {isContentManager && (
                <div className="bg-white border border-church-beige rounded-xl p-5">
                  <h3 className="font-serif text-lg font-semibold text-church-brown mb-3">
                    {t('admin.importantNotifications')}
                  </h3>
                  {notifications.length === 0 ? (
                    <p className="text-sm text-church-muted">{t('common.noResults')}</p>
                  ) : (
                    <div className="divide-y divide-church-beige/60">
                      {notifications.slice(0, 6).map((n) => (
                        <div key={n.id} className="py-2.5">
                          <p className="text-sm font-medium text-church-ink">{n.title}</p>
                          <p className="text-xs text-church-muted line-clamp-1">{n.preview}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {isGeneralAdmin && (
                <div className="bg-white border border-church-beige rounded-xl p-5">
                  <h3 className="font-serif text-lg font-semibold text-church-brown mb-3">
                    {t('admin.recentActivity')}
                  </h3>
                  {recentLogs.length === 0 ? (
                    <p className="text-sm text-church-muted">{t('common.noResults')}</p>
                  ) : (
                    <div className="divide-y divide-church-beige/60">
                      {recentLogs.slice(0, 6).map((l) => (
                        <div key={l.id} className="py-2.5 flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm text-church-ink truncate">{l.summary}</p>
                            <p className="text-[11px] text-church-muted">{l.actorEmail}</p>
                          </div>
                          <span className="text-[11px] text-church-muted whitespace-nowrap">
                            {formatDisplayDate(l.createdAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'inbox' && isContentManager && (
          <AdminInboxTab
            threads={conversations}
            notifications={notifications}
            testimonials={allTestimonials.length > 0 ? allTestimonials : testimonials}
            onRefresh={handleRefreshAll}
          />
        )}
        {activeTab === 'members' && isGeneralAdmin && <AdminMembersTab />}
        {activeTab === 'announcements' && isContentManager && <AdminAnnouncementsTab />}
        {activeTab === 'general' && isContentManager && (
          <AdminGeneralSettingsTab settings={settings} onRefresh={handleRefreshAll} />
        )}
        {activeTab === 'history' && isContentManager && (
          <AdminHistoryTab
            settings={settings}
            milestones={historyMilestones}
            onRefresh={handleRefreshAll}
          />
        )}
        {activeTab === 'ministries' && isContentManager && (
          <AdminMinistriesTab ministries={ministries} onRefresh={handleRefreshAll} />
        )}
        {activeTab === 'events' && isContentManager && (
          <AdminEventsTab events={events} onRefresh={handleRefreshAll} />
        )}
        {activeTab === 'sermons' && isContentManager && (
          <AdminSermonsTab sermons={sermons} onRefresh={handleRefreshAll} />
        )}
        {activeTab === 'library' && isContentManager && (
          <AdminLibraryTab docs={allLibraryDocs} onRefresh={handleRefreshAll} />
        )}
        {activeTab === 'gallery' && isContentManager && (
          <AdminGalleryTab
            items={allGalleryItems}
            onRefresh={handleRefreshAll}
            autoOpenUpload={autoOpenGalleryUpload}
            onConsumedAutoOpen={() => setAutoOpenGalleryUpload(false)}
          />
        )}
        {activeTab === 'testimonials' && isContentManager && (
          <AdminTestimonialsTab
            testimonials={allTestimonials.length > 0 ? allTestimonials : testimonials}
            onRefresh={handleRefreshAll}
          />
        )}
        {activeTab === 'finance' && isFinancialAdmin && <AdminFinanceTab />}
        {activeTab === 'reports' && (
          <AdminReportsTab
            members={allMembers}
            announcements={allAnnouncements}
            events={events}
            sermons={sermons}
            libraryDocs={allLibraryDocs}
            galleryItems={allGalleryItems}
            testimonials={allTestimonials.length > 0 ? allTestimonials : testimonials}
            prayerRequests={prayerRequests}
            conversations={conversations}
            financeTxs={allFinanceTxs}
            isGeneralAdmin={isGeneralAdmin}
            isContentManager={isContentManager}
            isFinancialAdmin={isFinancialAdmin}
          />
        )}
        {activeTab === 'contacts' && isContentManager && (
          <AdminContactsTab
            settings={settings}
            messages={contactMessages}
            onRefresh={handleRefreshAll}
          />
        )}
        {activeTab === 'activity' && isGeneralAdmin && <AdminActivityTab />}
        {activeTab === 'settings' && isGeneralAdmin && (
          <AdminSettingsTab
            admins={adminUsers}
            isSuperAdmin={isSuperAdmin}
            onRefresh={handleRefreshAll}
          />
        )}
      </div>
    </div>
  );
}
