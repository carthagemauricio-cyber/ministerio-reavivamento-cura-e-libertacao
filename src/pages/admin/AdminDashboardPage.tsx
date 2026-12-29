import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Crown,
  Eye,
  EyeOff,
  HeartHandshake,
  Inbox,
  KeyRound,
  Layers,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Menu,
  MessageSquareHeart,
  Plus,
  Settings,
  TrendingDown,
  TrendingUp,
  User,
  UserCog,
  Wallet,
  X,
} from 'lucide-react';
import { ChurchLogo } from '../../components/ChurchLogo';
import { NotificationCenter } from '../../components/NotificationCenter';
import {
  SaasButton,
  SaasCard,
  SaasStatCard,
} from '../../components/ui/SaasPrimitives';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useRouter } from '../../context/RouterContext';
import { useSiteData } from '../../context/SiteDataContext';
import { mapFirebaseAuthError } from '../../utils/authErrors';
import {
  markNotificationRead,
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
import { AdminTestimonialsTab } from './AdminEngagementTabs';
import { AdminMessagesHub } from './AdminMessagesHub';
import { AdminPrayersTab } from './AdminPrayersTab';
import { AdminContentHub, type ContentSubTab } from './AdminContentHub';
import { AdminSettingsTab } from './AdminSettingsTab';
import { AdminMembersTab } from './AdminMembersTab';
import { AdminFinanceTab } from './AdminFinanceTab';
import { AdminActivityTab } from './AdminActivityTab';
import { AdminReportsTab } from './AdminReportsTab';
import { AdminOwnerControlTab } from './AdminOwnerControlTab';

type NavGroupKey = 'main' | 'community' | 'management' | 'system';

type TabScope =
  | 'any'
  | 'members'
  | 'finance'
  | 'messages'
  | 'prayers'
  | 'testimonials'
  | 'content'
  | 'owner'
  | 'reports'
  | 'activity'
  | 'settings'
  | 'profile';

interface AdminTabDef {
  id: string;
  group: NavGroupKey;
  titlePt: string;
  titleEn: string;
  shortPt: string;
  shortEn: string;
  icon: React.ComponentType<{ className?: string }>;
  scope: TabScope;
}

const NAV_GROUPS: Array<{ key: NavGroupKey; labelPt: string; labelEn: string }> = [
  { key: 'main', labelPt: 'Principal', labelEn: 'Main' },
  { key: 'community', labelPt: 'Comunidade', labelEn: 'Community' },
  { key: 'management', labelPt: 'Gestão', labelEn: 'Management' },
  { key: 'system', labelPt: 'Sistema', labelEn: 'System' },
];

const ADMIN_TABS: AdminTabDef[] = [
  { id: 'overview', group: 'main', titlePt: 'Visão Geral', titleEn: 'Overview', shortPt: 'Início', shortEn: 'Home', icon: LayoutDashboard, scope: 'any' },
  { id: 'members', group: 'main', titlePt: 'Membros', titleEn: 'Members', shortPt: 'Membros', shortEn: 'Members', icon: UserCog, scope: 'members' },
  { id: 'finance', group: 'main', titlePt: 'Gestão Financeira', titleEn: 'Financial Management', shortPt: 'Finanças', shortEn: 'Finance', icon: Wallet, scope: 'finance' },
  { id: 'messages', group: 'main', titlePt: 'Mensagens', titleEn: 'Messages', shortPt: 'Mensagens', shortEn: 'Messages', icon: Inbox, scope: 'messages' },

  { id: 'prayers', group: 'community', titlePt: 'Pedidos de Oração', titleEn: 'Prayer Requests', shortPt: 'Oração', shortEn: 'Prayer', icon: HeartHandshake, scope: 'prayers' },
  { id: 'testimonials', group: 'community', titlePt: 'Testemunhos', titleEn: 'Testimonials', shortPt: 'Testem.', shortEn: 'Stories', icon: MessageSquareHeart, scope: 'testimonials' },
  { id: 'content', group: 'community', titlePt: 'Conteúdo & Site', titleEn: 'Content & Site', shortPt: 'Conteúdo', shortEn: 'Content', icon: Layers, scope: 'content' },

  { id: 'owner', group: 'management', titlePt: 'Administradores', titleEn: 'Administrators', shortPt: 'Admins', shortEn: 'Admins', icon: Crown, scope: 'owner' },
  { id: 'reports', group: 'management', titlePt: 'Relatórios', titleEn: 'Reports', shortPt: 'Relatórios', shortEn: 'Reports', icon: BarChart3, scope: 'reports' },
  { id: 'activity', group: 'management', titlePt: 'Actividade', titleEn: 'Activity', shortPt: 'Actividade', shortEn: 'Activity', icon: Activity, scope: 'activity' },

  { id: 'settings', group: 'system', titlePt: 'Definições', titleEn: 'Settings', shortPt: 'Definições', shortEn: 'Settings', icon: Settings, scope: 'settings' },
  { id: 'profile', group: 'system', titlePt: 'Meu Perfil', titleEn: 'My Profile', shortPt: 'Perfil', shortEn: 'Profile', icon: User, scope: 'profile' },
];

function formatMzn(value: number): string {
  return `${value.toLocaleString('pt-MZ', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} MT`;
}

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
    if (user) setAuthErrorText(null);
  }, [user]);

  // Dashboard States
  const [activeTab, setActiveTab] = useState<string>('overview');
  const [contentInitialSubTab, setContentInitialSubTab] = useState<ContentSubTab>('announcements');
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

  // Granular module capability flags
  const canMembers = isSuperAdmin || hasModulePermission('members', 'view');
  const canFinance = isSuperAdmin || hasModulePermission('finance', 'view');
  const canMessages = isSuperAdmin || hasModulePermission('messages', 'view');
  const canPrayers = isSuperAdmin || hasModulePermission('prayers', 'view');
  const canPrayersEdit = isSuperAdmin || hasModulePermission('prayers', 'edit');
  const canPrayersDelete = isSuperAdmin || hasModulePermission('prayers', 'delete');
  const canTestimonials = isSuperAdmin || hasModulePermission('testimonials', 'view');
  const canContent = isSuperAdmin || hasModulePermission('content', 'view');
  const canReports = isSuperAdmin || hasModulePermission('reports', 'view');
  const canActivity = isSuperAdmin || hasModulePermission('activity', 'view');
  const canSettings = isSuperAdmin || hasModulePermission('settings', 'view');
  const canNotifications = canMessages || canPrayers || canTestimonials;

  const visibleTabs = useMemo(() => {
    return ADMIN_TABS.filter((tab) => {
      if (tab.scope === 'any' || tab.scope === 'profile') return isAnyStaff;
      if (tab.scope === 'owner') return isSuperAdmin;
      if (tab.scope === 'members') return canMembers;
      if (tab.scope === 'finance') return canFinance;
      if (tab.scope === 'messages') return canMessages || canPrayers;
      if (tab.scope === 'prayers') return canPrayers;
      if (tab.scope === 'testimonials') return canTestimonials;
      if (tab.scope === 'content') return canContent;
      if (tab.scope === 'reports') return canReports;
      if (tab.scope === 'activity') return canActivity;
      if (tab.scope === 'settings') return canSettings;
      return false;
    });
  }, [
    isAnyStaff,
    isSuperAdmin,
    canMembers,
    canFinance,
    canMessages,
    canPrayers,
    canTestimonials,
    canContent,
    canReports,
    canActivity,
    canSettings,
  ]);

  const mobileBottomTabs = useMemo(() => {
    const priorityIds = ['overview', 'members', 'finance', 'messages', 'prayers', 'content'];
    const ordered: AdminTabDef[] = [];
    for (const id of priorityIds) {
      const match = visibleTabs.find((tab) => tab.id === id);
      if (match) ordered.push(match);
      if (ordered.length >= 4) break;
    }
    return ordered;
  }, [visibleTabs]);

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

    if (canMessages || canPrayers) {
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

    if (canMembers) {
      unsubs.push(subscribeToAllMembers(setAllMembers, logErr('membros'), 300));
    }

    if (canActivity) {
      unsubs.push(subscribeToActivityLogs(setRecentLogs, logErr('actividades'), 15));
    }

    if (canFinance) {
      unsubs.push(subscribeToFinanceTransactions(setAllFinanceTxs, logErr('finanças'), 500));
    }

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, [
    authReady,
    isAnyStaff,
    isSuperAdmin,
    isGeneralAdmin,
    canMessages,
    canPrayers,
    canContent,
    canTestimonials,
    canMembers,
    canActivity,
    canFinance,
    adminSyncKey,
    lang,
    showToast,
  ]);

  const loadAdminOnlyData = useCallback(async () => {
    setAdminSyncKey((k) => k + 1);
  }, []);

  const handleRefreshAll = async () => {
    await Promise.all([refreshSiteData(), loadAdminOnlyData()]);
  };

  const unreadMessagesCount = useMemo(
    () =>
      conversations.filter((c) => c.unreadByAdmin).length +
      contactMessages.filter((c) => c.status === 'unread').length,
    [conversations, contactMessages]
  );

  const newPrayersCount = useMemo(
    () => prayerRequests.filter((p) => p.status === 'new').length,
    [prayerRequests]
  );

  const pendingTestimonialsCount = useMemo(
    () => allTestimonials.filter((tItem) => tItem.status === 'pending').length,
    [allTestimonials]
  );

  const kpis = useMemo(() => {
    const activeMembers = allMembers.filter((m) => (m.status || 'active') === 'active').length;
    const pendingMembers = allMembers.filter((m) => m.status === 'pending').length;
    const pendingActivities =
      pendingMembers +
      newPrayersCount +
      pendingTestimonialsCount +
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
      pendingMembers,
      pendingActivities,
      mznIncome,
      mznExpense,
      netBalanceMzn: mznIncome - mznExpense,
      publishedNotices: allAnnouncements.filter((a) => a.status === 'published').length,
      upcomingEvents: events.filter((e) => e.status === 'agendado' || e.status === 'em_curso').length,
    };
  }, [
    allMembers,
    newPrayersCount,
    pendingTestimonialsCount,
    conversations,
    allFinanceTxs,
    allAnnouncements,
    events,
  ]);

  const firstName = useMemo(() => {
    const raw = (user?.displayName || user?.email || '').trim();
    if (!raw) return '';
    if (raw.includes('@')) return raw.split('@')[0];
    return raw.split(/\s+/)[0];
  }, [user]);

  const openContentModule = (sub: ContentSubTab, openGalleryModal = false) => {
    setContentInitialSubTab(sub);
    setAutoOpenGalleryUpload(openGalleryModal);
    setActiveTab('content');
    setSidebarOpen(false);
  };

  const handleMarkNotificationRead = useCallback(async (id: string) => {
    await markNotificationRead(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  }, []);

  const handleMarkAllNotificationsRead = useCallback(async (ids: string[]) => {
    await Promise.all(ids.slice(0, 25).map((id) => markNotificationRead(id)));
    const idSet = new Set(ids.slice(0, 25));
    setNotifications((prev) => prev.map((n) => (idSet.has(n.id) ? { ...n, isRead: true } : n)));
  }, []);

  const handleSelectNotification = (n: PortalNotification) => {
    const cat = (n.category || '').toLowerCase();
    if (cat.includes('oraç') || cat.includes('prayer')) {
      if (canPrayers) {
        setActiveTab('prayers');
        return;
      }
    }
    if (cat.includes('testemunh') || cat.includes('testimon')) {
      if (canTestimonials) {
        setActiveTab('testimonials');
        return;
      }
    }
    if (cat.includes('finan') && canFinance) {
      setActiveTab('finance');
      return;
    }
    if (n.kind === 'announcement' && canContent) {
      openContentModule('announcements');
      return;
    }
    if (canMessages) {
      setActiveTab('messages');
    } else if (canPrayers) {
      setActiveTab('prayers');
    }
  };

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
        <Loader2 className="w-7 h-7 animate-spin text-[#9A6F18]" />
        <p className="text-sm font-medium text-[#5E5649]">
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
        <div className="max-w-md w-full bg-white/95 backdrop-blur-[1px] border border-[#E5D4AC] rounded-xl p-6 sm:p-7 space-y-5 shadow-[0_6px_24px_rgba(31,27,22,0.06)]">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5E5649] hover:text-[#1F1B16] min-h-[34px]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {t('gateway.backToGateway')}
            </button>
            <div className="inline-flex items-center border border-[#E8E1D2] rounded-lg bg-[#FAF8F4] p-0.5">
              <button
                type="button"
                onClick={() => setLang('pt')}
                className={`px-2 py-1 text-[11px] font-bold rounded-md ${
                  lang === 'pt' ? 'bg-[#1F1B16] text-white' : 'text-[#5E5649]'
                }`}
              >
                PT
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-1 text-[11px] font-bold rounded-md ${
                  lang === 'en' ? 'bg-[#1F1B16] text-white' : 'text-[#5E5649]'
                }`}
              >
                EN
              </button>
            </div>
          </div>

          <div className="flex justify-center pt-1">
            <ChurchLogo logoUrl={settings.logoUrl} size="lg" variant="dark" showText={false} />
          </div>

          <div className="text-center space-y-1">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#9A6F18] font-bold">
              {lang === 'en' ? 'Management Portal' : 'Painel de Gestão'}
            </p>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F1B16]">
              {forgotMode
                ? lang === 'en'
                  ? 'Password Recovery'
                  : 'Recuperar Palavra-passe'
                : lang === 'en'
                ? 'Administrator Login'
                : 'Acesso Administrativo'}
            </h1>
            <p className="text-xs text-[#5E5649] leading-relaxed">
              {lang === 'en'
                ? 'Restricted to authorized leadership of Ministério Reavivamento, Cura e Libertação.'
                : 'Acesso reservado à liderança autorizada do Ministério Reavivamento, Cura e Libertação.'}
            </p>
          </div>

          {authErrorText && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <p className="leading-relaxed">{authErrorText}</p>
            </div>
          )}

          <form onSubmit={(e) => void handleEmailLogin(e)} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-[#1F1B16] mb-1">
                {t('common.email')}
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@igreja.org"
                className="saas-input min-h-[42px]"
              />
            </div>

            {!forgotMode && (
              <div>
                <label className="block text-xs font-medium text-[#1F1B16] mb-1">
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
                    className="saas-input min-h-[42px] pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 px-3 flex items-center text-[#5E5649] hover:text-[#1F1B16]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            <SaasButton
              type="submit"
              variant="dark"
              loading={authSubmitting}
              icon={forgotMode ? KeyRound : Lock}
              className="w-full min-h-[44px]"
            >
              {forgotMode
                ? lang === 'en'
                  ? 'Send Reset Link'
                  : 'Enviar Ligação'
                : lang === 'en'
                ? 'Sign In'
                : 'Entrar no Painel'}
            </SaasButton>
          </form>

          <div className="space-y-2 pt-2 border-t border-[#E8E1D2] text-center">
            {!forgotMode ? (
              <button
                type="button"
                onClick={() => {
                  setForgotMode(true);
                  setAuthErrorText(null);
                }}
                className="text-xs font-semibold text-[#5E5649] hover:text-[#1F1B16] underline"
              >
                {lang === 'en' ? 'Forgot password?' : 'Esqueceu a palavra-passe?'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setForgotMode(false);
                  setAuthErrorText(null);
                }}
                className="text-xs font-semibold text-[#1F1B16] underline"
              >
                {t('common.back')}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!isAnyStaff) {
    return (
      <div className="min-h-screen bg-transparent flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-lg w-full bg-white border border-[#E8E1D2] rounded-xl p-6 text-center space-y-4">
          <Lock className="w-9 h-9 text-[#9A6F18] mx-auto" />
          <h1 className="font-serif text-2xl font-semibold text-[#1F1B16]">
            {isDeactivatedAdmin
              ? lang === 'en'
                ? 'Administrative Account Deactivated'
                : 'Conta Administrativa Desactivada'
              : lang === 'en'
              ? 'Unauthorized Administrator Access'
              : 'Acesso Administrativo Não Autorizado'}
          </h1>
          <p className="text-xs sm:text-sm text-[#5E5649] leading-relaxed">
            {isDeactivatedAdmin
              ? lang === 'en'
                ? `Your administrative access for ${user.email} has been deactivated by the Super Administrator.`
                : `O acesso administrativo da conta ${user.email} foi desactivado pelo Super Administrador.`
              : lang === 'en'
              ? `The account ${user.email} does not have staff permissions for this ministry.`
              : `A conta ${user.email} não possui permissões administrativas neste ministério.`}
          </p>
          <div className="bg-[#FAF8F4] border border-[#E8E1D2] rounded-lg p-3 text-xs text-[#5E5649]">
            <p className="mb-1 font-semibold text-[#1F1B16]">UID</p>
            <code className="font-mono break-all select-all">{user.uid}</code>
          </div>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <SaasButton variant="primary" onClick={() => navigate('/area-dos-membros')}>
              {lang === 'en' ? 'Member Portal' : 'Área dos Membros'}
            </SaasButton>
            <SaasButton variant="dark" icon={LogOut} onClick={() => void logout()}>
              {t('common.logout')}
            </SaasButton>
            <SaasButton variant="secondary" onClick={() => navigate('/')}>
              {t('gateway.backToGateway')}
            </SaasButton>
          </div>
        </div>
      </div>
    );
  }

  const currentTabDef = ADMIN_TABS.find((tab) => tab.id === activeTab) || visibleTabs[0];
  const currentGroupDef = NAV_GROUPS.find((g) => g.key === currentTabDef?.group);

  const getTabBadge = (tabId: string): number => {
    if (tabId === 'messages') return unreadMessagesCount;
    if (tabId === 'prayers') return newPrayersCount;
    if (tabId === 'testimonials') return pendingTestimonialsCount;
    return 0;
  };

  return (
    <div className="min-h-screen bg-transparent text-[#1F1B16] flex flex-col lg:flex-row">
      {/* Compact Sticky Mobile Top Bar */}
      <header className="lg:hidden sticky top-0 z-30 h-[52px] bg-white/98 border-b border-[#E8E1D2] px-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label={lang === 'en' ? 'Open menu' : 'Abrir menu'}
            className="w-9 h-9 rounded-lg border border-[#E8E1D2] flex items-center justify-center text-[#1F1B16] shrink-0"
          >
            <Menu className="w-4 h-4" />
          </button>
          <span className="text-sm font-semibold text-[#1F1B16] truncate">
            {currentTabDef ? (lang === 'en' ? currentTabDef.titleEn : currentTabDef.titlePt) : ''}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {canNotifications && (
            <NotificationCenter
              notifications={notifications}
              onMarkRead={handleMarkNotificationRead}
              onMarkAllRead={handleMarkAllNotificationsRead}
              onSelectNotification={handleSelectNotification}
              compactMobile
            />
          )}
          <div className="inline-flex items-center border border-[#E8E1D2] rounded-lg bg-[#FAF8F4] p-0.5">
            <button
              type="button"
              onClick={() => setLang('pt')}
              className={`px-1.5 py-1 text-[10px] font-bold rounded min-h-[28px] ${
                lang === 'pt' ? 'bg-[#1F1B16] text-white' : 'text-[#5E5649]'
              }`}
            >
              PT
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-1.5 py-1 text-[10px] font-bold rounded min-h-[28px] ${
                lang === 'en' ? 'bg-[#1F1B16] text-white' : 'text-[#5E5649]'
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/45 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Grouped SaaS Admin Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-56 max-w-[85vw] bg-white border-r border-[#E8E1D2] text-[#1F1B16] flex flex-col transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 shrink-0 ${
          sidebarOpen ? 'translate-x-0 shadow-xl lg:shadow-none' : '-translate-x-full'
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

        <nav className="flex-1 overflow-y-auto px-2 py-2.5 space-y-3">
          {NAV_GROUPS.map((group) => {
            const groupTabs = visibleTabs.filter((tab) => tab.group === group.key);
            if (groupTabs.length === 0) return null;
            return (
              <div key={group.key} className="space-y-0.5">
                <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7D7465]">
                  {lang === 'en' ? group.labelEn : group.labelPt}
                </p>
                {groupTabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  const badge = getTabBadge(tab.id);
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
                          ? 'bg-[#FBF7EE] text-[#9A6F18] font-semibold border border-[#E5D4AC]/80'
                          : 'text-[#5E5649] font-medium hover:bg-[#FAF8F4] hover:text-[#1F1B16] border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#9A6F18]' : 'text-[#7D7465]'}`} />
                        <span className="truncate">{lang === 'en' ? tab.titleEn : tab.titlePt}</span>
                      </span>
                      {badge > 0 && (
                        <span className="font-mono text-[10.5px] font-bold text-[#9A6F18] tabular-nums shrink-0">
                          {badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="p-2.5 border-t border-[#E8E1D2] space-y-2 bg-[#FAF8F4]/70">
          <button
            type="button"
            onClick={() => {
              setActiveTab('profile');
              setSidebarOpen(false);
            }}
            className="w-full text-left px-1.5 py-1 rounded-lg hover:bg-white transition-colors min-w-0"
          >
            <span className="block text-[11.5px] text-[#1F1B16] font-semibold truncate">
              {user.displayName || user.email}
            </span>
            <span className="block text-[10.5px] font-medium text-[#9A6F18] truncate">
              {translateRole(adminRole || 'admin')}
            </span>
          </button>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex-1 min-h-[30px] py-1 px-2 bg-white hover:bg-[#F3EFE6] border border-[#E8E1D2] text-[#1F1B16] text-[11px] font-medium rounded-lg text-center transition-colors"
            >
              {lang === 'en' ? 'Portals' : 'Portais'}
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="min-h-[30px] inline-flex items-center justify-center gap-1 py-1 px-2 bg-white border border-[#E8E1D2] hover:border-[#DC2626] hover:text-[#DC2626] text-[#5E5649] text-[11px] font-medium rounded-lg transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{lang === 'en' ? 'Out' : 'Sair'}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="flex-1 min-w-0 pb-[70px] lg:pb-6">
        <div className="p-3 sm:p-4 max-w-[1440px] w-full mx-auto space-y-3">
          {/* Desktop Clean SaaS Top Bar (Breadcrumbs + Actions) */}
          <div className="hidden lg:flex items-center justify-between gap-4 pb-2.5 border-b border-[#E8E1D2]">
            <div className="min-w-0">
              <p className="text-[11px] text-[#7D7465] flex items-center gap-1.5">
                <span>{t('admin.title')}</span>
                {currentGroupDef && (
                  <>
                    <span aria-hidden="true">/</span>
                    <span>{lang === 'en' ? currentGroupDef.labelEn : currentGroupDef.labelPt}</span>
                  </>
                )}
              </p>
              <h1 className="font-serif text-[22px] font-semibold text-[#1F1B16] truncate leading-tight">
                {currentTabDef ? (lang === 'en' ? currentTabDef.titleEn : currentTabDef.titlePt) : ''}
              </h1>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {canNotifications && (
                <NotificationCenter
                  notifications={notifications}
                  onMarkRead={handleMarkNotificationRead}
                  onMarkAllRead={handleMarkAllNotificationsRead}
                  onSelectNotification={handleSelectNotification}
                />
              )}

              <div className="inline-flex items-center border border-[#E8E1D2] rounded-lg bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setLang('pt')}
                  className={`px-2 py-1 text-[11px] font-bold rounded-md ${
                    lang === 'pt' ? 'bg-[#1F1B16] text-white' : 'text-[#5E5649]'
                  }`}
                >
                  PT
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-2 py-1 text-[11px] font-bold rounded-md ${
                    lang === 'en' ? 'bg-[#1F1B16] text-white' : 'text-[#5E5649]'
                  }`}
                >
                  EN
                </button>
              </div>

              {canContent && (
                <SaasButton
                  variant="primary"
                  size="sm"
                  icon={Plus}
                  onClick={() => openContentModule('gallery', true)}
                >
                  {lang === 'en' ? 'Upload media' : 'Carregar média'}
                </SaasButton>
              )}
            </div>
          </div>

          {(!isOnline || syncError) && (
            <div
              role="status"
              className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 flex items-center gap-2"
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

          {isDeactivatedAdmin && (
            <div className="bg-white border border-rose-200 rounded-xl p-5 text-center space-y-2">
              <Lock className="w-7 h-7 text-[#BE123C] mx-auto" />
              <h2 className="font-serif text-lg font-semibold text-[#1F1B16]">
                {lang === 'en' ? 'Administrative Account Deactivated' : 'Conta Administrativa Desactivada'}
              </h2>
              <p className="text-xs text-[#5E5649]">
                {lang === 'en'
                  ? 'Your administrative access has been deactivated by the Super Administrator.'
                  : 'O seu acesso administrativo foi desactivado pelo Super Administrador.'}
              </p>
              <SaasButton variant="dark" size="sm" onClick={() => void logout()}>
                {t('nav.logout')}
              </SaasButton>
            </div>
          )}

          {/* OVERVIEW HOME DASHBOARD */}
          {activeTab === 'overview' && (
            <div className="space-y-3">
              {/* Calm Executive Greeting */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white border border-[#E8E1D2] rounded-xl px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[11px] text-[#7D7465] truncate">
                    {translateRole(adminRole || 'admin')}
                    <span aria-hidden="true"> · </span>
                    {new Date().toLocaleDateString(lang === 'en' ? 'en-GB' : 'pt-MZ', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                    })}
                  </p>
                  <h2 className="font-serif text-xl font-semibold text-[#1F1B16] truncate">
                    {lang === 'en'
                      ? `Welcome back${firstName ? `, ${firstName}` : ''}`
                      : `Bem-vindo${firstName ? `, ${firstName}` : ''}`}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {canMembers && (
                    <SaasButton size="sm" variant="secondary" icon={UserCog} onClick={() => setActiveTab('members')}>
                      {lang === 'en' ? 'Members' : 'Membros'}
                    </SaasButton>
                  )}
                  {canContent && (
                    <SaasButton size="sm" variant="secondary" icon={Plus} onClick={() => openContentModule('announcements')}>
                      {lang === 'en' ? 'New notice' : 'Novo aviso'}
                    </SaasButton>
                  )}
                  {canFinance && (
                    <SaasButton size="sm" variant="primary" icon={Wallet} onClick={() => setActiveTab('finance')}>
                      {lang === 'en' ? 'Finance' : 'Finanças'}
                    </SaasButton>
                  )}
                  {isSuperAdmin && (
                    <SaasButton size="sm" variant="dark" icon={Crown} onClick={() => setActiveTab('owner')}>
                      {lang === 'en' ? 'Administrators' : 'Administradores'}
                    </SaasButton>
                  )}
                </div>
              </div>

              {/* Primary Compact KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                {canMembers && (
                  <>
                    <SaasStatCard
                      label={lang === 'en' ? 'Registered members' : 'Total de membros'}
                      value={kpis.totalMembers}
                      icon={UserCog}
                      onClick={() => setActiveTab('members')}
                    />
                    <SaasStatCard
                      label={lang === 'en' ? 'Active members' : 'Membros activos'}
                      value={kpis.activeMembers}
                      tone="success"
                      helper={
                        kpis.pendingMembers > 0
                          ? lang === 'en'
                            ? `${kpis.pendingMembers} pending approval`
                            : `${kpis.pendingMembers} pendente(s)`
                          : undefined
                      }
                      onClick={() => setActiveTab('members')}
                    />
                  </>
                )}

                {(canMessages || canPrayers || canTestimonials || canMembers) && (
                  <SaasStatCard
                    label={lang === 'en' ? 'Pending activities' : 'Actividades pendentes'}
                    value={kpis.pendingActivities}
                    tone={kpis.pendingActivities > 0 ? 'warning' : 'default'}
                    helper={
                      canPrayers && newPrayersCount > 0
                        ? lang === 'en'
                          ? `${newPrayersCount} new prayers`
                          : `${newPrayersCount} oração(ões) nova(s)`
                        : undefined
                    }
                    icon={Inbox}
                    onClick={() =>
                      setActiveTab(
                        canPrayers && newPrayersCount > 0
                          ? 'prayers'
                          : canMessages
                          ? 'messages'
                          : 'members'
                      )
                    }
                  />
                )}

                {canFinance ? (
                  <SaasStatCard
                    label={lang === 'en' ? 'Available balance' : 'Saldo disponível'}
                    value={formatMzn(kpis.netBalanceMzn)}
                    tone={kpis.netBalanceMzn >= 0 ? 'success' : 'danger'}
                    icon={Wallet}
                    onClick={() => setActiveTab('finance')}
                  />
                ) : (
                  canContent && (
                    <SaasStatCard
                      label={lang === 'en' ? 'Upcoming events' : 'Próximos eventos'}
                      value={kpis.upcomingEvents}
                      tone="gold"
                      helper={
                        lang === 'en'
                          ? `${kpis.publishedNotices} published notices`
                          : `${kpis.publishedNotices} avisos publicados`
                      }
                      onClick={() => openContentModule('events')}
                    />
                  )
                )}
              </div>

              {/* Financial Mini Overview (strictly authorized finance roles) */}
              {canFinance && (
                <SaasCard className="p-3.5 sm:p-4">
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div>
                      <h3 className="font-serif text-base font-semibold text-[#1F1B16]">
                        {lang === 'en' ? 'Financial Overview (MZN)' : 'Resumo Financeiro (MZN)'}
                      </h3>
                      <p className="text-[11px] text-[#5E5649]">
                        {lang === 'en'
                          ? 'Live totals synchronized with the financial ledger.'
                          : 'Totais actualizados em tempo real a partir do livro financeiro.'}
                      </p>
                    </div>
                    <SaasButton
                      size="sm"
                      variant="secondary"
                      icon={ArrowUpRight}
                      onClick={() => setActiveTab('finance')}
                    >
                      {lang === 'en' ? 'Open ledger' : 'Abrir finanças'}
                    </SaasButton>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="bg-[#FAF8F4] border border-[#E8E1D2] rounded-lg px-3 py-2.5">
                      <p className="text-[11px] text-[#5E5649] flex items-center gap-1">
                        <TrendingUp className="w-3.5 h-3.5 text-[#15803D]" />
                        {lang === 'en' ? 'Total income' : 'Total de receitas'}
                      </p>
                      <p className="font-mono text-base font-semibold text-[#15803D] tabular-nums mt-0.5">
                        {formatMzn(kpis.mznIncome)}
                      </p>
                    </div>
                    <div className="bg-[#FAF8F4] border border-[#E8E1D2] rounded-lg px-3 py-2.5">
                      <p className="text-[11px] text-[#5E5649] flex items-center gap-1">
                        <TrendingDown className="w-3.5 h-3.5 text-[#B91C1C]" />
                        {lang === 'en' ? 'Total expenses' : 'Total de despesas'}
                      </p>
                      <p className="font-mono text-base font-semibold text-[#B91C1C] tabular-nums mt-0.5">
                        {formatMzn(kpis.mznExpense)}
                      </p>
                    </div>
                    <div className="bg-[#FAF8F4] border border-[#E8E1D2] rounded-lg px-3 py-2.5">
                      <p className="text-[11px] text-[#5E5649] flex items-center gap-1">
                        <Wallet className="w-3.5 h-3.5 text-[#9A6F18]" />
                        {lang === 'en' ? 'Available balance' : 'Saldo disponível'}
                      </p>
                      <p
                        className={`font-mono text-base font-semibold tabular-nums mt-0.5 ${
                          kpis.netBalanceMzn >= 0 ? 'text-[#1F1B16]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {formatMzn(kpis.netBalanceMzn)}
                      </p>
                    </div>
                  </div>
                </SaasCard>
              )}

              {/* Two-Column Executive Feed */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {canNotifications && (
                  <SaasCard className="p-3.5 sm:p-4">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <h3 className="font-serif text-base font-semibold text-[#1F1B16]">
                        {t('admin.importantNotifications')}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab(canMessages ? 'messages' : 'prayers')}
                        className="text-[11.5px] font-semibold text-[#9A6F18] hover:underline"
                      >
                        {lang === 'en' ? 'View all' : 'Ver tudo'}
                      </button>
                    </div>
                    {notifications.length === 0 ? (
                      <p className="text-xs text-[#5E5649] py-4">{t('common.noResults')}</p>
                    ) : (
                      <div className="divide-y divide-[#E8E1D2]/70">
                        {notifications.slice(0, 6).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => handleSelectNotification(n)}
                            className="w-full text-left py-2 hover:bg-[#FAF8F4]/70 rounded-md px-1 -mx-1 transition-colors flex items-start justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className={`text-[12.5px] truncate ${n.isRead ? 'text-[#1F1B16]' : 'font-semibold text-[#1F1B16]'}`}>
                                {n.title}
                              </p>
                              <p className="text-[11px] text-[#5E5649] line-clamp-1">{n.preview}</p>
                            </div>
                            <span className="text-[10.5px] font-mono text-[#7D7465] whitespace-nowrap shrink-0 tabular-nums">
                              {formatDisplayDate(n.createdAt)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </SaasCard>
                )}

                {canActivity && (
                  <SaasCard className="p-3.5 sm:p-4">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <h3 className="font-serif text-base font-semibold text-[#1F1B16]">
                        {t('admin.recentActivity')}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab('activity')}
                        className="text-[11.5px] font-semibold text-[#9A6F18] hover:underline"
                      >
                        {lang === 'en' ? 'View log' : 'Ver registo'}
                      </button>
                    </div>
                    {recentLogs.length === 0 ? (
                      <p className="text-xs text-[#5E5649] py-4">{t('common.noResults')}</p>
                    ) : (
                      <div className="divide-y divide-[#E8E1D2]/70">
                        {recentLogs.slice(0, 6).map((l) => (
                          <div key={l.id} className="py-2 flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[12.5px] text-[#1F1B16] truncate">{l.summary}</p>
                              <p className="text-[11px] text-[#5E5649] truncate">{l.actorEmail}</p>
                            </div>
                            <span className="text-[10.5px] font-mono text-[#7D7465] whitespace-nowrap shrink-0 tabular-nums">
                              {formatDisplayDate(l.createdAt)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </SaasCard>
                )}
              </div>
            </div>
          )}

          {activeTab === 'members' && canMembers && <AdminMembersTab />}

          {activeTab === 'finance' && canFinance && <AdminFinanceTab />}

          {activeTab === 'messages' && (canMessages || canPrayers) && (
            <AdminMessagesHub
              threads={conversations}
              notifications={notifications}
              testimonials={allTestimonials.length > 0 ? allTestimonials : testimonials}
              contactMessages={contactMessages}
              settings={settings}
              onRefresh={handleRefreshAll}
            />
          )}

          {activeTab === 'prayers' && canPrayers && (
            <AdminPrayersTab
              prayers={prayerRequests}
              canEdit={canPrayersEdit}
              canDelete={canPrayersDelete}
              onRefresh={handleRefreshAll}
            />
          )}

          {activeTab === 'testimonials' && canTestimonials && (
            <AdminTestimonialsTab
              testimonials={allTestimonials.length > 0 ? allTestimonials : testimonials}
              onRefresh={handleRefreshAll}
            />
          )}

          {activeTab === 'content' && canContent && (
            <AdminContentHub
              initialSubTab={contentInitialSubTab}
              autoOpenGalleryUpload={autoOpenGalleryUpload}
              onConsumedAutoOpen={() => setAutoOpenGalleryUpload(false)}
              settings={settings}
              historyMilestones={historyMilestones}
              ministries={ministries}
              events={events}
              sermons={sermons}
              libraryDocs={allLibraryDocs}
              galleryItems={allGalleryItems}
              onRefresh={handleRefreshAll}
            />
          )}

          {activeTab === 'owner' && isSuperAdmin && (
            <AdminOwnerControlTab admins={adminUsers} members={allMembers} />
          )}

          {activeTab === 'reports' && canReports && (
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

          {activeTab === 'activity' && canActivity && <AdminActivityTab />}

          {activeTab === 'settings' && canSettings && (
            <AdminSettingsTab mode="settings" onRefresh={handleRefreshAll} />
          )}

          {activeTab === 'profile' && isAnyStaff && (
            <AdminSettingsTab mode="profile" onRefresh={handleRefreshAll} />
          )}
        </div>
      </main>

      {/* Compact Mobile Bottom Navigation Bar */}
      <nav
        aria-label={lang === 'en' ? 'Quick navigation' : 'Navegação rápida'}
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-[56px] bg-white/98 border-t border-[#E8E1D2] flex items-center justify-around px-1"
      >
        {mobileBottomTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          const badge = getTabBadge(tab.id);
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-medium transition-colors ${
                active ? 'text-[#9A6F18] font-semibold' : 'text-[#5E5649]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate max-w-full">{lang === 'en' ? tab.shortEn : tab.shortPt}</span>
              {badge > 0 && (
                <span className="absolute top-1 right-1/4 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#9A6F18] text-white font-mono text-[9px] font-bold flex items-center justify-center tabular-nums">
                  {badge > 9 ? '9+' : badge}
                </span>
              )}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className="flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-medium text-[#5E5649]"
        >
          <Menu className="w-4 h-4 shrink-0" />
          <span className="truncate">{lang === 'en' ? 'More' : 'Mais'}</span>
        </button>
      </nav>
    </div>
  );
}
