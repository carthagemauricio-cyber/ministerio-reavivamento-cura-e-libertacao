import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BookOpen,
  Calendar,
  Camera,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileText,
  Globe,
  HeartHandshake,
  Home,
  Image as ImageIcon,
  Info,
  KeyRound,
  Landmark,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Megaphone,
  Menu,
  MessageCircleHeart,
  MessageSquare,
  Phone,
  Pin,
  Play,
  Send,
  Settings,
  Sparkles,
  Trash2,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import { ChurchLogo } from '../components/ChurchLogo';
import { MemberAvatar } from '../components/MemberAvatar';
import { MemberChurchInfoView } from '../components/MemberChurchInfoView';
import { MemberHomeView } from '../components/MemberHomeView';
import { MemberSermonsView } from '../components/MemberSermonsView';
import { MediaWithFallback } from '../components/MediaWithFallback';
import { ProfilePhotoEditorModal } from '../components/ProfilePhotoEditorModal';
import { ProtectedImage, ProtectedVideo } from '../components/ProtectedMedia';
import { useToast } from '../components/Toast';
import { mapStorageError, removeMemberProfilePhoto } from '../services/profilePhotoService';
import { mapFirebaseAuthError as mapAuthErrorDetail } from '../utils/authErrors';
import { useAuth } from '../context/AuthContext';
import { useLanguage, Tx } from '../context/LanguageContext';
import { useRouter, type MemberPortalTab } from '../context/RouterContext';
import { useSiteData } from '../context/SiteDataContext';
import {
  EVENT_STATUS_LABELS,
  EVENT_TYPE_LABELS,
  GENERATED_IMAGES,
  SPIRITUAL_ASSISTANCE_TYPES,
  TESTIMONIAL_CATEGORIES,
} from '../data/defaults';
import {
  fetchProtectedFileBlobUrl,
  formatFileSize,
  markConversationRead,
  markNotificationRead,
  sendConversationReply,
  submitPrayerRequest,
  submitUnifiedMessage,
  subscribeToConversationReplies,
  subscribeToConversationsForMember,
  subscribeToNotificationsForMember,
  updateMemberProfileSelf,
} from '../services/firestoreService';
import type {
  ChurchEvent,
  ConversationReply,
  ConversationThread,
  GalleryItem,
  LibraryDocument,
  PortalNotification,
  TestimonialCategory,
} from '../types/church';
import { VALIDATION_LIMITS } from '../types/church';

type AuthMode = 'login' | 'register' | 'reset';

