import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  Crown,
  Eye,
  EyeOff,
  FileText,
  Globe,
  History,
  Image as ImageIcon,
  Inbox,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  MessageSquareHeart,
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
import { mapFirebaseAuthError } from '../../utils/authErrors';
import {
  subscribeToActivityLogs,
  subscribeToAdminAnnouncements,
  subscribeToAdminGalleryItems,
  subscribeToAdminLibraryDocuments,
  subscribeToAdminTestimonials,
  subscribeToAdminUsers,
  subscribeToAllMembers,
  subscribeToContactMessages,
  subscribeToConversationsForAdmin,
  subscribeToFinanceTransactions,
  subscribeToNotificationsForAdmin,
  subscribeToPrayerRequests,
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
import { AdminOwnerControlTab } from './AdminOwnerControlTab';

type TabScope = 'any' | 'content' | 'general' | 'finance' | 'owner' | 'members' | 'activity' | 'settings' | 'reports' | 'prayers' | 'messages' | 'testimonials';

interface AdminTabDef {
  id: string;
  titleKey: string;
  titlePt?: string;
  titleEn?: string;
  icon: React.ComponentType<{ className?: string }>;
  scope: TabScope;
}

const ADMIN_TABS: AdminTabDef[] = [
  { id: 'overview', titleKey: 'admin.tab.overview', icon: LayoutDashboard, scope: 'any' },
  { id: 'inbox', titleKey: 'admin.tab.inbox', icon: Inbox, scope: 'messages' },
  { id: 'members', titleKey: 'admin.tab.members', icon: UserCog, scope: 'members' },
  { id: 'announcements', titleKey: 'admin.tab.announcements', icon: Megaphone, scope: 'content' },
  { id: 'general', titleKey: 'admin.tab.homepage', icon: Globe, scope: 'content' },
  { id: 'history', titleKey: 'admin.tab.history', icon: History, scope: 'content' },
  { id: 'ministries', titleKey: 'admin.tab.leadership', icon: Users, scope: 'content' },
  { id: 'events', titleKey: 'admin.tab.events', icon: Calendar, scope: 'content' },
  { id: 'sermons', titleKey: 'admin.tab.sermons', icon: BookOpen, scope: 'content' },
  { id: 'library', titleKey: 'admin.tab.library', icon: FileText, scope: 'content' },
  { id: 'gallery', titleKey: 'admin.tab.gallery', icon: ImageIcon, scope: 'content' },
  { id: 'testimonials', titleKey: 'admin.tab.testimonials', icon: MessageSquareHeart, scope: 'testimonials' },
  { id: 'finance', titleKey: 'admin.tab.finance', icon: Wallet, scope: 'finance' },
  { id: 'reports', titleKey: 'admin.tab.reports', icon: BarChart3, scope: 'reports' },
  { id: 'contacts', titleKey: 'contact.title', icon: Mail, scope: 'messages' },
  { id: 'activity', titleKey: 'admin.tab.activity', icon: Activity, scope: 'activity' },
  { id: 'owner', titleKey: 'admin.tab.settings', titlePt: 'Centro do Proprietário', titleEn: 'Owner Control Center', icon: Crown, scope: 'owner' },
  { id: 'settings', titleKey: 'admin.tab.settings', icon: Settings, scope: 'settings' },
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
    isDeactivatedAdmin,
    hasModulePermission,
    adminRole,
    checkingRole,
    signInWithEmail,
    resetPassword,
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
    isOnline,
    syncError,
    refreshSiteData,
  } = useSiteData();
  const { showToast } = useToast();

  // Login Gate States
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authErrorText, setAuthErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setAuthErrorText(null);
    }
  }, [user]);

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
      if (tab.scope === 'owner') return isSuperAdmin;
      if (tab.scope === 'finance') return isSuperAdmin || hasModulePermission('finance', 'view');
      if (tab.scope === 'members') return isSuperAdmin || hasModulePermission('members', 'view');
      if (tab.scope === 'activity') return isSuperAdmin || hasModulePermission('activity', 'view');
      if (tab.scope === 'settings') return isSuperAdmin || hasModulePermission('settings', 'view');
      if (tab.scope === 'reports') return isSuperAdmin || hasModulePermission('reports', 'view');
      if (tab.scope === 'messages') return isSuperAdmin || hasModulePermission('messages', 'view') || hasModulePermission('prayers', 'view');
      if (tab.scope === 'testimonials') return isSuperAdmin || hasModulePermission('testimonials', 'view');
      if (tab.scope === 'content') return isSuperAdmin || hasModulePermission('content', 'view');
      if (tab.scope === 'general') return isGeneralAdmin;
      return false;
    });
  }, [isAnyStaff, isSuperAdmin, isGeneralAdmin, hasModulePermission]);

  useEffect(() => {
    if (visibleTabs.length > 0 && !visibleTabs.some((tab) => tab.id === activeTab)) {
      setActiveTab(visibleTabs[0].id);
    }
  }, [visibleTabs, activeTab]);

  const seenConversationIdsRef = useRef<Set<string> | null>(null);
  const seenPrayerIdsRef = useRef<Set<string> | null>(null);
  const [adminSyncKey, setAdminSyncKey] = useState(0);

  // Real-time role-scoped Firestore subscriptions (cleaned up automatically on unmount/role change)
  useEffect(() => {
    if (!authReady || !isAnyStaff) {
      seenConversationIdsRef.current = null;
      seenPrayerIdsRef.current = null;
      return;
    }

    const unsubs: Array<() => void> = [];
    let serviceWarned = false;
    const logErr = (label: string) => (err: unknown) => {
      const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
      if (
        msg.includes('permission denied on the service') ||
        msg.includes('client is offline') ||
        msg.includes('does not exist') ||
        msg.includes('not-found')
      ) {
        if (!serviceWarned) {
          serviceWarned = true;
          console.warn(
            'Cloud Firestore indisponível no painel administrativo: crie a base de dados (default) e publique as regras na Consola Firebase.'
          );
        }
        return;
      }
      console.warn(`Aviso de sincronização (${label}) no painel administrativo:`, err);
    };

    const canContent = isSuperAdmin || hasModulePermission('content', 'view');
    const canMessages = isSuperAdmin || hasModulePermission('messages', 'view') || hasModulePermission('prayers', 'view');
    const canTestimonials = isSuperAdmin || hasModulePermission('testimonials', 'view');
    const canMembers = isSuperAdmin || hasModulePermission('members', 'view');
    const canActivity = isSuperAdmin || hasModulePermission('activity', 'view');
    const canFinance = isSuperAdmin || hasModulePermission('finance', 'view');

    if (canMessages) {
      unsubs.push(
        subscribeToConversationsForAdmin((rows) => {
          if (seenConversationIdsRef.current) {
            const addedUnread = rows.find(
              (r) => !seenConversationIdsRef.current!.has(r.id) && r.unreadByAdmin
            );
            if (addedUnread) {
              showToast(
                lang === 'en'
                  ? `New message: ${addedUnread.subject}`
                  : `Nova mensagem recebida: ${addedUnread.subject}`
              );
            }
          }
          seenConversationIdsRef.current = new Set(rows.map((r) => r.id));
          setConversations(rows);
        }, logErr('conversas')),
        subscribeToNotificationsForAdmin(setNotifications, logErr('notificações')),
        subscribeToPrayerRequests((rows) => {
          if (seenPrayerIdsRef.current) {
            const added = rows.find(
              (r) => !seenPrayerIdsRef.current!.has(r.id) && r.status === 'new'
            );
            if (added) {
              const sender = added.fullName?.trim() || (lang === 'en' ? 'a member' : 'um membro');
              showToast(
                lang === 'en'
                  ? `New prayer request from ${sender}`
                  : `Novo pedido de oração de ${sender}`
              );
            }
          }
          seenPrayerIdsRef.current = new Set(rows.map((r) => r.id));
          setPrayerRequests(rows);
        }, logErr('pedidos de oração')),
        subscribeToContactMessages(setContactMessages, logErr('contactos'))
      );
    }

    if (canContent) {
      unsubs.push(
        subscribeToAdminAnnouncements(setAllAnnouncements, logErr('avisos')),
        subscribeToAdminLibraryDocuments(setAllLibraryDocs, logErr('biblioteca')),
        subscribeToAdminGalleryItems(setAllGalleryItems, logErr('galeria'))
      );
    }

    if (canTestimonials) {
      unsubs.push(subscribeToAdminTestimonials(setAllTestimonials, logErr('testemunhos')));
    }

    if (isSuperAdmin || isGeneralAdmin) {
      unsubs.push(subscribeToAdminUsers(setAdminUsers, logErr('administradores')));
    }

    if (canMembers || isSuperAdmin) {
      unsubs.push(subscribeToAllMembers(setAllMembers, logErr('membros'), 300));
    }

    if (canActivity || isSuperAdmin) {
      unsubs.push(subscribeToActivityLogs(setRecentLogs, logErr('actividades'), 15));
    }

    if (canFinance) {
      unsubs.push(subscribeToFinanceTransactions(setAllFinanceTxs, logErr('finanças'), 500));
    }

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, [authReady, isAnyStaff, isSuperAdmin, isGeneralAdmin, hasModulePermission, adminSyncKey, lang, showToast]);

  const loadAdminOnlyData = useCallback(async () => {
    setAdminSyncKey((k) => k + 1);
  }, []);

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
    setAuthErrorText(null);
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
      const mapped = mapFirebaseAuthError(err, lang);
      setAuthErrorText(mapped.message);
      showToast(mapped.message, 'error');
    } finally {
      setAuthSubmitting(false);
    }
  };

  if (!authReady || checkingRole) {
    return (
      <div className="min-h-screen bg-transparent flex flex-col items-center justify-center gap-3 p-6">
        <Loader2 className="w-7 h-7 animate-spin text-church-gold" />
        <p className="text-sm font-medium text-church-muted">
          {checkingRole
            ? lang === 'en'
              ? 'Verifying administrator permissions...'
              : 'A verificar permissões administrativas...'
            : lang === 'en'
              ? 'Verifying your session...'
              : 'A verificar a sua sessão...'}
        </p>
      </div>
    );
  }

  // Protected Login Gate
  if (!user) {
    return (
      <div className="min-h-screen bg-transparent flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-md w-full bg-white/94 backdrop-blur-[1px] border border-[#E5D4AC] rounded-xl p-7 sm:p-8 space-y-6 shadow-[0_6px_24px_rgba(31,27,22,0.06)]">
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

          <div className="flex flex-col items-center justify-center pt-1 gap-2">
            <ChurchLogo logoUrl={settings.logoUrl} size="lg" variant="dark" showText={false} />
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

          {authErrorText && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <p className="leading-relaxed">{authErrorText}</p>
              </div>
            </div>
          )}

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
                <KeyRound className="w-4 h-4 text-[#E5C97B]" />
              ) : (
                <Lock className="w-4 h-4 text-[#E5C97B]" />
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
            <div className="space-y-2.5 pt-2 border-t border-church-beige text-center">
              <button
                type="button"
                onClick={() => {
                  setForgotMode(true);
                  setAuthErrorText(null);
                }}
                className="text-xs font-semibold text-church-muted hover:text-church-brown underline"
              >
                {lang === 'en' ? 'Forgot password?' : 'Esqueceu a palavra-passe?'}
              </button>
              <p className="text-[11px] text-church-muted leading-relaxed">
                {lang === 'en'
                  ? 'Previously signed in without a password? Use "Forgot password?" to set one and keep your existing permissions.'
                  : 'Entrava anteriormente sem palavra-passe? Utilize "Esqueceu a palavra-passe?" para definir uma e manter as suas permissões.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2 pt-2 border-t border-church-beige text-center">
              <p className="text-[11px] text-church-muted leading-relaxed">
                {lang === 'en'
                  ? 'Enter your administrator email to receive a secure link to create or reset your password.'
                  : 'Introduza o seu e-mail de administrador para receber uma ligação segura para criar ou redefinir a sua palavra-passe.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setForgotMode(false);
                  setAuthErrorText(null);
                }}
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

  if (!isAnyStaff) {
    return (
      <div className="min-h-screen bg-transparent flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-lg w-full bg-white border border-church-beige rounded-xl p-8 text-center space-y-5">
          <Lock className="w-10 h-10 text-church-gold mx-auto" />
          <h1 className="font-serif text-2xl font-semibold text-church-brown">
            {isDeactivatedAdmin
              ? lang === 'en'
                ? 'Administrative Account Deactivated'
                : 'Conta Administrativa Desactivada'
              : lang === 'en'
                ? 'Unauthorized Administrator Access'
                : 'Acesso Administrativo Não Autorizado'}
          </h1>
          <p className="text-sm text-church-muted leading-relaxed">
            {isDeactivatedAdmin
              ? lang === 'en'
                ? `Your administrative access for ${user.email} has been deactivated by the Super Administrator.`
                : `O acesso administrativo da conta ${user.email} foi desactivado pelo Super Administrador.`
              : (
                <>
                  {lang === 'en' ? 'The account' : 'A conta'}{' '}
                  <strong className="text-church-brown">{user.email}</strong>{' '}
                  {lang === 'en'
                    ? 'does not have staff permissions for this ministry.'
                    : 'não possui permissões administrativas neste ministério.'}
                </>
              )}
          </p>
          <div className="bg-church-cream border border-church-beige rounded-lg p-3 text-xs text-church-muted">
            <p className="mb-1 font-semibold text-church-brown">UID:</p>
            <code className="font-mono break-all select-all">{user.uid}</code>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/area-dos-membros')}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 bg-church-gold text-white text-xs font-bold uppercase tracking-wider rounded-lg"
            >
              {lang === 'en' ? 'Member Portal' : 'Área dos Membros'}
            </button>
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
    <div className="min-h-screen bg-transparent text-[#1F1B16] flex flex-col lg:flex-row">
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

      {/* Light-Mode Ivory & Gold Admin Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-56 max-w-[85vw] bg-white/95 backdrop-blur-xs border-r border-[#E8E1D2] text-[#1F1B16] flex flex-col transition-transform lg:static lg:translate-x-0 shrink-0 ${
          sidebarOpen ? 'translate-x-0 shadow-lg lg:shadow-none' : '-translate-x-full'
        }`}
      >
        <div className="px-3 py-2.5 border-b border-[#E8E1D2] flex items-center justify-between gap-2">
          <ChurchLogo logoUrl={settings.logoUrl} size="sm" variant="dark" />
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-[#5E5649] hover:bg-[#FAF8F4]"
            aria-label={t('nav.closeMenu')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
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
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[12px] text-left transition-colors min-h-[34px] ${
                  active
                    ? 'bg-[#FBF7EE] text-[#9A6F18] font-semibold border border-[#E5D4AC]/70'
                    : 'text-[#5E5649] font-medium hover:bg-[#FAF8F4] hover:text-[#1F1B16]'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#9A6F18]' : 'text-[#7D7465]'}`} />
                  <span className="truncate">
                    {tab.titlePt && tab.titleEn
                      ? lang === 'en'
                        ? tab.titleEn
                        : tab.titlePt
                      : t(tab.titleKey)}
                  </span>
                </span>
                {tab.id === 'inbox' && unreadInboxCount > 0 && (
                  <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#9A6F18] text-white tabular-nums">
                    {unreadInboxCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-2.5 border-t border-[#E8E1D2] space-y-1.5 bg-[#FAF8F4]/80">
          <div className="px-1 text-[11.5px] truncate">
            <span className="block text-[#1F1B16] font-semibold truncate">
              {user.displayName || user.email}
            </span>
            <span className="text-[10.5px] font-medium text-[#9A6F18]">
              {translateRole(adminRole || 'admin')}
            </span>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex-1 min-h-[32px] py-1 px-2 bg-white hover:bg-[#F3EFE6] border border-[#E8E1D2] text-[#1F1B16] text-[11.5px] font-medium rounded-lg text-center transition-colors"
            >
              {lang === 'en' ? 'Portals' : 'Portais'}
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="min-h-[32px] inline-flex items-center justify-center gap-1 py-1 px-2 bg-white border border-[#E8E1D2] hover:border-[#DC2626] hover:text-[#DC2626] text-[#5E5649] text-[11.5px] font-medium rounded-lg transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              {lang === 'en' ? 'Out' : 'Sair'}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 p-3 sm:p-4 max-w-[1440px] w-full mx-auto">
        <div className="mb-3 pb-2.5 border-b border-church-beige flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="min-w-0">
            <p className="text-[10.5px] uppercase tracking-[0.18em] text-church-gold font-semibold">
              {t('admin.title')} · {translateRole(adminRole || 'admin')}
            </p>
            <h1 className="font-serif text-xl sm:text-[23px] font-semibold text-church-brown truncate leading-tight">
              {(() => {
                const current = ADMIN_TABS.find((tab) => tab.id === activeTab);
                if (!current) return '';
                if (current.titlePt && current.titleEn) {
                  return lang === 'en' ? current.titleEn : current.titlePt;
                }
                return t(current.titleKey);
              })()}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {isContentManager && (
              <button
                type="button"
                onClick={() => setActiveTab('inbox')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-church-beige hover:border-church-gold rounded-lg text-xs font-semibold text-church-brown min-h-[34px]"
              >
                <Bell className="w-3.5 h-3.5 text-church-gold" />
                <span className="font-mono tabular-nums">{unreadNotificationsCount}</span>
              </button>
            )}

            <div className="hidden lg:inline-flex items-center border border-church-beige rounded-lg bg-white p-0.5">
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

            {isContentManager && activeTab !== 'gallery' && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('gallery');
                  setAutoOpenGalleryUpload(true);
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-[#9A6F18] hover:bg-[#7F5A10] text-white text-[11.5px] font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[34px] shadow-xs"
              >
                {lang === 'en' ? '+ UPLOAD MEDIA' : '+ CARREGAR MÉDIA'}
              </button>
            )}
          </div>
        </div>

        {(!isOnline || syncError) && (
          <div
            role="status"
            className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 flex items-center gap-2"
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
            <span>
              {!isOnline
                ? lang === 'en'
                  ? 'You are offline. Showing last received data until connection returns.'
                  : 'Sem ligação à internet. A mostrar os últimos dados recebidos até a ligação voltar.'
                : syncError}
            </span>
          </div>
        )}

        {/* OVERVIEW (Section A) */}
        {activeTab === 'overview' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-5 gap-2">
              {isGeneralAdmin && (
                <>
                  <div className="bg-white border border-[#E8E1D2] rounded-xl p-2.5 sm:p-3 shadow-xs">
                    <p className="text-[11px] font-medium text-[#5E5649] truncate">{t('admin.kpi.totalMembers')}</p>
                    <p className="text-lg sm:text-xl font-semibold text-[#1F1B16] mt-0.5 tabular-nums font-mono leading-tight">
                      {kpis.totalMembers}
                    </p>
                  </div>
                  <div className="bg-white border border-[#E8E1D2] rounded-xl p-2.5 sm:p-3 shadow-xs">
                    <p className="text-[11px] font-medium text-[#5E5649] truncate">{t('admin.kpi.activeMembers')}</p>
                    <p className="text-lg sm:text-xl font-semibold text-[#15803D] mt-0.5 tabular-nums font-mono leading-tight">
                      {kpis.activeMembers}
                    </p>
                  </div>
                  <div className="bg-white border border-[#E8E1D2] rounded-xl p-2.5 sm:p-3 shadow-xs">
                    <p className="text-[11px] font-medium text-[#5E5649] truncate">{t('admin.kpi.inactiveMembers')}</p>
                    <p className="text-lg sm:text-xl font-semibold text-[#5E5649] mt-0.5 tabular-nums font-mono leading-tight">
                      {kpis.inactiveMembers}
                    </p>
                  </div>
                  <div className="bg-white border border-[#E8E1D2] rounded-xl p-2.5 sm:p-3 shadow-xs">
                    <p className="text-[11px] font-medium text-[#5E5649] truncate">{t('admin.kpi.pendingMembers')}</p>
                    <p className="text-lg sm:text-xl font-semibold text-[#D97706] mt-0.5 tabular-nums font-mono leading-tight">
                      {kpis.pendingMembers}
                    </p>
                  </div>
                </>
              )}

              {isContentManager && (
                <>
                  <div className="bg-white border border-[#E8E1D2] rounded-xl p-2.5 sm:p-3 shadow-xs">
                    <p className="text-[11px] font-medium text-[#5E5649] truncate">{t('admin.kpi.announcements')}</p>
                    <p className="text-lg sm:text-xl font-semibold text-[#1F1B16] mt-0.5 tabular-nums font-mono leading-tight">
                      {kpis.publishedNotices}
                    </p>
                  </div>
                  <div className="bg-white border border-[#E8E1D2] rounded-xl p-2.5 sm:p-3 shadow-xs">
                    <p className="text-[11px] font-medium text-[#5E5649] truncate">{t('admin.kpi.upcomingEvents')}</p>
                    <p className="text-lg sm:text-xl font-semibold text-[#9A6F18] mt-0.5 tabular-nums font-mono leading-tight">
                      {kpis.upcomingEvents}
                    </p>
                  </div>
                  <div className="bg-white border border-[#E8E1D2] rounded-xl p-2.5 sm:p-3 shadow-xs">
                    <p className="text-[11px] font-medium text-[#5E5649] truncate">{t('admin.kpi.pendingPrayers')}</p>
                    <p className="text-lg sm:text-xl font-semibold text-[#2563EB] mt-0.5 tabular-nums font-mono leading-tight">
                      {kpis.pendingPrayers}
                    </p>
                  </div>
                </>
              )}

              {isFinancialAdmin && (
                <div className="bg-white border border-[#E8E1D2] rounded-xl p-2.5 sm:p-3 shadow-xs col-span-2 sm:col-span-2 xl:col-span-1">
                  <p className="text-[11px] font-medium text-[#5E5649] truncate">{t('admin.kpi.netBalance')} (MZN)</p>
                  <p
                    className={`text-base sm:text-lg font-semibold mt-0.5 tabular-nums font-mono truncate leading-tight ${
                      kpis.netBalanceMzn >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {kpis.netBalanceMzn.toLocaleString('pt-PT', { minimumFractionDigits: 2 })} MZN
                  </p>
                </div>
              )}
            </div>

            {/* Quick actions */}
            <div className="bg-white border border-[#E8E1D2] rounded-xl p-3 sm:p-3.5 shadow-xs">
              <h3 className="text-[13px] font-semibold text-[#1F1B16] mb-2">
                {t('admin.quickActions')}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {isContentManager && (
                  <>
                    <button
                      onClick={() => setActiveTab('announcements')}
                      className="min-h-[34px] sm:min-h-[36px] px-3 rounded-lg bg-[#9A6F18] hover:bg-[#7F5A10] text-white text-xs font-semibold transition-colors shadow-xs"
                    >
                      {t('ann.new')}
                    </button>
                    <button
                      onClick={() => setActiveTab('events')}
                      className="min-h-[34px] sm:min-h-[36px] px-3 rounded-lg border border-church-beige hover:border-church-gold text-church-brown text-xs font-semibold"
                    >
                      {t('admin.tab.events')}
                    </button>
                    <button
                      onClick={() => setActiveTab('inbox')}
                      className="min-h-[34px] sm:min-h-[36px] px-3 rounded-lg border border-church-beige hover:border-church-gold text-church-brown text-xs font-semibold"
                    >
                      {t('admin.tab.inbox')} ({unreadInboxCount})
                    </button>
                  </>
                )}
                {isGeneralAdmin && (
                  <button
                    onClick={() => setActiveTab('members')}
                    className="min-h-[34px] sm:min-h-[36px] px-3 rounded-lg border border-church-beige hover:border-church-gold text-church-brown text-xs font-semibold"
                  >
                    {t('admin.tab.members')}
                  </button>
                )}
                {isFinancialAdmin && (
                  <button
                    onClick={() => setActiveTab('finance')}
                    className="min-h-[34px] sm:min-h-[36px] px-3 rounded-lg bg-church-brown text-white text-xs font-semibold"
                  >
                    {t('admin.tab.finance')}
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {isContentManager && (
                <div className="bg-white border border-church-beige rounded-xl p-3.5 sm:p-4">
                  <h3 className="font-serif text-base font-semibold text-church-brown mb-2">
                    {t('admin.importantNotifications')}
                  </h3>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-church-muted">{t('common.noResults')}</p>
                  ) : (
                    <div className="divide-y divide-church-beige/60">
                      {notifications.slice(0, 6).map((n) => (
                        <div key={n.id} className="py-2">
                          <p className="text-[12.5px] font-medium text-church-ink">{n.title}</p>
                          <p className="text-[11px] text-church-muted line-clamp-1">{n.preview}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {isGeneralAdmin && (
                <div className="bg-white border border-church-beige rounded-xl p-3.5 sm:p-4">
                  <h3 className="font-serif text-base font-semibold text-church-brown mb-2">
                    {t('admin.recentActivity')}
                  </h3>
                  {recentLogs.length === 0 ? (
                    <p className="text-xs text-church-muted">{t('common.noResults')}</p>
                  ) : (
                    <div className="divide-y divide-church-beige/60">
                      {recentLogs.slice(0, 6).map((l) => (
                        <div key={l.id} className="py-2 flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[12.5px] text-church-ink truncate">{l.summary}</p>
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

        {isDeactivatedAdmin && (
          <div className="bg-white border border-rose-200 rounded-xl p-6 text-center space-y-2.5 mb-3">
            <Lock className="w-7 h-7 text-[#BE123C] mx-auto" />
            <h2 className="font-serif text-lg font-semibold text-[#1F1B16]">
              {lang === 'en' ? 'Administrative Account Deactivated' : 'Conta Administrativa Desactivada'}
            </h2>
            <p className="text-xs text-[#5E5649]">
              {lang === 'en'
                ? 'Your administrative access has been deactivated by the Super Administrator.'
                : 'O seu acesso administrativo foi desactivado pelo Super Administrador.'}
            </p>
            <button
              type="button"
              onClick={logout}
              className="px-3.5 py-1.5 rounded-lg bg-[#1F1B16] text-white text-xs font-semibold"
            >
              {t('nav.logout')}
            </button>
          </div>
        )}
        {activeTab === 'inbox' && (isSuperAdmin || hasModulePermission('messages', 'view') || hasModulePermission('prayers', 'view')) && (
          <AdminInboxTab
            threads={conversations}
            notifications={notifications}
            testimonials={allTestimonials.length > 0 ? allTestimonials : testimonials}
            onRefresh={handleRefreshAll}
          />
        )}
        {activeTab === 'members' && (isSuperAdmin || hasModulePermission('members', 'view')) && <AdminMembersTab />}
        {activeTab === 'announcements' && (isSuperAdmin || hasModulePermission('content', 'view')) && <AdminAnnouncementsTab />}
        {activeTab === 'general' && (isSuperAdmin || hasModulePermission('content', 'view')) && (
          <AdminGeneralSettingsTab settings={settings} onRefresh={handleRefreshAll} />
        )}
        {activeTab === 'history' && (isSuperAdmin || hasModulePermission('content', 'view')) && (
          <AdminHistoryTab
            settings={settings}
            milestones={historyMilestones}
            onRefresh={handleRefreshAll}
          />
        )}
        {activeTab === 'ministries' && (isSuperAdmin || hasModulePermission('content', 'view')) && (
          <AdminMinistriesTab ministries={ministries} onRefresh={handleRefreshAll} />
        )}
        {activeTab === 'events' && (isSuperAdmin || hasModulePermission('content', 'view')) && (
          <AdminEventsTab events={events} onRefresh={handleRefreshAll} />
        )}
        {activeTab === 'sermons' && (isSuperAdmin || hasModulePermission('content', 'view')) && (
          <AdminSermonsTab sermons={sermons} onRefresh={handleRefreshAll} />
        )}
        {activeTab === 'library' && (isSuperAdmin || hasModulePermission('content', 'view')) && (
          <AdminLibraryTab docs={allLibraryDocs} onRefresh={handleRefreshAll} />
        )}
        {activeTab === 'gallery' && (isSuperAdmin || hasModulePermission('content', 'view')) && (
          <AdminGalleryTab
            items={allGalleryItems}
            onRefresh={handleRefreshAll}
            autoOpenUpload={autoOpenGalleryUpload}
            onConsumedAutoOpen={() => setAutoOpenGalleryUpload(false)}
          />
        )}
        {activeTab === 'testimonials' && (isSuperAdmin || hasModulePermission('testimonials', 'view')) && (
          <AdminTestimonialsTab
            testimonials={allTestimonials.length > 0 ? allTestimonials : testimonials}
            onRefresh={handleRefreshAll}
          />
        )}
        {activeTab === 'finance' && (isSuperAdmin || hasModulePermission('finance', 'view')) && <AdminFinanceTab />}
        {activeTab === 'reports' && (isSuperAdmin || hasModulePermission('reports', 'view')) && (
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
        {activeTab === 'contacts' && (isSuperAdmin || hasModulePermission('messages', 'view')) && (
          <AdminContactsTab
            settings={settings}
            messages={contactMessages}
            onRefresh={handleRefreshAll}
          />
        )}
        {activeTab === 'activity' && (isSuperAdmin || hasModulePermission('activity', 'view')) && <AdminActivityTab />}
        {activeTab === 'owner' && isSuperAdmin && (
          <AdminOwnerControlTab admins={adminUsers} members={allMembers} />
        )}
        {activeTab === 'settings' && (isSuperAdmin || hasModulePermission('settings', 'view')) && (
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