interface NavGroup {
  labelKey: string;
  items: { id: MemberPortalTab; labelKey: string; icon: React.ElementType }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    labelKey: 'portal.group.community',
    items: [
      { id: 'inicio', labelKey: 'portal.tab.home', icon: Home },
      { id: 'sobre', labelKey: 'portal.tab.church', icon: Info },
      { id: 'avisos', labelKey: 'portal.tab.announcements', icon: Megaphone },
      { id: 'eventos', labelKey: 'portal.tab.events', icon: Calendar },
    ],
  },
  {
    labelKey: 'portal.group.resources',
    items: [
      { id: 'pregacoes', labelKey: 'portal.tab.sermons', icon: Video },
      { id: 'biblioteca', labelKey: 'portal.tab.library', icon: BookOpen },
      { id: 'galeria', labelKey: 'portal.tab.gallery', icon: ImageIcon },
      { id: 'transparencia', labelKey: 'portal.tab.finance', icon: Landmark },
    ],
  },
  {
    labelKey: 'portal.group.connect',
    items: [
      { id: 'oracao', labelKey: 'portal.tab.prayer', icon: HeartHandshake },
      { id: 'assistencia', labelKey: 'portal.tab.assistance', icon: Sparkles },
      { id: 'contacto', labelKey: 'portal.tab.contact', icon: Mail },
      { id: 'testemunho', labelKey: 'portal.tab.testimonial', icon: MessageCircleHeart },
      { id: 'conversas', labelKey: 'portal.tab.conversations', icon: MessageSquare },
    ],
  },
  {
    labelKey: 'portal.group.account',
    items: [{ id: 'perfil', labelKey: 'portal.tab.profile', icon: Settings }],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

function mapFirebaseAuthError(err: unknown, lang: 'pt' | 'en'): string {
  return mapAuthErrorDetail(err, lang).message;
}

function formatMoney(amount: number, currency: 'MZN' | 'USD'): string {
  const formatted = new Intl.NumberFormat('pt-MZ', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount || 0);
  return currency === 'USD' ? `$${formatted}` : `${formatted} MT`;
}

export function MemberAreaPage() {
  const {
    user,
    authReady,
    memberProfile,
    hasPasswordProvider,
    signInWithEmail,
    registerMember,
    resetPassword,
    changePassword,
    updateAccountName,
    refreshMemberProfile,
    logout,
  } = useAuth();
  const {
    lang,
    setLang,
    t,
    translateInboxCategory,
    translateMessageStatus,
    translateTestimonialCategory,
    translateGalleryCategory,
    formatDisplayDate,
  } = useLanguage();
  const {
    settings,
    announcements,
    events,
    libraryDocs,
    galleryItems,
    galleryAlbums,
    testimonials,
    financeSummaries,
    isOnline,
    syncError,
  } = useSiteData();
  const { navigate, memberTabIntent, clearMemberTabIntent } = useRouter();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<MemberPortalTab>('inicio');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (memberTabIntent) {
      setActiveTab(memberTabIntent);
      clearMemberTabIntent();
    }
  }, [memberTabIntent, clearMemberTabIntent]);

  // Shared auto-fill from signed-in member
  const defaultName = memberProfile?.displayName || user?.displayName || '';
  const defaultEmail = memberProfile?.email || user?.email || '';
  const defaultPhone = memberProfile?.phone || '';

  // Forms state
  const [prayerName, setPrayerName] = useState('');
  const [prayerPhone, setPrayerPhone] = useState('');
  const [prayerEmail, setPrayerEmail] = useState('');
  const [prayerText, setPrayerText] = useState('');
  const [prayerConfidential, setPrayerConfidential] = useState(true);
  const [prayerSubmitting, setPrayerSubmitting] = useState(false);
  const [prayerSuccess, setPrayerSuccess] = useState(false);

  const [assistName, setAssistName] = useState('');
  const [assistPhone, setAssistPhone] = useState('');
  const [assistEmail, setAssistEmail] = useState('');
  const [assistType, setAssistType] = useState<string>(SPIRITUAL_ASSISTANCE_TYPES[0].pt);
  const [assistMessage, setAssistMessage] = useState('');
  const [assistConfidential, setAssistConfidential] = useState(true);
  const [assistSubmitting, setAssistSubmitting] = useState(false);
  const [assistSuccess, setAssistSuccess] = useState(false);

  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactSuccess, setContactSuccess] = useState(false);

  const [testAuthor, setTestAuthor] = useState('');
  const [testLocation, setTestLocation] = useState('');
  const [testCategory, setTestCategory] = useState<TestimonialCategory>('Transformação Espiritual');
  const [testTitle, setTestTitle] = useState('');
  const [testContent, setTestContent] = useState('');
  const [testSubmitting, setTestSubmitting] = useState(false);
  const [testSuccess, setTestSuccess] = useState(false);

  // Gallery, Library & Event Modal state
  const [selectedAlbumId, setSelectedAlbumId] = useState<string>('ALL');
  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);
  const [previewDoc, setPreviewDoc] = useState<LibraryDocument | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<ChurchEvent | null>(null);

  useEffect(() => {
    if (defaultName) {
      setPrayerName((prev) => prev || defaultName);
      setAssistName((prev) => prev || defaultName);
      setContactName((prev) => prev || defaultName);
      setTestAuthor((prev) => prev || defaultName);
    }
    if (defaultEmail) {
      setPrayerEmail((prev) => prev || defaultEmail);
      setAssistEmail((prev) => prev || defaultEmail);
      setContactEmail((prev) => prev || defaultEmail);
    }
    if (defaultPhone) {
      setPrayerPhone((prev) => prev || defaultPhone);
      setAssistPhone((prev) => prev || defaultPhone);
      setContactPhone((prev) => prev || defaultPhone);
    }
  }, [defaultName, defaultEmail, defaultPhone]);

  // Auth & Conversations
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [showAuthPassword, setShowAuthPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authErrorText, setAuthErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setAuthErrorText(null);
    }
  }, [user]);

  const [threads, setThreads] = useState<ConversationThread[]>([]);
  const [notifications, setNotifications] = useState<PortalNotification[]>([]);
  const [loadingThreads, setLoadingThreads] = useState(false);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [replies, setReplies] = useState<ConversationReply[]>([]);
  const [loadingReplies, setLoadingReplies] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  // Member Profile
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [confirmRemovePhoto, setConfirmRemovePhoto] = useState(false);
  const [removingPhoto, setRemovingPhoto] = useState(false);
  const [profileUpdatedRecently, setProfileUpdatedRecently] = useState(false);

  const memberPhotoURL = useMemo(() => {
    if (memberProfile && Object.prototype.hasOwnProperty.call(memberProfile, 'photoURL')) {
      return memberProfile.photoURL || '';
    }
    return user?.photoURL || '';
  }, [memberProfile, user?.photoURL]);

  const markProfileUpdated = useCallback(() => {
    setProfileUpdatedRecently(true);
    window.setTimeout(() => setProfileUpdatedRecently(false), 6000);
  }, []);

  const handleQuickRemovePhoto = useCallback(async () => {
    if (!user) return;
    setRemovingPhoto(true);
    try {
      await removeMemberProfilePhoto({
        uid: user.uid,
        displayName: defaultName,
        email: user.email || '',
        preferredLanguage: lang,
      });
      await refreshMemberProfile();
      setConfirmRemovePhoto(false);
      markProfileUpdated();
      showToast(
        lang === 'en' ? 'Profile photograph removed.' : 'Fotografia de perfil removida.',
        'success'
      );
    } catch (err) {
      showToast(mapStorageError(err, lang), 'error');
    } finally {
      setRemovingPhoto(false);
    }
  }, [user, defaultName, lang, refreshMemberProfile, markProfileUpdated, showToast]);

  useEffect(() => {
    setProfileName(defaultName);
    setProfilePhone(defaultPhone);
  }, [defaultName, defaultPhone]);

  const seenAnnIdsRef = useRef<Set<string> | null>(null);
  const seenNotifIdsRef = useRef<Set<string> | null>(null);

  // Notify signed-in members gently when a new published announcement arrives live
  useEffect(() => {
    if (!user) {
      seenAnnIdsRef.current = null;
      return;
    }
    const published = announcements.filter((a) => a.status === 'published');
    if (seenAnnIdsRef.current) {
      const newlyPublished = published.find((a) => !seenAnnIdsRef.current!.has(a.id));
      if (newlyPublished) {
        showToast(
          lang === 'en'
            ? `New announcement: ${newlyPublished.title}`
            : `Novo aviso publicado: ${newlyPublished.title}`
        );
      }
    }
    seenAnnIdsRef.current = new Set(published.map((a) => a.id));
  }, [announcements, user, lang, showToast]);

  // Real-time conversations & notifications scoped strictly to the signed-in member UID
  useEffect(() => {
    if (!user?.uid) {
      setThreads([]);
      setNotifications([]);
      setSelectedThreadId(null);
      seenNotifIdsRef.current = null;
      return;
    }
    setLoadingThreads(true);
    let convReady = false;
    let notifReady = false;
    const markDone = () => {
      if (convReady && notifReady) setLoadingThreads(false);
    };

    const unsubConv = subscribeToConversationsForMember(
      user.uid,
      (convList) => {
        setThreads(convList);
        setSelectedThreadId((prev) =>
          prev && convList.some((c) => c.id === prev) ? prev : convList[0]?.id || null
        );
        convReady = true;
        markDone();
      },
      () => {
        convReady = true;
        markDone();
      }
    );

    const unsubNotif = subscribeToNotificationsForMember(
      user.uid,
      (notifList) => {
        if (seenNotifIdsRef.current) {
          const freshUnread = notifList.find(
            (n) => !seenNotifIdsRef.current!.has(n.id) && !n.isRead
          );
          if (freshUnread) {
            showToast(freshUnread.title);
          }
        }
        seenNotifIdsRef.current = new Set(notifList.map((n) => n.id));
        setNotifications(notifList);
        notifReady = true;
        markDone();
      },
      () => {
        notifReady = true;
        markDone();
      }
    );

    return () => {
      unsubConv();
      unsubNotif();
    };
  }, [user?.uid, showToast]);

  const loadMemberConversations = useCallback(async () => {
    // Synchronized in real time via Firestore listeners
  }, []);

  const selectedThread = useMemo(
    () => threads.find((item) => item.id === selectedThreadId) || null,
    [threads, selectedThreadId]
  );

  // Real-time replies for the currently open conversation thread
  const selectedUnreadByMember = Boolean(selectedThread?.unreadByMember);
  useEffect(() => {
    if (!selectedThreadId) {
      setReplies([]);
      setLoadingReplies(false);
      return;
    }
    setLoadingReplies(true);
    const unsub = subscribeToConversationReplies(
      selectedThreadId,
      (list) => {
        setReplies(list);
        setLoadingReplies(false);
      },
      () => {
        setLoadingReplies(false);
      }
    );
    return () => unsub();
  }, [selectedThreadId]);

  useEffect(() => {
    if (selectedThread && selectedUnreadByMember) {
      void markConversationRead(selectedThread, 'member');
    }
  }, [selectedThread, selectedUnreadByMember]);

  const loadRepliesForThread = useCallback(async (_thread: ConversationThread | null) => {
    // Synchronized in real time via subscribeToConversationReplies
  }, []);

  const unreadNotifsCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const visibleAnnouncements = useMemo(
    () => announcements.filter((a) => a.status === 'published'),
    [announcements]
  );

  const visibleLibraryDocs = useMemo(
    () => libraryDocs.filter((d) => d.visibility === 'public' || d.visibility === 'members'),
    [libraryDocs]
  );

  const visibleGallery = useMemo(
    () =>
      galleryItems.filter(
        (item) =>
          item.status === 'published' &&
          (selectedAlbumId === 'ALL' || item.albumId === selectedAlbumId)
      ),
    [galleryItems, selectedAlbumId]
  );

  const visibleAlbums = useMemo(
    () => galleryAlbums.filter((a) => a.visibility === 'public' || Boolean(user)),
    [galleryAlbums, user]
  );

  const approvedTestimonials = useMemo(
    () => testimonials.filter((item) => item.status === 'approved'),
    [testimonials]
  );

  const publishedSummaries = useMemo(
    () => financeSummaries.filter((s) => s.isPublished),
    [financeSummaries]
  );

  const handleSelectTab = (tab: MemberPortalTab) => {
    setActiveTab(tab);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Library handlers
  const handleDownloadDoc = async (docItem: LibraryDocument) => {
    try {
      const url = await fetchProtectedFileBlobUrl(docItem.fileUrl, false);
      const link = document.createElement('a');
      link.href = url;
      link.download = docItem.fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
      showToast(`${t('common.download')}: "${docItem.title}".`);
    } catch {
      showToast(t('common.errorGeneric'), 'error');
    }
  };

  const handleOpenPreview = async (docItem: LibraryDocument) => {
    setPreviewDoc(docItem);
    setPreviewBlobUrl(null);
    setPreviewLoading(true);
    try {
      const url = await fetchProtectedFileBlobUrl(docItem.fileUrl, true);
      setPreviewBlobUrl(url);
    } catch {
      showToast(t('common.errorGeneric'), 'error');
      setPreviewDoc(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const closePreview = () => {
    if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
    setPreviewBlobUrl(null);
    setPreviewDoc(null);
  };

  const canPreviewInBrowser = (type: LibraryDocument['fileType']) =>
    ['PDF', 'JPG', 'PNG', 'MP3', 'MP4'].includes(type);

  // Forms handlers
  const handlePrayerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (prayerText.trim().length < VALIDATION_LIMITS.PRAYER.requestMin) {
      showToast(
        lang === 'en'
          ? 'Please describe your prayer request (minimum 5 characters).'
          : 'Por favor, descreva o seu pedido de oração (mínimo 5 caracteres).',
        'error'
      );
      return;
    }
    setPrayerSubmitting(true);
    try {
      await submitPrayerRequest({
        fullName: prayerName,
        phone: prayerPhone,
        email: prayerEmail,
        requestText: prayerText,
        isConfidential: prayerConfidential,
      });
      setPrayerText('');
      setPrayerSuccess(true);
      showToast(
        lang === 'en'
          ? 'Your prayer request has been sent securely.'
          : 'O seu pedido de oração foi enviado com segurança.'
      );
      void loadMemberConversations();
    } catch {
      showToast(
        lang === 'en' ? 'Error submitting prayer request.' : 'Erro ao enviar o pedido de oração.',
        'error'
      );
    } finally {
      setPrayerSubmitting(false);
    }
  };

  const handleAssistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assistName.trim() || !assistPhone.trim() || assistMessage.trim().length < 5) {
      showToast(
        lang === 'en'
          ? 'Please fill in your name, phone number, and how we can assist you.'
          : 'Por favor, preencha o seu nome, telefone e descreva a assistência pretendida.',
        'error'
      );
      return;
    }
    setAssistSubmitting(true);
    try {
      await submitUnifiedMessage({
        senderName: assistName,
        senderPhone: assistPhone,
        senderEmail: assistEmail,
        category: 'Assistência Espiritual',
        assistanceType: assistType,
        subject: assistType,
        message: assistMessage,
        isConfidential: assistConfidential,
      });
      setAssistMessage('');
      setAssistSuccess(true);
      showToast(
        lang === 'en'
          ? 'Spiritual assistance request received by our pastoral team.'
          : 'Pedido de assistência espiritual recebido pela equipa pastoral.'
      );
      void loadMemberConversations();
    } catch {
      showToast(
        lang === 'en' ? 'Could not submit request.' : 'Não foi possível enviar o pedido.',
        'error'
      );
    } finally {
      setAssistSubmitting(false);
    }
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !contactName.trim() ||
      !contactSubject.trim() ||
      contactMessage.trim().length < 5 ||
      (!contactEmail.trim() && !contactPhone.trim())
    ) {
      showToast(
        lang === 'en'
          ? 'Please fill in your name, contact details, subject, and message.'
          : 'Por favor, preencha o seu nome, contacto, assunto e mensagem.',
        'error'
      );
      return;
    }
    setContactSubmitting(true);
    try {
      await submitUnifiedMessage({
        senderName: contactName,
        senderPhone: contactPhone,
        senderEmail: contactEmail,
        category: 'Mensagens Gerais',
        subject: contactSubject,
        message: contactMessage,
        isConfidential: false,
      });
      setContactSubject('');
      setContactMessage('');
      setContactSuccess(true);
      showToast(
        lang === 'en'
          ? 'Message sent to the ministry!'
          : 'Mensagem enviada ao ministério com sucesso!'
      );
      void loadMemberConversations();
    } catch {
      showToast(
        lang === 'en' ? 'Error sending message.' : 'Erro ao enviar a mensagem.',
        'error'
      );
    } finally {
      setContactSubmitting(false);
    }
  };

  const handleTestimonySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testAuthor.trim() || !testTitle.trim() || testContent.trim().length < 10) {
      showToast(
        lang === 'en'
          ? 'Please enter your name, title, and testimony (minimum 10 characters).'
          : 'Por favor, preencha o seu nome, título e um testemunho com pelo menos 10 caracteres.',
        'error'
      );
      return;
    }
    setTestSubmitting(true);
    try {
      await submitUnifiedMessage({
        senderName: testAuthor,
        senderPhone: defaultPhone,
        senderEmail: defaultEmail,
        category: 'Testemunhos',
        assistanceType: testCategory,
        subject: testTitle,
        message: testContent,
        isConfidential: false,
        testimonialMeta: {
          authorLocation: testLocation,
          testimonialCategory: testCategory,
        },
      });
      setTestTitle('');
      setTestContent('');
      setTestSuccess(true);
      showToast(
        lang === 'en'
          ? 'Testimony submitted for administrator review!'
          : 'Testemunho enviado! Será publicado após aprovação do administrador.'
      );
      void loadMemberConversations();
    } catch {
      showToast(
        lang === 'en' ? 'Error submitting testimony.' : 'Erro ao submeter o testemunho.',
        'error'
      );
    } finally {
      setTestSubmitting(false);
    }
  };

  // Auth Handler
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthErrorText(null);
    try {
      if (authMode === 'login') {
        const resolvedRole = await signInWithEmail(authEmail, authPassword);
        showToast(lang === 'en' ? 'Welcome back!' : 'Sessão iniciada com sucesso!');
        if (resolvedRole) {
          navigate('/admin');
        }
      } else if (authMode === 'register') {
        if (!authName.trim()) {
          const msg =
            lang === 'en' ? 'Please enter your full name.' : 'Por favor, indique o seu nome completo.';
          setAuthErrorText(msg);
          showToast(msg, 'error');
          setAuthLoading(false);
          return;
        }
        await registerMember({
          displayName: authName,
          email: authEmail,
          password: authPassword,
          phone: authPhone,
          preferredLanguage: lang,
        });
        showToast(
          lang === 'en'
            ? 'Member account created! Welcome to the portal.'
            : 'Conta de membro criada! Bem-vindo ao portal.'
        );
      } else {
        await resetPassword(authEmail);
        showToast(
          lang === 'en'
            ? 'Password reset instructions sent to your email.'
            : 'Enviámos instruções de recuperação da palavra-passe para o seu e-mail.'
        );
        setAuthMode('login');
      }
    } catch (err) {
      const mapped = mapAuthErrorDetail(err, lang);
      setAuthErrorText(mapped.message);
      showToast(mapped.message, 'error');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSendMemberReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedThread || !replyText.trim() || !user) return;
    setSendingReply(true);
    try {
      await sendConversationReply(
        selectedThread,
        replyText,
        'member',
        defaultName || user.email || 'Membro'
      );
      setReplyText('');
      showToast(
        lang === 'en' ? 'Reply sent to the ministry!' : 'Resposta enviada ao ministério!'
      );
      await Promise.all([loadMemberConversations(), loadRepliesForThread(selectedThread)]);
    } catch {
      showToast(
        lang === 'en' ? 'Could not send reply.' : 'Não foi possível enviar a resposta.',
        'error'
      );
    } finally {
      setSendingReply(false);
    }
  };

  const handleSaveMemberSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    try {
      await updateMemberProfileSelf(user.uid, {
        displayName: profileName,
        phone: profilePhone,
        preferredLanguage: lang,
      });
      await updateAccountName(profileName);
      if (newPwd.trim()) {
        if (newPwd.trim().length < 6) {
          showToast(
            lang === 'en'
              ? 'New password must be at least 6 characters.'
              : 'A nova palavra-passe deve ter pelo menos 6 caracteres.',
            'error'
          );
          setSavingProfile(false);
          return;
        }
        await changePassword(currentPwd, newPwd.trim());
        setCurrentPwd('');
        setNewPwd('');
      }
      await refreshMemberProfile();
      markProfileUpdated();
      showToast(lang === 'en' ? 'Account details saved.' : 'Dados da conta actualizados.');
    } catch (err) {
      showToast(mapFirebaseAuthError(err, lang), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const inputClass =
    'w-full min-h-[42px] px-3 py-2 bg-[#FAF8F4]/70 border border-[#E8E1D2] rounded-lg text-sm text-[#1F1B16] focus:outline-none focus:ring-2 focus:ring-[#9A6F18]/40';

  if (!authReady) {
    return (
      <div className="min-h-screen bg-transparent flex flex-col items-center justify-center gap-3 p-6">
        <Loader2 className="w-7 h-7 animate-spin text-[#9A6F18]" />
        <p className="text-sm font-medium text-[#5E5649]">
          {lang === 'en' ? 'Verifying your session...' : 'A verificar a sua sessão...'}
        </p>
      </div>
    );
  }

  // Dedicated Member Authentication Flow (shown before entering Member Dashboard)
  if (!user) {
    return (
      <div className="min-h-screen bg-transparent text-[#1F1B16] flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-md w-full bg-white/94 backdrop-blur-[1px] border border-[#E5D4AC] rounded-xl p-5 sm:p-7 space-y-5 shadow-[0_6px_24px_rgba(31,27,22,0.06)]">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5E5649] hover:text-[#1F1B16] min-h-[36px]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {t('gateway.backToGateway')}
            </button>
            <div className="inline-flex items-center border border-[#E8E1D2] rounded-lg bg-[#FAF8F4] p-0.5">
              <button
                type="button"
                onClick={() => setLang('pt')}
                className={`px-2 py-1 text-[11px] font-bold rounded-md min-h-[30px] ${
                  lang === 'pt' ? 'bg-[#1F1B16] text-white' : 'text-[#5E5649]'
                }`}
              >
                PT
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-1 text-[11px] font-bold rounded-md min-h-[30px] ${
                  lang === 'en' ? 'bg-[#1F1B16] text-white' : 'text-[#5E5649]'
                }`}
              >
                EN
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center text-center space-y-2">
            <ChurchLogo
              logoUrl={settings.logoUrl}
              churchName={settings.churchName}
              size="lg"
              variant="dark"
              showText={false}
            />
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#9A6F18] font-bold">
              {t('portal.title')}
            </p>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F1B16]">
              {authMode === 'login'
                ? lang === 'en'
                  ? 'Member Sign In'
                  : 'Entrar como Membro'
                : authMode === 'register'
                ? lang === 'en'
                  ? 'Create Member Account'
                  : 'Criar Conta de Membro'
                : lang === 'en'
                ? 'Recover Password'
                : 'Recuperar Palavra-passe'}
            </h1>
            <p className="text-xs text-[#5E5649] leading-relaxed">
              {lang === 'en'
                ? 'Access church announcements, sermons, events, library, gallery, and pastoral support.'
                : 'Aceda a avisos, pregações, eventos, biblioteca, galeria e acompanhamento pastoral.'}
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

          {authMode !== 'reset' && (
            <div className="flex border border-[#E8E1D2] rounded-lg bg-[#FAF8F4] p-0.5">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthErrorText(null);
                }}
                className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider rounded-md transition-colors min-h-[38px] ${
                  authMode === 'login' ? 'bg-[#1F1B16] text-white' : 'text-[#5E5649]'
                }`}
              >
                {lang === 'en' ? 'Sign In' : 'Entrar'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setAuthErrorText(null);
                }}
                className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider rounded-md transition-colors min-h-[38px] ${
                  authMode === 'register' ? 'bg-[#1F1B16] text-white' : 'text-[#5E5649]'
                }`}
              >
                {lang === 'en' ? 'Create Account' : 'Criar Conta'}
              </button>
            </div>
          )}

          <form onSubmit={(e) => void handleAuthSubmit(e)} className="space-y-3.5">
            {authMode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                    {t('common.name')} *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.MEMBER.displayName}
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                    {t('common.phone')}
                  </label>
                  <input
                    type="tel"
                    maxLength={VALIDATION_LIMITS.MEMBER.phone}
                    value={authPhone}
                    onChange={(e) => setAuthPhone(e.target.value)}
                    placeholder="+258 84 ..."
                    className={inputClass}
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                {t('common.email')} *
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                className={inputClass}
              />
            </div>

            {authMode !== 'reset' && (
              <div>
                <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                  {lang === 'en' ? 'Password *' : 'Palavra-passe *'}
                </label>
                <div className="relative">
                  <input
                    type={showAuthPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="••••••••"
                    className={`${inputClass} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowAuthPassword((p) => !p)}
                    aria-label={showAuthPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 px-3 flex items-center text-[#5E5649] hover:text-[#1F1B16]"
                  >
                    {showAuthPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#9A6F18] hover:bg-[#7F5A10] disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[44px]"
            >
              {authMode === 'register' ? (
                <UserPlus className="w-4 h-4" />
              ) : authMode === 'reset' ? (
                <KeyRound className="w-4 h-4" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
              {authLoading
                ? t('common.loading')
                : authMode === 'login'
                ? lang === 'en'
                  ? 'Sign In'
                  : 'Entrar'
                : authMode === 'register'
                ? lang === 'en'
                  ? 'Create Account'
                  : 'Criar Conta'
                : lang === 'en'
                ? 'Send Reset Link'
                : 'Enviar Ligação'}
            </button>
          </form>

          {authMode !== 'reset' ? (
            <div className="space-y-2.5 pt-2 border-t border-[#E8E1D2] text-center">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('reset');
                  setAuthErrorText(null);
                }}
                className="text-xs font-semibold text-[#5E5649] hover:text-[#1F1B16] underline"
              >
                {lang === 'en' ? 'Forgot password?' : 'Esqueceu a palavra-passe?'}
              </button>
              <p className="text-[11px] text-[#5E5649] leading-relaxed">
                {lang === 'en'
                  ? 'Previously signed in without a password? Use "Forgot password?" to set one and keep your existing account.'
                  : 'Entrava anteriormente sem palavra-passe? Utilize "Esqueceu a palavra-passe?" para definir uma e manter a sua conta.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2 pt-2 border-t border-[#E8E1D2] text-center">
              <p className="text-[11px] text-[#5E5649] leading-relaxed">
                {lang === 'en'
                  ? 'Enter your email address to receive a secure link to create or reset your password.'
                  : 'Introduza o seu e-mail para receber uma ligação segura para criar ou redefinir a sua palavra-passe.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthErrorText(null);
                }}
                className="text-xs font-semibold text-[#1F1B16] underline"
              >
                {lang === 'en' ? 'Back to Sign In' : 'Voltar ao Início de Sessão'}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const currentTabMeta = ALL_NAV_ITEMS.find((item) => item.id === activeTab) || ALL_NAV_ITEMS[0];
  const whatsappDigits = (settings.whatsapp || '').replace(/[^\d]/g, '');

  return (
    <div className="min-h-screen bg-transparent text-[#1F1B16] flex flex-col lg:flex-row">
      {/* Compact Sticky Mobile Top Bar (52px) */}
      <header className="lg:hidden sticky top-0 z-30 h-[52px] bg-white border-b border-[#E8E1D2] px-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label={t('nav.openMenu')}
            className="w-10 h-10 rounded-lg border border-[#E8E1D2] flex items-center justify-center text-[#1F1B16] shrink-0"
          >
            <Menu className="w-4 h-4" />
          </button>
          <span className="text-sm font-semibold text-[#1F1B16] truncate">
            {t(currentTabMeta.labelKey)}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => handleSelectTab('conversas')}
            aria-label={t('portal.tab.conversations')}
            className="relative w-10 h-10 rounded-lg border border-[#E8E1D2] flex items-center justify-center text-[#1F1B16]"
          >
            <Bell className="w-4 h-4" />
            {unreadNotifsCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#9A6F18]" />
            )}
          </button>
          <div className="inline-flex items-center border border-[#E8E1D2] rounded-lg bg-[#FAF8F4] p-0.5">
            <button
              type="button"
              onClick={() => setLang('pt')}
              className={`px-2 py-1 text-[10px] font-bold rounded min-h-[28px] ${
                lang === 'pt' ? 'bg-[#1F1B16] text-white' : 'text-[#5E5649]'
              }`}
            >
              PT
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-2 py-1 text-[10px] font-bold rounded min-h-[28px] ${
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
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Compact Ivory & Gold Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-56 max-w-[82vw] bg-white/95 backdrop-blur-xs border-r border-[#E8E1D2] text-[#1F1B16] flex flex-col transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 shrink-0 ${
          sidebarOpen ? 'translate-x-0 shadow-lg lg:shadow-none' : '-translate-x-full'
        }`}
      >
        <div className="px-3.5 py-3 border-b border-[#E8E1D2] flex items-center justify-between gap-2">
          <ChurchLogo logoUrl={settings.logoUrl} size="sm" variant="dark" />
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label={t('nav.closeMenu')}
            className="lg:hidden p-1.5 rounded-lg text-[#5E5649] hover:bg-[#FAF8F4]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-2.5 space-y-2.5">
          {NAV_GROUPS.map((group) => (
            <div key={group.labelKey} className="space-y-0.5">
              <p className="px-2.5 pb-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7D7465]">
                {t(group.labelKey)}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-left transition-colors min-h-[36px] ${
                      active
                        ? 'bg-[#FBF7EE] text-[#9A6F18] font-semibold border border-[#E5D4AC]/70'
                        : 'text-[#5E5649] font-medium hover:bg-[#FAF8F4] hover:text-[#1F1B16]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#9A6F18]' : 'text-[#7D7465]'}`} />
                      <span className="truncate">{t(item.labelKey)}</span>
                    </span>
                    {item.id === 'conversas' && unreadNotifsCount > 0 && (
                      <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#9A6F18] text-white tabular-nums">
                        {unreadNotifsCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-[#E8E1D2] space-y-2 bg-[#FAF8F4]/60">
          <div className="flex items-center gap-2.5 px-1 min-w-0">
            <MemberAvatar
              src={memberPhotoURL}
              updatedAt={memberProfile?.photoUpdatedAt}
              name={defaultName}
              email={user.email || ''}
              size="sm"
            />
            <div className="text-xs min-w-0">
              <span className="block text-[#1F1B16] font-semibold truncate">
                {defaultName || user.email}
              </span>
              <span className="text-[11px] text-[#5E5649] truncate block">
                {user.email}
              </span>
            </div>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex-1 min-h-[36px] px-2 bg-white hover:bg-[#F3EFE6] border border-[#E8E1D2] text-[#1F1B16] text-[11px] font-medium rounded-lg transition-colors"
            >
              {lang === 'en' ? 'Portals' : 'Portais'}
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="min-h-[36px] inline-flex items-center justify-center gap-1 px-2.5 bg-white border border-[#E8E1D2] hover:border-[#DC2626] hover:text-[#DC2626] text-[#5E5649] text-[11px] font-medium rounded-lg transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              {lang === 'en' ? 'Out' : 'Sair'}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="flex-1 min-w-0 pb-20 lg:pb-8">
        <div className="max-w-6xl mx-auto p-3.5 sm:p-5 lg:p-6 space-y-4">
          {/* Desktop Compact Top Context Bar */}
          <div className="hidden lg:flex items-center justify-between gap-4 pb-3 border-b border-[#E8E1D2]">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#9A6F18] font-semibold">
                {t('portal.title')}
              </p>
              <h1 className="font-serif text-2xl font-semibold text-[#1F1B16] truncate">
                {t(currentTabMeta.labelKey)}
              </h1>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleSelectTab('conversas')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#E8E1D2] hover:border-[#9A6F18] rounded-lg text-xs font-semibold text-[#1F1B16] min-h-[36px]"
              >
                <Bell className="w-3.5 h-3.5 text-[#9A6F18]" />
                <span className="font-mono tabular-nums">{unreadNotifsCount}</span>
              </button>
              <div className="inline-flex items-center gap-0.5 border border-[#E8E1D2] rounded-lg bg-white p-0.5">
                <Globe className="w-3.5 h-3.5 text-[#5E5649] ml-1.5 mr-0.5" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => setLang('pt')}
                  className={`px-2 py-1 text-[11px] font-bold rounded min-h-[28px] ${
                    lang === 'pt' ? 'bg-[#1F1B16] text-white' : 'text-[#5E5649]'
                  }`}
                >
                  PT
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-2 py-1 text-[11px] font-bold rounded min-h-[28px] ${
                    lang === 'en' ? 'bg-[#1F1B16] text-white' : 'text-[#5E5649]'
                  }`}
                >
                  EN
                </button>
              </div>
            </div>
          </div>

          {/* Connectivity & Sync Notice */}
          {(!isOnline || syncError) && (
            <div
              role="status"
              className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2.5 text-amber-900"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <p className="text-xs sm:text-sm font-medium">
                {!isOnline
                  ? lang === 'en'
                    ? 'You are currently offline. Showing last synced information until connection returns.'
                    : 'Está actualmente sem ligação à internet. A mostrar os últimos dados sincronizados até a ligação voltar.'
                  : syncError}
              </p>
            </div>
          )}

          {/* Account Status Banners */}
          {memberProfile?.status === 'suspended' && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-start gap-2.5 text-red-900">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <p className="text-xs sm:text-sm font-medium">{t('portal.suspendedBanner')}</p>
            </div>
          )}
          {memberProfile?.status === 'pending' && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2.5 text-amber-900">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <p className="text-xs sm:text-sm font-medium">{t('portal.pendingBanner')}</p>
            </div>
          )}

          {/* TAB: INICIO (Compact Member Navigation Dashboard) */}
          {activeTab === 'inicio' && (
            <MemberHomeView
              memberName={defaultName}
              memberEmail={user.email || ''}
              photoURL={memberPhotoURL}
              photoUpdatedAt={memberProfile?.photoUpdatedAt}
              profileUpdatedRecently={profileUpdatedRecently}
              unreadCount={unreadNotifsCount}
              onSelectTab={handleSelectTab}
              onOpenPhotoModal={() => setPhotoModalOpen(true)}
              onRemovePhoto={() => setPhotoModalOpen(true)}
              removingPhoto={removingPhoto}
              onLogout={() => void logout()}
            />
          )}

          {/* TAB: SOBRE (About + History + Leadership) */}
          {activeTab === 'sobre' && <MemberChurchInfoView />}

          {/* TAB: AVISOS */}
          {activeTab === 'avisos' && (
            <div className="space-y-3">
              {visibleAnnouncements.length === 0 ? (
                <div className="bg-white border border-[#E8E1D2] rounded-xl p-8 text-center text-xs sm:text-sm text-[#5E5649]">
                  {t('common.noResults')}
                </div>
              ) : (
                <div className="space-y-3">
                  {visibleAnnouncements.map((ann) => (
                    <article
                      key={ann.id}
                      className={`bg-white border rounded-xl p-4 sm:p-5 space-y-1.5 ${
                        ann.isPinned ? 'border-[#9A6F18]/60' : 'border-[#E8E1D2]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[#5E5649]">
                        {ann.isPinned && (
                          <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-[#9A6F18]">
                            <Pin className="w-3 h-3" />
                            {t('home.pinned')}
                          </span>
                        )}
                        <span className="font-semibold text-[#1F1B16] uppercase tracking-wider">
                          {t(`ann.cat.${ann.category}`, ann.category)}
                        </span>
                        {ann.audience === 'members' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#9A6F18] font-semibold">
                              {t('common.membersOnly')}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {formatDisplayDate(ann.publishAt || ann.createdAt)}
                        </span>
                      </div>
                      <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#1F1B16]">
                        <Tx text={ann.title} />
                      </h2>
                      <p className="text-xs sm:text-sm text-[#2B465F] leading-relaxed whitespace-pre-line">
                        <Tx text={ann.body} />
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: PREGACOES */}
          {activeTab === 'pregacoes' && <MemberSermonsView />}

          {/* TAB: EVENTOS */}
          {activeTab === 'eventos' && (
            <div className="space-y-3">
              {events.length === 0 ? (
                <div className="bg-white border border-[#E8E1D2] rounded-xl p-8 text-center text-xs sm:text-sm text-[#5E5649]">
                  {t('events.empty')}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {events.map((ev) => (
                    <article
                      key={ev.id}
                      className="bg-white border border-[#E8E1D2] rounded-xl overflow-hidden flex flex-col"
                    >
                      <div className="aspect-[16/9] bg-[#1F1B16]">
                        <MediaWithFallback
                          src={ev.bannerUrl || GENERATED_IMAGES.worship}
                          alt={ev.title}
                          fallbackTitle={ev.title}
                        />
                      </div>
                      <div className="p-4 space-y-2 flex-1 flex flex-col">
                        <p className="text-[11px] text-[#5E5649]">
                          <span className="font-semibold text-[#9A6F18]">
                            <Tx text={EVENT_TYPE_LABELS[ev.eventType] || ev.eventType} />
                          </span>
                          {' · '}
                          <Tx text={EVENT_STATUS_LABELS[ev.status] || ev.status} />
                        </p>
                        <h3 className="font-serif text-lg font-semibold text-[#1F1B16] leading-snug">
                          <Tx text={ev.title} />
                        </h3>
                        <div className="text-[11px] text-[#2B465F] space-y-0.5 tabular-nums">
                          <p className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-[#9A6F18] shrink-0" />
                            {ev.date} · {ev.startTime}
                          </p>
                          <p className="flex items-start gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#9A6F18] shrink-0 mt-0.5" />
                            <Tx text={ev.location} />
                          </p>
                        </div>
                        <p className="text-xs text-[#5E5649] leading-relaxed flex-1 line-clamp-3">
                          <Tx text={ev.description} />
                        </p>
                        <button
                          type="button"
                          onClick={() => setSelectedEvent(ev)}
                          className="w-full py-2 px-3 border border-[#E8E1D2] hover:bg-[#1F1B16] hover:text-white hover:border-[#1F1B16] text-[#1F1B16] text-[11px] font-bold uppercase tracking-wider rounded-lg transition-colors min-h-[38px]"
                        >
                          {t('events.registration')}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: BIBLIOTECA */}
          {activeTab === 'biblioteca' && (
            <div className="space-y-3">
              {visibleLibraryDocs.length === 0 ? (
                <div className="bg-white border border-[#E8E1D2] rounded-xl p-8 text-center">
                  <FileText className="w-8 h-8 text-[#9A6F18] mx-auto mb-2" />
                  <p className="text-xs sm:text-sm text-[#5E5649]">{t('library.empty')}</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {visibleLibraryDocs.map((docItem) => (
                    <article
                      key={docItem.id}
                      className="bg-white border border-[#E8E1D2] rounded-xl p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <p className="text-[11px] text-[#5E5649] tabular-nums">
                          <span className="font-semibold text-[#9A6F18]">
                            <Tx text={docItem.category} />
                          </span>
                          {' · '}
                          {docItem.fileType}
                          {' · '}
                          {formatFileSize(docItem.fileSize)}
                          {docItem.visibility === 'members' && ` · ${t('common.membersOnly')}`}
                        </p>
                        <h3 className="font-serif text-lg font-semibold text-[#1F1B16] leading-snug">
                          <Tx text={docItem.title} />
                        </h3>
                        <p className="text-xs text-[#5E5649] leading-relaxed line-clamp-3">
                          <Tx text={docItem.description} />
                        </p>
                      </div>
                      <div className="flex items-center gap-2 pt-2.5 border-t border-[#E8E1D2]">
                        <button
                          type="button"
                          onClick={() => void handleDownloadDoc(docItem)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#1F1B16] hover:bg-[#9A6F18] text-white text-[11px] font-bold uppercase tracking-wider rounded-lg min-h-[38px]"
                        >
                          <Download className="w-3.5 h-3.5 text-[#9A6F18]" />
                          {t('common.download')}
                        </button>
                        {canPreviewInBrowser(docItem.fileType) && (
                          <button
                            type="button"
                            onClick={() => void handleOpenPreview(docItem)}
                            className="inline-flex items-center justify-center gap-1 px-3 py-2 border border-[#9A6F18] text-[#1F1B16] hover:bg-[#9A6F18] hover:text-white text-[11px] font-semibold rounded-lg min-h-[38px]"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            {t('common.view')}
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: GALERIA */}
          {activeTab === 'galeria' && (
            <div className="space-y-3">
              {visibleAlbums.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedAlbumId('ALL')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold min-h-[36px] ${
                      selectedAlbumId === 'ALL'
                        ? 'bg-[#1F1B16] text-white'
                        : 'bg-white border border-[#E8E1D2] text-[#1F1B16]'
                    }`}
                  >
                    {t('gallery.allAlbums')}
                  </button>
                  {visibleAlbums.map((album) => (
                    <button
                      key={album.id}
                      type="button"
                      onClick={() => setSelectedAlbumId(album.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold min-h-[36px] ${
                        selectedAlbumId === album.id
                          ? 'bg-[#1F1B16] text-white'
                          : 'bg-white border border-[#E8E1D2] text-[#1F1B16]'
                      }`}
                    >
                      <Tx text={album.name} />
                    </button>
                  ))}
                </div>
              )}

              {visibleGallery.length === 0 ? (
                <div className="bg-white border border-[#E8E1D2] rounded-xl p-8 text-center">
                  <ImageIcon className="w-8 h-8 text-[#9A6F18] mx-auto mb-2" />
                  <p className="text-xs sm:text-sm text-[#5E5649] max-w-md mx-auto">
                    {t('gallery.empty')}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {visibleGallery.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setLightboxItem(item)}
                      className="group bg-white border border-[#E8E1D2] rounded-xl overflow-hidden text-left flex flex-col"
                    >
                      <div className="aspect-[4/3] bg-[#FAF8F4] flex items-center justify-center relative overflow-hidden">
                        {item.mediaType === 'video' ? (
                          <>
                            <ProtectedVideo
                              src={item.mediaUrl}
                              visibility={item.visibility}
                              className="w-full h-full object-contain"
                              preload="metadata"
                              muted
                              playsInline
                            />
                            <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                              <Play className="w-9 h-9 text-white" />
                            </div>
                          </>
                        ) : (
                          <ProtectedImage
                            src={item.mediaUrl}
                            alt={item.title}
                            visibility={item.visibility}
                            className="w-full h-full object-contain"
                            loading="lazy"
                          />
                        )}
                      </div>
                      <div className="p-3 space-y-0.5">
                        <p className="text-[11px] text-[#9A6F18] font-semibold">
                          {translateGalleryCategory(item.category)}
                          {item.visibility === 'members' && ` · ${t('common.membersOnly')}`}
                        </p>
                        <h3 className="font-serif text-base font-semibold text-[#1F1B16] line-clamp-1">
                          <Tx text={item.title} />
                        </h3>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: TRANSPARENCIA */}
          {activeTab === 'transparencia' && (
            <div className="space-y-3">
              <p className="text-xs sm:text-sm text-[#5E5649]">{t('portal.financeDisclaimer')}</p>
              {publishedSummaries.length === 0 ? (
                <div className="bg-white border border-[#E8E1D2] rounded-xl p-8 text-center text-xs sm:text-sm text-[#5E5649]">
                  {t('portal.financeEmpty')}
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  {publishedSummaries.map((summary) => {
                    const goalPct =
                      summary.goalAmount && summary.goalAmount > 0
                        ? Math.min(100, Math.round((summary.totalIncome / summary.goalAmount) * 100))
                        : null;
                    return (
                      <article
                        key={summary.id}
                        className="bg-white border border-[#E8E1D2] rounded-xl p-4 sm:p-5 space-y-4"
                      >
                        <div className="flex items-start justify-between gap-2 border-b border-[#E8E1D2] pb-2.5">
                          <div>
                            <h3 className="font-serif text-xl font-semibold text-[#1F1B16]">
                              <Tx text={summary.periodLabel} />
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
                            <p className="text-sm font-bold text-[#9A6F18] tabular-nums mt-0.5">
                              {formatMoney(summary.totalIncome, summary.currency)}
                            </p>
                          </div>
                          <div className="bg-[#FAF8F4] rounded-lg p-2.5 border border-[#E8E1D2]">
                            <p className="text-[10px] uppercase tracking-wider text-[#5E5649] font-semibold">
                              {t('finance.totalExpense')}
                            </p>
                            <p className="text-sm font-bold text-[#1F1B16] tabular-nums mt-0.5">
                              {formatMoney(summary.totalExpense, summary.currency)}
                            </p>
                          </div>
                          <div className="bg-[#1F1B16] text-white rounded-lg p-2.5">
                            <p className="text-[10px] uppercase tracking-wider text-[#E8E1D2] font-semibold">
                              {t('finance.netBalance')}
                            </p>
                            <p className="text-sm font-bold text-[#9A6F18] tabular-nums mt-0.5">
                              {formatMoney(summary.netBalance, summary.currency)}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <span className="text-[#5E5649] block text-[11px]">{t('finance.tithes')}</span>
                            <span className="font-semibold text-[#1F1B16] tabular-nums">
                              {formatMoney(summary.tithesTotal, summary.currency)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#5E5649] block text-[11px]">{t('finance.offerings')}</span>
                            <span className="font-semibold text-[#1F1B16] tabular-nums">
                              {formatMoney(summary.offeringsTotal, summary.currency)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#5E5649] block text-[11px]">{t('finance.donations')}</span>
                            <span className="font-semibold text-[#1F1B16] tabular-nums">
                              {formatMoney(summary.donationsTotal, summary.currency)}
                            </span>
                          </div>
                        </div>

                        {goalPct !== null && (
                          <div className="space-y-1 pt-2 border-t border-[#E8E1D2]">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-[#1F1B16]">
                                <Tx text={summary.goalLabel || t('finance.goalLabel')} />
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

                        {summary.notes && (
                          <p className="text-xs text-[#5E5649] leading-relaxed pt-2 border-t border-[#E8E1D2] whitespace-pre-line">
                            <Tx text={summary.notes} />
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB: ORACAO */}
          {activeTab === 'oracao' && (
            <div className="bg-white border border-[#E8E1D2] rounded-xl p-4 sm:p-6 max-w-2xl">
              {prayerSuccess ? (
                <div className="text-center py-6 space-y-3">
                  <CheckCircle2 className="w-10 h-10 text-[#9A6F18] mx-auto" />
                  <h2 className="font-serif text-2xl font-semibold text-[#1F1B16]">
                    {lang === 'en' ? 'Prayer Request Received' : 'Pedido de Oração Recebido'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5E5649]">
                    {lang === 'en'
                      ? 'Our intercession and pastoral team will pray faithfully for your request.'
                      : 'A nossa equipa pastoral e de intercessão estará a orar consigo com confidencialidade.'}
                  </p>
                  <div className="flex flex-wrap justify-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setPrayerSuccess(false)}
                      className="px-4 py-2 bg-[#1F1B16] text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[40px]"
                    >
                      {lang === 'en' ? 'Send Another' : 'Enviar Outro'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectTab('conversas')}
                      className="px-4 py-2 border border-[#E8E1D2] text-[#1F1B16] text-xs font-bold uppercase tracking-wider rounded-lg min-h-[40px]"
                    >
                      {t('portal.tab.conversations')}
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={(e) => void handlePrayerSubmit(e)} className="space-y-3.5">
                  <div>
                    <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#1F1B16]">
                      {t('prayer.title')}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#5E5649] mt-0.5">
                      {t('prayer.subtitle')}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                        {t('common.name')} *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={VALIDATION_LIMITS.PRAYER.fullName}
                        value={prayerName}
                        onChange={(e) => setPrayerName(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                        {t('common.phone')}
                      </label>
                      <input
                        type="tel"
                        maxLength={VALIDATION_LIMITS.PRAYER.phone}
                        value={prayerPhone}
                        onChange={(e) => setPrayerPhone(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                      {t('common.email')}
                    </label>
                    <input
                      type="email"
                      value={prayerEmail}
                      onChange={(e) => setPrayerEmail(e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                      {t('prayer.title')} *
                    </label>
                    <textarea
                      required
                      rows={4}
                      minLength={VALIDATION_LIMITS.PRAYER.requestMin}
                      maxLength={VALIDATION_LIMITS.PRAYER.requestMax}
                      value={prayerText}
                      onChange={(e) => setPrayerText(e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <label className="flex items-start gap-2.5 text-xs text-[#2B465F] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prayerConfidential}
                      onChange={(e) => setPrayerConfidential(e.target.checked)}
                      className="mt-0.5 accent-[#9A6F18]"
                    />
                    <span>{t('prayer.confidential')}</span>
                  </label>

                  <button
                    type="submit"
                    disabled={prayerSubmitting}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#9A6F18] hover:bg-[#7F5A10] disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[42px]"
                  >
                    <Send className="w-4 h-4" />
                    {prayerSubmitting ? t('common.saving') : t('prayer.submit')}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* TAB: ASSISTENCIA */}
          {activeTab === 'assistencia' && (
            <div className="bg-white border border-[#E8E1D2] rounded-xl p-4 sm:p-6 max-w-2xl">
              {assistSuccess ? (
                <div className="text-center py-6 space-y-3">
                  <CheckCircle2 className="w-10 h-10 text-[#9A6F18] mx-auto" />
                  <h2 className="font-serif text-2xl font-semibold text-[#1F1B16]">
                    {lang === 'en' ? 'Request Received' : 'Pedido Recebido'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5E5649]">
                    {lang === 'en'
                      ? 'Our pastoral team will reach out to you shortly.'
                      : 'A nossa equipa pastoral entrará em contacto consigo brevemente.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setAssistSuccess(false)}
                    className="px-4 py-2 bg-[#1F1B16] text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[40px]"
                  >
                    {lang === 'en' ? 'New Request' : 'Novo Pedido'}
                  </button>
                </div>
              ) : (
                <form onSubmit={(e) => void handleAssistSubmit(e)} className="space-y-3.5">
                  <div>
                    <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#1F1B16]">
                      {lang === 'en' ? 'Spiritual Assistance' : 'Assistência Espiritual'}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#5E5649] mt-0.5">
                      {lang === 'en'
                        ? 'Request confidential pastoral counseling, visit, or spiritual guidance.'
                        : 'Solicite aconselhamento pastoral confidencial, visita ou orientação espiritual.'}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                        {t('common.name')} *
                      </label>
                      <input
                        type="text"
                        required
                        value={assistName}
                        onChange={(e) => setAssistName(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                        {t('common.phone')} *
                      </label>
                      <input
                        type="tel"
                        required
                        value={assistPhone}
                        onChange={(e) => setAssistPhone(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                      {lang === 'en' ? 'Type of Assistance' : 'Tipo de Assistência'}
                    </label>
                    <select
                      value={assistType}
                      onChange={(e) => setAssistType(e.target.value)}
                      className={inputClass}
                    >
                      {SPIRITUAL_ASSISTANCE_TYPES.map((item) => (
                        <option key={item.pt} value={item.pt}>
                          {lang === 'en' ? item.en : item.pt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                      {t('common.description')} *
                    </label>
                    <textarea
                      required
                      rows={4}
                      value={assistMessage}
                      onChange={(e) => setAssistMessage(e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <label className="flex items-start gap-2.5 text-xs text-[#2B465F] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={assistConfidential}
                      onChange={(e) => setAssistConfidential(e.target.checked)}
                      className="mt-0.5 accent-[#9A6F18]"
                    />
                    <span>{t('prayer.confidential')}</span>
                  </label>

                  <button
                    type="submit"
                    disabled={assistSubmitting}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#9A6F18] hover:bg-[#7F5A10] disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[42px]"
                  >
                    <Send className="w-4 h-4" />
                    {assistSubmitting ? t('common.saving') : t('contact.sendMessage')}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* TAB: CONTACTO */}
          {activeTab === 'contacto' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 bg-white border border-[#E8E1D2] rounded-xl p-4 sm:p-6">
                {contactSuccess ? (
                  <div className="text-center py-6 space-y-3">
                    <CheckCircle2 className="w-10 h-10 text-[#9A6F18] mx-auto" />
                    <h2 className="font-serif text-2xl font-semibold text-[#1F1B16]">
                      {lang === 'en' ? 'Message Sent' : 'Mensagem Enviada'}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setContactSuccess(false)}
                      className="px-4 py-2 bg-[#1F1B16] text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[40px]"
                    >
                      {lang === 'en' ? 'Send Another' : 'Enviar Outra'}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={(e) => void handleContactSubmit(e)} className="space-y-3.5">
                    <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#1F1B16]">
                      {t('contact.sendMessage')}
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                          {t('common.name')} *
                        </label>
                        <input
                          type="text"
                          required
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                          {t('common.phone')}
                        </label>
                        <input
                          type="tel"
                          value={contactPhone}
                          onChange={(e) => setContactPhone(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                        {t('common.email')}
                      </label>
                      <input
                        type="email"
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                        {lang === 'en' ? 'Subject *' : 'Assunto *'}
                      </label>
                      <input
                        type="text"
                        required
                        value={contactSubject}
                        onChange={(e) => setContactSubject(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                        {lang === 'en' ? 'Message *' : 'Mensagem *'}
                      </label>
                      <textarea
                        required
                        rows={4}
                        value={contactMessage}
                        onChange={(e) => setContactMessage(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={contactSubmitting}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#9A6F18] hover:bg-[#7F5A10] disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[42px]"
                    >
                      <Send className="w-4 h-4" />
                      {contactSubmitting ? t('common.saving') : t('contact.sendMessage')}
                    </button>
                  </form>
                )}
              </div>

              <div className="lg:col-span-5 bg-white border border-[#E8E1D2] rounded-xl p-4 sm:p-5 space-y-3 h-fit text-xs sm:text-sm text-[#2B465F]">
                <h3 className="font-serif text-lg font-semibold text-[#1F1B16]">
                  {t('contact.title')}
                </h3>
                {settings.address && (
                  <p className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-[#9A6F18] shrink-0 mt-0.5" />
                    <span><Tx text={settings.address} /></span>
                  </p>
                )}
                {settings.phone && (
                  <p className="flex items-center gap-2 tabular-nums">
                    <Phone className="w-4 h-4 text-[#9A6F18] shrink-0" />
                    {settings.phone}
                  </p>
                )}
                {settings.email && (
                  <p className="flex items-center gap-2 min-w-0">
                    <Mail className="w-4 h-4 text-[#9A6F18] shrink-0" />
                    <span className="truncate">{settings.email}</span>
                  </p>
                )}
                {whatsappDigits && (
                  <a
                    href={`https://wa.me/${whatsappDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center w-full py-2 px-3 bg-[#9A6F18] hover:bg-[#7F5A10] text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[40px]"
                  >
                    WhatsApp
                  </a>
                )}
              </div>
            </div>
          )}

          {/* TAB: TESTEMUNHO */}
          {activeTab === 'testemunho' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#E8E1D2] rounded-xl p-4 sm:p-6">
                {testSuccess ? (
                  <div className="text-center py-6 space-y-3">
                    <CheckCircle2 className="w-10 h-10 text-[#9A6F18] mx-auto" />
                    <h2 className="font-serif text-2xl font-semibold text-[#1F1B16]">
                      {lang === 'en' ? 'Testimony Submitted' : 'Testemunho Enviado'}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#5E5649]">{t('testimonials.submitted')}</p>
                    <button
                      type="button"
                      onClick={() => setTestSuccess(false)}
                      className="px-4 py-2 bg-[#1F1B16] text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[40px]"
                    >
                      {t('testimonials.share')}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={(e) => void handleTestimonySubmit(e)} className="space-y-3.5">
                    <div>
                      <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#1F1B16]">
                        {t('testimonials.share')}
                      </h2>
                      <p className="text-xs text-[#5E5649] mt-0.5">
                        {lang === 'en'
                          ? 'Testimonies are reviewed by leadership before appearing publicly.'
                          : 'Os testemunhos são revistos pela liderança antes da publicação.'}
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                          {t('common.name')} *
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={VALIDATION_LIMITS.TESTIMONIAL.authorName}
                          value={testAuthor}
                          onChange={(e) => setTestAuthor(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                          {lang === 'en' ? 'City (optional)' : 'Cidade (opcional)'}
                        </label>
                        <input
                          type="text"
                          maxLength={VALIDATION_LIMITS.TESTIMONIAL.authorLocation}
                          value={testLocation}
                          onChange={(e) => setTestLocation(e.target.value)}
                          placeholder="Maputo"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                          {t('common.category')} *
                        </label>
                        <select
                          value={testCategory}
                          onChange={(e) => setTestCategory(e.target.value as TestimonialCategory)}
                          className={inputClass}
                        >
                          {TESTIMONIAL_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {translateTestimonialCategory(c)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                        {t('common.title')} *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={VALIDATION_LIMITS.TESTIMONIAL.title}
                        value={testTitle}
                        onChange={(e) => setTestTitle(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                        {t('testimonials.title')} *
                      </label>
                      <textarea
                        required
                        rows={4}
                        minLength={VALIDATION_LIMITS.TESTIMONIAL.contentMin}
                        maxLength={VALIDATION_LIMITS.TESTIMONIAL.contentMax}
                        value={testContent}
                        onChange={(e) => setTestContent(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={testSubmitting}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#9A6F18] hover:bg-[#7F5A10] disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[42px]"
                    >
                      <Send className="w-4 h-4" />
                      {testSubmitting ? t('common.saving') : t('testimonials.share')}
                    </button>
                  </form>
                )}
              </div>

              {approvedTestimonials.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {approvedTestimonials.map((item) => (
                    <article
                      key={item.id}
                      className="bg-white border border-[#E8E1D2] rounded-xl p-4 flex flex-col justify-between gap-2.5"
                    >
                      <div className="space-y-1">
                        <p className="text-[11px] font-semibold text-[#9A6F18]">
                          {translateTestimonialCategory(item.category)}
                        </p>
                        <h3 className="font-serif text-base font-semibold text-[#1F1B16]">
                          <Tx text={item.title} />
                        </h3>
                        <p className="text-xs text-[#2B465F] leading-relaxed">
                          “<Tx text={item.content} />”
                        </p>
                      </div>
                      <p className="text-[11px] text-[#5E5649] pt-2 border-t border-[#E8E1D2]">
                        <span className="font-semibold text-[#1F1B16]">{item.authorName}</span>
                        {item.authorLocation ? ` · ${item.authorLocation}` : ''}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: CONVERSAS & NOTIFICACOES */}
          {activeTab === 'conversas' && (
            <div className="space-y-4">
              {notifications.filter((n) => !n.isRead).length > 0 && (
                <div className="bg-white border border-[#9A6F18]/50 rounded-xl p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#9A6F18]">
                    <Bell className="w-4 h-4" />
                    {lang === 'en' ? 'New Notifications' : 'Novas Notificações'}
                  </div>
                  <div className="divide-y divide-[#E8E1D2]">
                    {notifications
                      .filter((n) => !n.isRead)
                      .slice(0, 6)
                      .map((n) => (
                        <div key={n.id} className="py-2 flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={async () => {
                              if (n.threadId) {
                                setSelectedThreadId(n.threadId);
                              } else {
                                handleSelectTab('avisos');
                              }
                              await markNotificationRead(n.id);
                              setNotifications((prev) =>
                                prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x))
                              );
                            }}
                            className="text-left flex-1 min-w-0"
                          >
                            <p className="text-xs sm:text-sm font-semibold text-[#1F1B16] truncate">
                              <Tx text={n.title} />
                            </p>
                            <p className="text-[11px] text-[#5E5649] truncate">
                              <Tx text={n.preview} />
                            </p>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await markNotificationRead(n.id);
                              setNotifications((prev) =>
                                prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x))
                              );
                            }}
                            className="text-[11px] font-semibold text-[#5E5649] hover:text-[#1F1B16] shrink-0"
                          >
                            {lang === 'en' ? 'Mark read' : 'Marcar lida'}
                          </button>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {loadingThreads ? (
                <div className="bg-white border border-[#E8E1D2] rounded-xl p-8 text-center text-xs sm:text-sm text-[#5E5649]">
                  {t('common.loading')}
                </div>
              ) : threads.length === 0 ? (
                <div className="bg-white border border-[#E8E1D2] rounded-xl p-8 text-center space-y-2">
                  <p className="text-sm text-[#1F1B16]">
                    {lang === 'en'
                      ? 'You have not submitted any requests yet.'
                      : 'Ainda não tem pedidos registados com esta conta.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleSelectTab('oracao')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#9A6F18] text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[38px]"
                  >
                    {t('home.sendPrayer')}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                  <div className="lg:col-span-5 bg-white border border-[#E8E1D2] rounded-xl divide-y divide-[#E8E1D2] overflow-hidden">
                    {threads.map((thread) => {
                      const isSelected = selectedThread?.id === thread.id;
                      return (
                        <button
                          key={thread.id}
                          type="button"
                          onClick={() => setSelectedThreadId(thread.id)}
                          className={`w-full text-left p-3.5 transition-colors ${
                            isSelected ? 'bg-[#FBF7EE]' : 'hover:bg-[#FAF8F4]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#5E5649] mb-0.5">
                            <span className="font-semibold text-[#9A6F18] truncate">
                              {translateInboxCategory(thread.category)}
                            </span>
                            <span className="font-mono tabular-nums shrink-0">
                              {formatDisplayDate(thread.lastMessageAt || thread.createdAt)}
                            </span>
                          </div>
                          <p className="text-sm font-semibold text-[#1F1B16] truncate">
                            {thread.unreadByMember ? '● ' : ''}
                            {thread.subject}
                          </p>
                          <p className="text-[11px] text-[#5E5649] mt-0.5">
                            {translateMessageStatus(thread.status)}
                            {thread.replyCount > 0 && ` · ${thread.replyCount}`}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="lg:col-span-7 bg-white border border-[#E8E1D2] rounded-xl p-4 sm:p-5 space-y-4">
                    {selectedThread ? (
                      <>
                        <div className="pb-3 border-b border-[#E8E1D2] space-y-1">
                          <p className="text-[11px] font-semibold text-[#9A6F18]">
                            {translateInboxCategory(selectedThread.category)} ·{' '}
                            <span className="text-[#1F1B16]">
                              {translateMessageStatus(selectedThread.status)}
                            </span>
                          </p>
                          <h3 className="font-serif text-xl font-semibold text-[#1F1B16]">
                            {selectedThread.subject}
                          </h3>
                          <p className="text-[11px] text-[#5E5649]">
                            {formatDisplayDate(selectedThread.createdAt)}
                            {selectedThread.isConfidential &&
                              ` · ${lang === 'en' ? 'Confidential' : 'Confidencial'}`}
                          </p>
                        </div>

                        <div className="bg-[#FAF8F4] border border-[#E8E1D2] rounded-lg p-3.5 space-y-1">
                          <p className="text-xs font-bold text-[#1F1B16]">
                            {selectedThread.senderName}
                          </p>
                          <p className="text-xs sm:text-sm text-[#1F1B16] leading-relaxed whitespace-pre-line">
                            {selectedThread.message}
                          </p>
                        </div>

                        <div className="space-y-2.5">
                          {loadingReplies ? (
                            <p className="text-xs text-[#5E5649]">{t('common.loading')}</p>
                          ) : replies.length === 0 ? (
                            <p className="text-xs text-[#5E5649] italic">
                              {lang === 'en'
                                ? 'No pastoral replies yet. Our team will respond soon.'
                                : 'Ainda não há respostas registadas. A liderança responderá brevemente.'}
                            </p>
                          ) : (
                            replies.map((rep) => (
                              <div
                                key={rep.id}
                                className={`rounded-lg p-3.5 border ${
                                  rep.senderRole === 'admin'
                                    ? 'bg-white border-[#9A6F18]'
                                    : 'bg-[#FAF8F4] border-[#E8E1D2]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
                                  <span className="font-bold text-[#1F1B16]">
                                    {rep.senderName}
                                    {rep.senderRole === 'admin' &&
                                      ` · ${lang === 'en' ? 'Leadership' : 'Liderança'}`}
                                  </span>
                                  <span className="font-mono text-[#5E5649] tabular-nums">
                                    {formatDisplayDate(rep.createdAt)}
                                  </span>
                                </div>
                                <p className="text-xs sm:text-sm text-[#1F1B16] whitespace-pre-line leading-relaxed">
                                  {rep.message}
                                </p>
                              </div>
                            ))
                          )}
                        </div>

                        {selectedThread.status !== 'arquivada' && (
                          <form
                            onSubmit={(e) => void handleSendMemberReply(e)}
                            className="space-y-2.5 pt-2 border-t border-[#E8E1D2]"
                          >
                            <textarea
                              required
                              rows={3}
                              maxLength={VALIDATION_LIMITS.CONVERSATION.replyMax}
                              value={replyText}
                              onChange={(e) => setReplyText(e.target.value)}
                              placeholder={
                                lang === 'en'
                                  ? 'Write your reply here...'
                                  : 'Escreva aqui a sua resposta...'
                              }
                              className={inputClass}
                            />
                            <button
                              type="submit"
                              disabled={sendingReply || !replyText.trim()}
                              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1F1B16] hover:bg-[#9A6F18] disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[40px]"
                            >
                              <Send className="w-3.5 h-3.5 text-[#9A6F18]" />
                              {sendingReply
                                ? t('common.saving')
                                : lang === 'en'
                                ? 'Send Reply'
                                : 'Enviar Resposta'}
                            </button>
                          </form>
                        )}
                      </>
                    ) : (
                      <p className="text-xs text-[#5E5649]">{t('common.noResults')}</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB: PERFIL */}
          {activeTab === 'perfil' && (
            <div className="bg-white/95 border border-[#E8E1D2] rounded-xl p-4 sm:p-6 max-w-xl space-y-5 shadow-[0_2px_10px_rgba(31,27,22,0.04)]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E8E1D2]">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="relative shrink-0">
                    <MemberAvatar
                      src={memberPhotoURL}
                      updatedAt={memberProfile?.photoUpdatedAt}
                      name={defaultName}
                      email={user.email || ''}
                      size="xl"
                    />
                    <button
                      type="button"
                      onClick={() => setPhotoModalOpen(true)}
                      aria-label={lang === 'en' ? 'Change profile photo' : 'Alterar fotografia de perfil'}
                      className="absolute -bottom-0.5 -right-0.5 w-8 h-8 rounded-full bg-[#9A6F18] hover:bg-[#7F5A10] text-white border-2 border-white flex items-center justify-center shadow-sm transition-colors"
                    >
                      <Camera className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#1F1B16] truncate">
                      {defaultName || (lang === 'en' ? 'Personal Profile' : 'Perfil Pessoal')}
                    </h2>
                    <p className="text-xs text-[#5E5649] truncate mt-0.5">{user.email}</p>
                    {profileUpdatedRecently && (
                      <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[#15803D] mt-1">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{lang === 'en' ? 'Profile updated' : 'Perfil actualizado'}</span>
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPhotoModalOpen(true)}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 rounded-lg bg-[#9A6F18] hover:bg-[#7F5A10] text-white text-xs font-semibold shadow-xs transition-colors"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>
                    {memberPhotoURL
                      ? lang === 'en'
                        ? 'Change Photo'
                        : 'Alterar Fotografia'
                      : lang === 'en'
                      ? 'Upload Photo'
                      : 'Carregar Fotografia'}
                  </span>
                </button>
                {memberPhotoURL &&
                  (confirmRemovePhoto ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={removingPhoto}
                        onClick={() => void handleQuickRemovePhoto()}
                        className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 rounded-lg bg-[#B91C1C] hover:bg-red-800 text-white text-xs font-semibold disabled:opacity-60"
                      >
                        {removingPhoto && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        {lang === 'en' ? 'Confirm Remove' : 'Confirmar Remoção'}
                      </button>
                      <button
                        type="button"
                        disabled={removingPhoto}
                        onClick={() => setConfirmRemovePhoto(false)}
                        className="min-h-[42px] px-3 rounded-lg border border-[#E8E1D2] text-xs font-medium text-[#5E5649]"
                      >
                        {t('common.cancel')}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={removingPhoto}
                      onClick={() => setConfirmRemovePhoto(true)}
                      className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 rounded-lg border border-red-200 text-[#B91C1C] hover:bg-red-50 text-xs font-semibold"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{lang === 'en' ? 'Remove Photo' : 'Remover Foto'}</span>
                    </button>
                  ))}
              </div>

              <form onSubmit={(e) => void handleSaveMemberSettings(e)} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                      {t('common.name')}
                    </label>
                    <input
                      type="text"
                      required
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                      {t('common.phone')}
                    </label>
                    <input
                      type="tel"
                      value={profilePhone}
                      onChange={(e) => setProfilePhone(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                    {lang === 'en' ? 'Preferred Language' : 'Idioma Preferido'}
                  </label>
                  <div className="inline-flex items-center border border-[#E8E1D2] rounded-lg bg-[#FAF8F4] p-0.5">
                    <button
                      type="button"
                      onClick={() => setLang('pt')}
                      className={`px-3 py-1.5 text-xs font-bold rounded-md min-h-[36px] ${
                        lang === 'pt' ? 'bg-[#1F1B16] text-white' : 'text-[#5E5649]'
                      }`}
                    >
                      Português (PT-MZ)
                    </button>
                    <button
                      type="button"
                      onClick={() => setLang('en')}
                      className={`px-3 py-1.5 text-xs font-bold rounded-md min-h-[36px] ${
                        lang === 'en' ? 'bg-[#1F1B16] text-white' : 'text-[#5E5649]'
                      }`}
                    >
                      English (EN)
                    </button>
                  </div>
                </div>

                {hasPasswordProvider ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#E8E1D2]">
                    <div>
                      <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                        {lang === 'en'
                          ? 'Current password (only to change)'
                          : 'Palavra-passe actual (para alterar)'}
                      </label>
                      <input
                        type="password"
                        value={currentPwd}
                        onChange={(e) => setCurrentPwd(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                        {lang === 'en' ? 'New password (optional)' : 'Nova palavra-passe (opcional)'}
                      </label>
                      <input
                        type="password"
                        value={newPwd}
                        onChange={(e) => setNewPwd(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>
                ) : (
                  user.email && (
                    <div className="pt-3 border-t border-[#E8E1D2] space-y-2.5">
                      <p className="text-xs text-[#5E5649] leading-relaxed">
                        {lang === 'en'
                          ? 'Your account does not have a password set yet. Send a secure link to your email to create one.'
                          : 'A sua conta ainda não tem uma palavra-passe definida. Envie uma ligação segura para o seu e-mail para criar uma.'}
                      </p>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await resetPassword(user.email || '');
                            showToast(
                              lang === 'en'
                                ? 'Password setup link sent to your email.'
                                : 'Ligação para definir palavra-passe enviada para o seu e-mail.'
                            );
                          } catch (err) {
                            showToast(mapFirebaseAuthError(err, lang), 'error');
                          }
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2 border border-[#E8E1D2] bg-[#FAF8F4] hover:bg-[#F5EBD3] text-[#1F1B16] text-xs font-bold uppercase tracking-wider rounded-lg min-h-[40px]"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-[#9A6F18]" />
                        {lang === 'en'
                          ? 'Send Password Setup Link'
                          : 'Enviar Ligação para Definir Palavra-passe'}
                      </button>
                    </div>
                  )
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="px-5 py-2.5 bg-[#9A6F18] hover:bg-[#7F5A10] text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[42px]"
                  >
                    {savingProfile ? t('common.saving') : t('common.save')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-red-200 text-red-700 hover:bg-red-50 text-xs font-bold uppercase tracking-wider rounded-lg min-h-[42px]"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    {t('common.logout')}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </main>

      <ProfilePhotoEditorModal
        open={photoModalOpen}
        uid={user.uid}
        currentPhotoURL={memberPhotoURL}
        currentPhotoUpdatedAt={memberProfile?.photoUpdatedAt}
        displayName={defaultName}
        email={user.email || ''}
        preferredLanguage={lang}
        onClose={() => setPhotoModalOpen(false)}
        onSuccess={() => {
          markProfileUpdated();
          void refreshMemberProfile();
        }}
      />

      {/* Compact Mobile Bottom Quick Navigation (56px) */}
      <nav
        aria-label={t('portal.title')}
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-[56px] bg-white/95 backdrop-blur-sm border-t border-[#E8E1D2] grid grid-cols-5 items-center"
      >
        {[
          { id: 'inicio' as const, label: t('portal.tab.home'), icon: Home },
          { id: 'eventos' as const, label: t('portal.tab.events'), icon: Calendar },
          { id: 'oracao' as const, label: t('portal.tab.prayer'), icon: HeartHandshake },
          { id: 'conversas' as const, label: t('portal.tab.conversations'), icon: MessageSquare },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectTab(item.id)}
              className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold relative ${
                active ? 'text-[#9A6F18]' : 'text-[#5E5649]'
              }`}
            >
              <Icon className="w-4.5 h-4.5" />
              <span className="truncate max-w-full px-1">{item.label}</span>
              {item.id === 'conversas' && unreadNotifsCount > 0 && (
                <span className="absolute top-1.5 right-3 w-2 h-2 rounded-full bg-[#9A6F18]" />
              )}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className="h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-[#5E5649]"
        >
          <Menu className="w-4.5 h-4.5" />
          <span>{t('portal.menu')}</span>
        </button>
      </nav>

      {/* Event Details Modal */}
      {selectedEvent && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E8E1D2] rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="aspect-[16/9] bg-[#1F1B16] relative">
              <MediaWithFallback
                src={selectedEvent.bannerUrl || GENERATED_IMAGES.worship}
                alt={selectedEvent.title}
              />
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                aria-label={t('common.close')}
                className="absolute top-3 right-3 w-10 h-10 rounded-full bg-white/95 text-[#1F1B16] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-xs text-[#5E5649]">
                <span className="font-semibold text-[#9A6F18]">
                  <Tx text={EVENT_TYPE_LABELS[selectedEvent.eventType] || selectedEvent.eventType} />
                </span>{' '}
                · <Tx text={EVENT_STATUS_LABELS[selectedEvent.status] || selectedEvent.status} />
              </p>
              <h3 className="font-serif text-2xl font-semibold text-[#1F1B16]">
                <Tx text={selectedEvent.title} />
              </h3>
              <div className="space-y-1 text-xs sm:text-sm text-[#2B465F] tabular-nums">
                <p>
                  <strong>{t('events.time')}:</strong> {selectedEvent.date} · {selectedEvent.startTime}
                </p>
                <p>
                  <strong>{t('events.location')}:</strong> <Tx text={selectedEvent.location} />
                </p>
                {selectedEvent.registrationInfo && (
                  <p>
                    <strong>{t('events.registration')}:</strong>{' '}
                    <Tx text={selectedEvent.registrationInfo} />
                  </p>
                )}
              </div>
              <p className="text-sm text-[#5E5649] leading-relaxed whitespace-pre-line">
                <Tx text={selectedEvent.description} />
              </p>
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedEvent(null)}
                  className="px-4 py-2 bg-[#1F1B16] text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[40px]"
                >
                  {t('common.close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Gallery Lightbox */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl max-w-4xl w-full max-h-[92vh] overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-[#E8E1D2] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#9A6F18]">
                  {translateGalleryCategory(lightboxItem.category)}
                </p>
                <h3 className="font-serif text-lg font-semibold text-[#1F1B16] truncate">
                  <Tx text={lightboxItem.title} />
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                aria-label={t('common.close')}
                className="w-10 h-10 rounded-lg border border-[#E8E1D2] flex items-center justify-center text-[#1F1B16]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 bg-[#FAF8F4] flex items-center justify-center p-3 overflow-auto">
              {lightboxItem.mediaType === 'video' ? (
                <ProtectedVideo
                  src={lightboxItem.mediaUrl}
                  visibility={lightboxItem.visibility}
                  controls
                  autoPlay
                  playsInline
                  className="max-h-[70vh] max-w-full rounded-lg"
                />
              ) : (
                <ProtectedImage
                  src={lightboxItem.mediaUrl}
                  alt={lightboxItem.title}
                  visibility={lightboxItem.visibility}
                  className="max-h-[70vh] max-w-full object-contain rounded-lg"
                />
              )}
            </div>
            {lightboxItem.description && (
              <div className="px-4 py-2.5 border-t border-[#E8E1D2] text-xs sm:text-sm text-[#5E5649]">
                <Tx text={lightboxItem.description} />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Library Preview Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E8E1D2] rounded-xl max-w-4xl w-full h-[85vh] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E8E1D2] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] text-[#9A6F18] font-semibold">
                  <Tx text={previewDoc.category} /> · {previewDoc.fileType}
                </p>
                <h3 className="font-serif text-lg font-semibold text-[#1F1B16] truncate">
                  <Tx text={previewDoc.title} />
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleDownloadDoc(previewDoc)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#9A6F18] text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[38px]"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t('common.download')}
                </button>
                <button
                  type="button"
                  onClick={closePreview}
                  aria-label={t('common.close')}
                  className="w-10 h-10 rounded-lg border border-[#E8E1D2] flex items-center justify-center text-[#1F1B16]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-[#FAF8F4] flex items-center justify-center overflow-auto p-3">
              {previewLoading ? (
                <p className="text-sm text-[#5E5649]">{t('common.loading')}</p>
              ) : previewBlobUrl ? (
                previewDoc.fileType === 'PDF' ? (
                  <iframe
                    src={previewBlobUrl}
                    title={previewDoc.title}
                    className="w-full h-full rounded-lg border border-[#E8E1D2] bg-white"
                  />
                ) : previewDoc.fileType === 'JPG' || previewDoc.fileType === 'PNG' ? (
                  <img
                    src={previewBlobUrl}
                    alt={previewDoc.title}
                    className="max-h-full max-w-full object-contain rounded-lg"
                  />
                ) : previewDoc.fileType === 'MP3' ? (
                  <audio controls src={previewBlobUrl} className="w-full max-w-md" />
                ) : previewDoc.fileType === 'MP4' ? (
                  <video controls src={previewBlobUrl} className="max-h-full max-w-full rounded-lg" />
                ) : null
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
