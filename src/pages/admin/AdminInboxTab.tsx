import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Bell,
  Check,
  CheckCircle2,
  HeartHandshake,
  Inbox,
  Lock,
  Mail,
  MessageSquareHeart,
  Phone,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { INBOX_CATEGORIES, MESSAGE_STATUS_LABELS } from '../../data/defaults';
import {
  deleteConversationThread,
  markConversationRead,
  markNotificationRead,
  saveAdminTestimonial,
  sendConversationReply,
  subscribeToConversationReplies,
  updateConversationStatus,
} from '../../services/firestoreService';
import type {
  ConversationReply,
  ConversationThread,
  InboxCategory,
  MessageStatus,
  PortalNotification,
  Testimonial,
} from '../../types/church';
import { VALIDATION_LIMITS } from '../../types/church';
import { useToast } from '../../components/Toast';

type InboxFilterTab = 'todas' | 'novas' | 'pendentes' | 'respondidas' | 'arquivadas';

export function AdminInboxTab({
  threads,
  notifications,
  testimonials,
  onRefresh,
}: {
  threads: ConversationThread[];
  notifications: PortalNotification[];
  testimonials: Testimonial[];
  onRefresh: () => Promise<void>;
}) {
  const { user } = useAuth();
  const {
    lang,
    translateInboxCategory,
    translateMessageStatus,
    formatDisplayDate,
  } = useLanguage();
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState<InboxFilterTab>('todas');
  const [categoryFilter, setCategoryFilter] = useState<string>('Todas');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replies, setReplies] = useState<ConversationReply[]>([]);
  const [loadingReplies, setLoadingReplies] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Summary metrics
  const summary = useMemo(() => {
    const total = threads.length;
    const pending = threads.filter((t) =>
      t.status === 'nova' || t.status === 'pendente' || t.status === 'em_atendimento'
    ).length;
    const prayerCount = threads.filter((t) => t.category === 'Pedidos de Oração').length;
    const awaitingResponse = threads.filter(
      (t) => t.status !== 'respondida' && t.status !== 'resolvida' && t.status !== 'arquivada'
    ).length;
    const responded = threads.filter(
      (t) => t.status === 'respondida' || t.status === 'resolvida'
    ).length;
    const pendingTestimonies = testimonials.filter((t) => t.status === 'pending').length;
    return { total, pending, prayerCount, awaitingResponse, responded, pendingTestimonies };
  }, [threads, testimonials]);

  const unreadNotifs = useMemo(
    () => notifications.filter((n) => !n.isRead),
    [notifications]
  );

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return threads.filter((t) => {
      if (statusFilter === 'novas' && !(t.status === 'nova' || t.unreadByAdmin)) return false;
      if (
        statusFilter === 'pendentes' &&
        !(t.status === 'pendente' || t.status === 'em_atendimento')
      ) {
        return false;
      }
      if (
        statusFilter === 'respondidas' &&
        !(t.status === 'respondida' || t.status === 'resolvida')
      ) {
        return false;
      }
      if (statusFilter === 'arquivadas' && t.status !== 'arquivada') return false;
      if (categoryFilter !== 'Todas' && t.category !== categoryFilter) return false;
      if (q) {
        const hay = `${t.senderName} ${t.senderPhone || ''} ${t.senderEmail || ''} ${t.subject} ${t.message}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [threads, statusFilter, categoryFilter, searchQuery]);

  useEffect(() => {
    if (!selectedId && filteredThreads.length > 0) {
      setSelectedId(filteredThreads[0].id);
    }
  }, [filteredThreads, selectedId]);

  const selectedThread = useMemo(
    () => threads.find((t) => t.id === selectedId) || null,
    [threads, selectedId]
  );

  const linkedTestimonial = useMemo(
    () =>
      selectedThread?.linkedTestimonialId
        ? testimonials.find((t) => t.id === selectedThread.linkedTestimonialId) || null
        : null,
    [selectedThread, testimonials]
  );

  const selectedThreadId = selectedThread?.id || null;
  const selectedUnreadByAdmin = Boolean(selectedThread?.unreadByAdmin);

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
    if (selectedThread && selectedUnreadByAdmin) {
      void markConversationRead(selectedThread, 'admin');
    }
  }, [selectedThread, selectedUnreadByAdmin]);

  const loadSelectedReplies = useCallback(async (_thread: ConversationThread | null) => {
    // Replies stay synchronized in real time via subscribeToConversationReplies
  }, []);

  const handleSelectThread = async (thread: ConversationThread) => {
    setSelectedId(thread.id);
    setConfirmDeleteId(null);
    if (thread.unreadByAdmin) {
      await markConversationRead(thread, 'admin');
      await onRefresh();
    }
  };

  const handleStatusChange = async (thread: ConversationThread, nextStatus: MessageStatus) => {
    try {
      await updateConversationStatus(thread.id, nextStatus, {
        unreadByAdmin: false,
        ...(nextStatus === 'resolvida' || nextStatus === 'arquivada'
          ? { unreadByMember: false }
          : {}),
      });
      showToast(
        lang === 'en' ? 'Conversation status updated.' : 'Estado da conversa actualizado.'
      );
      await onRefresh();
    } catch {
      showToast(
        lang === 'en' ? 'Failed to update status.' : 'Erro ao actualizar o estado.',
        'error'
      );
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedThread || !replyText.trim() || !user) return;
    setSendingReply(true);
    try {
      const adminLabel = user.displayName || user.email || 'Equipa Pastoral';
      await sendConversationReply(selectedThread, replyText, 'admin', adminLabel);
      setReplyText('');
      showToast(
        selectedThread.memberUid
          ? lang === 'en'
            ? 'Reply saved and sent to the member account.'
            : 'Resposta guardada e notificada na Área dos Membros.'
          : lang === 'en'
          ? 'Reply recorded in conversation history.'
          : 'Resposta registada no histórico da conversa.'
      );
      await Promise.all([onRefresh(), loadSelectedReplies(selectedThread)]);
    } catch {
      showToast(
        lang === 'en' ? 'Could not send reply.' : 'Erro ao enviar resposta.',
        'error'
      );
    } finally {
      setSendingReply(false);
    }
  };

  const handleModerateTestimonial = async (status: Testimonial['status']) => {
    if (!linkedTestimonial) return;
    try {
      await saveAdminTestimonial({ ...linkedTestimonial, status }, linkedTestimonial.id);
      if (selectedThread) {
        await updateConversationStatus(
          selectedThread.id,
          status === 'approved' ? 'resolvida' : 'arquivada',
          { unreadByAdmin: false }
        );
      }
      showToast(
        status === 'approved'
          ? lang === 'en'
            ? 'Testimony approved for public display.'
            : 'Testemunho aprovado para publicação!'
          : lang === 'en'
          ? 'Testimony rejected.'
          : 'Testemunho rejeitado.'
      );
      await onRefresh();
    } catch {
      showToast(
        lang === 'en' ? 'Error updating testimony.' : 'Erro ao moderar testemunho.',
        'error'
      );
    }
  };

  const handleDelete = async (threadId: string) => {
    try {
      await deleteConversationThread(threadId);
      setSelectedId(null);
      setConfirmDeleteId(null);
      showToast(lang === 'en' ? 'Conversation deleted.' : 'Conversa eliminada.');
      await onRefresh();
    } catch {
      showToast(
        lang === 'en' ? 'Error deleting conversation.' : 'Erro ao eliminar conversa.',
        'error'
      );
    }
  };

  const summaryCards = [
    {
      label: lang === 'en' ? 'Total Messages' : 'Total de Mensagens',
      value: summary.total,
      icon: Inbox,
      onClick: () => {
        setStatusFilter('todas');
        setCategoryFilter('Todas');
      },
    },
    {
      label: lang === 'en' ? 'Pending' : 'Mensagens Pendentes',
      value: summary.pending,
      icon: Bell,
      onClick: () => setStatusFilter('pendentes'),
    },
    {
      label: lang === 'en' ? 'Prayer Requests' : 'Pedidos de Oração',
      value: summary.prayerCount,
      icon: HeartHandshake,
      onClick: () => {
        setStatusFilter('todas');
        setCategoryFilter('Pedidos de Oração');
      },
    },
    {
      label: lang === 'en' ? 'Awaiting Response' : 'A Aguardar Resposta',
      value: summary.awaitingResponse,
      icon: Mail,
      onClick: () => setStatusFilter('novas'),
    },
    {
      label: lang === 'en' ? 'Responded / Resolved' : 'Respondidas',
      value: summary.responded,
      icon: CheckCircle2,
      onClick: () => setStatusFilter('respondidas'),
    },
    {
      label: lang === 'en' ? 'New Testimonies' : 'Novos Testemunhos',
      value: summary.pendingTestimonies,
      icon: MessageSquareHeart,
      onClick: () => {
        setStatusFilter('todas');
        setCategoryFilter('Testemunhos');
      },
    },
  ];

  const statusTabs: { id: InboxFilterTab; pt: string; en: string }[] = [
    { id: 'todas', pt: 'Todas', en: 'All' },
    { id: 'novas', pt: 'Novas', en: 'New' },
    { id: 'pendentes', pt: 'Pendentes', en: 'Pending' },
    { id: 'respondidas', pt: 'Respondidas', en: 'Responded' },
    { id: 'arquivadas', pt: 'Arquivadas', en: 'Archived' },
  ];

  return (
    <div className="space-y-3">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              className="text-left bg-white border border-[#E8E1D2] hover:border-[#9A6F18] rounded-xl p-2.5 sm:p-3 transition-colors"
            >
              <Icon className="w-3.5 h-3.5 text-[#9A6F18] mb-1" />
              <p className="font-mono text-lg sm:text-xl font-semibold text-[#1F1B16] tabular-nums leading-tight">
                {card.value}
              </p>
              <p className="text-[10.5px] font-medium text-[#5E5649] mt-0.5 leading-snug truncate">
                {card.label}
              </p>
            </button>
          );
        })}
      </div>

      {/* Unread Internal Notifications */}
      {unreadNotifs.length > 0 && (
        <div className="bg-white border border-[#9A6F18] rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#9A6F18]">
              <Bell className="w-4 h-4" />
              {lang === 'en'
                ? `Unread Notifications (${unreadNotifs.length})`
                : `Notificações Não Lidas (${unreadNotifs.length})`}
            </span>
          </div>
          <div className="divide-y divide-[#E8E1D2]">
            {unreadNotifs.slice(0, 4).map((n) => (
              <div key={n.id} className="py-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={async () => {
                    setSelectedId(n.threadId);
                    await markNotificationRead(n.id);
                    await onRefresh();
                  }}
                  className="text-left flex-1 min-w-0"
                >
                  <p className="text-xs font-bold text-[#1F1B16] truncate">{n.title}</p>
                  <p className="text-xs text-[#5E5649] truncate">{n.preview}</p>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await markNotificationRead(n.id);
                    await onRefresh();
                  }}
                  className="text-[11px] font-semibold text-[#5E5649] hover:text-[#1F1B16] shrink-0"
                >
                  {lang === 'en' ? 'Dismiss' : 'Marcar lida'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters & Search Bar */}
      <div className="bg-white border border-[#E8E1D2] rounded-xl p-3 space-y-2">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
          {/* Status Filter Buttons */}
          <div className="flex flex-wrap gap-1">
            {statusTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold transition-colors min-h-[32px] ${
                  statusFilter === tab.id
                    ? 'bg-[#1F1B16] text-white'
                    : 'bg-[#FAF8F4] text-[#5E5649] hover:text-[#1F1B16]'
                }`}
              >
                {lang === 'en' ? tab.en : tab.pt}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative w-full lg:w-64">
            <Search className="w-3.5 h-3.5 text-[#5E5649] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                lang === 'en' ? 'Search name, phone or message...' : 'Pesquisar nome, telefone ou texto...'
              }
              className="w-full pl-8 pr-3 py-1.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#9A6F18]"
            />
          </div>
        </div>

        {/* Category Filters */}
        <div className="flex flex-wrap gap-1 pt-2 border-t border-[#E8E1D2]">
          {['Todas', ...INBOX_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                categoryFilter === cat
                  ? 'bg-[#9A6F18] text-white font-bold'
                  : 'border border-[#E8E1D2] text-[#5E5649] hover:text-[#1F1B16]'
              }`}
            >
              {cat === 'Todas'
                ? lang === 'en'
                  ? 'All Categories'
                  : 'Todas Categorias'
                : translateInboxCategory(cat as InboxCategory)}
            </button>
          ))}
        </div>
      </div>

      {/* Master-Detail Conversation Area */}
      {filteredThreads.length === 0 ? (
        <div className="bg-white border border-[#E8E1D2] rounded-xl p-8 text-center">
          <p className="text-xs text-[#5E5649]">
            {lang === 'en'
              ? 'No messages match the selected filters.'
              : 'Nenhuma mensagem encontrada para os filtros seleccionados.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          {/* Left Column: Inbox Thread List */}
          <div className="lg:col-span-5 bg-white border border-[#E8E1D2] rounded-xl divide-y divide-[#E8E1D2] max-h-[620px] overflow-y-auto">
            {filteredThreads.map((thread) => {
              const selected = selectedThread?.id === thread.id;
              return (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => void handleSelectThread(thread)}
                  className={`w-full text-left p-3 transition-colors ${
                    selected
                      ? 'bg-[#FBF7EE] ring-1 ring-inset ring-[#9A6F18]/30'
                      : thread.unreadByAdmin
                      ? 'bg-[#FBF7EE]/60 hover:bg-[#FAF8F4]'
                      : 'hover:bg-[#FAF8F4]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#5E5649] mb-1">
                    <span className="font-semibold text-[#9A6F18] truncate">
                      {translateInboxCategory(thread.category)}
                    </span>
                    <span className="font-mono tabular-nums shrink-0">
                      {formatDisplayDate(thread.lastMessageAt || thread.createdAt)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {thread.unreadByAdmin && (
                      <span
                        className="w-2 h-2 rounded-full bg-[#9A6F18] shrink-0"
                        aria-label={lang === 'en' ? 'Unread' : 'Não lida'}
                      />
                    )}
                    <p
                      className={`text-sm truncate ${
                        thread.unreadByAdmin
                          ? 'font-bold text-[#1F1B16]'
                          : 'font-semibold text-[#1F1B16]'
                      }`}
                    >
                      {thread.senderName}
                    </p>
                  </div>

                  <p className="text-xs font-medium text-[#1F1B16] truncate mt-0.5">
                    {thread.subject}
                  </p>
                  <p className="text-xs text-[#5E5649] line-clamp-2 mt-1">
                    {thread.lastReplyPreview || thread.message}
                  </p>

                  <div className="mt-2 flex items-center justify-between text-[11px] text-[#5E5649]">
                    <span>{translateMessageStatus(thread.status)}</span>
                    {thread.isConfidential && (
                      <span className="inline-flex items-center gap-1 text-[#9A6F18] font-semibold">
                        <Lock className="w-3 h-3" />
                        {lang === 'en' ? 'Confidential' : 'Confidencial'}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Column: Thread Detail & Reply */}
          <div className="lg:col-span-7 bg-white border border-[#E8E1D2] rounded-xl p-4 space-y-3.5">
            {selectedThread ? (
              <>
                <div className="pb-3 border-b border-[#E8E1D2] space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold text-[#9A6F18]">
                        {translateInboxCategory(selectedThread.category)}
                        {selectedThread.assistanceType
                          ? ` · ${selectedThread.assistanceType}`
                          : ''}
                      </p>
                      <h3 className="font-serif text-lg sm:text-xl font-semibold text-[#1F1B16] mt-0.5 leading-tight">
                        {selectedThread.subject}
                      </h3>
                    </div>

                    <select
                      value={selectedThread.status}
                      onChange={(e) =>
                        void handleStatusChange(selectedThread, e.target.value as MessageStatus)
                      }
                      aria-label={lang === 'en' ? 'Message status' : 'Estado da mensagem'}
                      className="px-3 py-2 bg-[#FAF8F4] border border-[#E8E1D2] rounded-lg text-xs font-bold text-[#1F1B16]"
                    >
                      {Object.keys(MESSAGE_STATUS_LABELS).map((st) => (
                        <option key={st} value={st}>
                          {translateMessageStatus(st)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Sender Info */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#2B465F]">
                    <span className="font-semibold text-[#1F1B16]">
                      {selectedThread.senderName}
                    </span>
                    {selectedThread.senderPhone && (
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Phone className="w-3.5 h-3.5 text-[#9A6F18]" />
                        {selectedThread.senderPhone}
                      </span>
                    )}
                    {selectedThread.senderEmail && (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5 text-[#9A6F18]" />
                        {selectedThread.senderEmail}
                      </span>
                    )}
                    <span className="font-mono text-[#5E5649]">
                      {formatDisplayDate(selectedThread.createdAt)}
                    </span>
                    {selectedThread.isConfidential && (
                      <span className="inline-flex items-center gap-1 text-[#9A6F18] font-semibold">
                        <Lock className="w-3.5 h-3.5" />
                        {lang === 'en' ? 'Confidential' : 'Confidencial'}
                      </span>
                    )}
                  </div>

                  {/* Quick Actions */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {selectedThread.status !== 'resolvida' && (
                      <button
                        type="button"
                        onClick={() => void handleStatusChange(selectedThread, 'resolvida')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1F1B16] text-white text-xs font-semibold rounded-lg"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#9A6F18]" />
                        {lang === 'en' ? 'Mark Resolved' : 'Marcar como Resolvida'}
                      </button>
                    )}
                    {selectedThread.status !== 'arquivada' && (
                      <button
                        type="button"
                        onClick={() => void handleStatusChange(selectedThread, 'arquivada')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E8E1D2] text-[#1F1B16] text-xs font-semibold rounded-lg hover:bg-[#FAF8F4]"
                      >
                        <Archive className="w-3.5 h-3.5" />
                        {lang === 'en' ? 'Archive' : 'Arquivar'}
                      </button>
                    )}

                    {confirmDeleteId === selectedThread.id ? (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleDelete(selectedThread.id)}
                          className="px-3 py-1.5 bg-red-700 text-white text-xs font-semibold rounded-lg"
                        >
                          {lang === 'en' ? 'Confirm Delete' : 'Confirmar Eliminação'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1.5 border border-[#E8E1D2] text-xs rounded-lg"
                        >
                          {lang === 'en' ? 'Cancel' : 'Cancelar'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(selectedThread.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 border border-red-200 text-red-700 text-xs font-semibold rounded-lg hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {lang === 'en' ? 'Delete' : 'Eliminar'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Linked Testimony Moderation Panel */}
                {selectedThread.category === 'Testemunhos' && linkedTestimonial && (
                  <div className="bg-[#FBF7EE] border border-[#E5D4AC] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-[#1F1B16]">
                        {lang === 'en'
                          ? 'Public Testimony Status:'
                          : 'Estado de Publicação do Testemunho:'}{' '}
                        <span className="text-[#9A6F18]">
                          {linkedTestimonial.status === 'pending'
                            ? lang === 'en'
                              ? 'Pending Approval'
                              : 'Pendente de Aprovação'
                            : linkedTestimonial.status === 'approved'
                            ? lang === 'en'
                              ? 'Approved (Public)'
                              : 'Aprovado (Público)'
                            : lang === 'en'
                            ? 'Rejected'
                            : 'Rejeitado'}
                        </span>
                      </p>
                      <p className="text-[11px] text-[#5E5649]">
                        {lang === 'en'
                          ? 'Approve to display on the public Testimonials page.'
                          : 'Aprove para publicar na página pública de Testemunhos.'}
                      </p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      {linkedTestimonial.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => void handleModerateTestimonial('approved')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#1F1B16] text-white text-xs font-semibold rounded-lg"
                        >
                          <Check className="w-3.5 h-3.5" />
                          {lang === 'en' ? 'Approve' : 'Aprovar'}
                        </button>
                      )}
                      {linkedTestimonial.status !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => void handleModerateTestimonial('rejected')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#E8E1D2] bg-white text-xs font-semibold rounded-lg"
                        >
                          <X className="w-3.5 h-3.5" />
                          {lang === 'en' ? 'Reject' : 'Rejeitar'}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Original Message */}
                <div className="bg-[#FAF8F4] border border-[#E8E1D2] rounded-xl p-4 space-y-2">
                  <p className="text-xs font-bold text-[#1F1B16]">
                    {lang === 'en' ? 'Original Message' : 'Mensagem Original'}
                  </p>
                  <p className="text-sm text-[#1F1B16] leading-relaxed whitespace-pre-line">
                    {selectedThread.message}
                  </p>
                </div>

                {/* Conversation Replies */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#5E5649]">
                    {lang === 'en'
                      ? `Conversation Thread (${replies.length})`
                      : `Histórico de Respostas (${replies.length})`}
                  </h4>

                  {loadingReplies ? (
                    <p className="text-xs text-[#5E5649]">
                      {lang === 'en' ? 'Loading replies...' : 'A carregar respostas...'}
                    </p>
                  ) : replies.length === 0 ? (
                    <p className="text-xs text-[#5E5649] italic">
                      {lang === 'en'
                        ? 'No replies recorded yet.'
                        : 'Nenhuma resposta enviada até ao momento.'}
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                      {replies.map((rep) => (
                        <div
                          key={rep.id}
                          className={`rounded-xl p-3.5 border ${
                            rep.senderRole === 'admin'
                              ? 'bg-white border-[#9A6F18]'
                              : 'bg-[#FAF8F4]/70 border-[#E8E1D2]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs mb-1">
                            <span className="font-bold text-[#1F1B16]">
                              {rep.senderName} ·{' '}
                              <span className="font-normal text-[#9A6F18]">
                                {rep.senderRole === 'admin'
                                  ? lang === 'en'
                                    ? 'Admin'
                                    : 'Administração'
                                  : lang === 'en'
                                  ? 'Member'
                                  : 'Membro'}
                              </span>
                            </span>
                            <span className="font-mono text-[#5E5649]">
                              {formatDisplayDate(rep.createdAt)}
                            </span>
                          </div>
                          <p className="text-sm text-[#1F1B16] whitespace-pre-line">
                            {rep.message}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Admin Reply Form */}
                <form
                  onSubmit={(e) => void handleSendReply(e)}
                  className="pt-3 border-t border-[#E8E1D2] space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <label className="text-xs font-semibold text-[#1F1B16]">
                      {lang === 'en' ? 'Send Reply' : 'Responder'}
                    </label>
                    {!selectedThread.memberUid && (
                      <span className="text-[11px] text-[#5E5649]">
                        {lang === 'en'
                          ? 'Submitted without a member account — also contact by phone/email above if needed.'
                          : 'Enviado sem conta de membro — utilize também o telefone/e-mail acima se necessário.'}
                      </span>
                    )}
                  </div>
                  <textarea
                    required
                    rows={3}
                    maxLength={VALIDATION_LIMITS.CONVERSATION.replyMax}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={
                      lang === 'en'
                        ? 'Write your pastoral or administrative response...'
                        : 'Escreva a sua resposta pastoral ou administrativa...'
                    }
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
                  />
                  <button
                    type="submit"
                    disabled={sendingReply || !replyText.trim()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#9A6F18] hover:bg-[#7F5A10] disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[42px]"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {sendingReply
                      ? lang === 'en'
                        ? 'Sending...'
                        : 'A enviar...'
                      : lang === 'en'
                      ? 'Send Reply'
                      : 'Enviar Resposta'}
                  </button>
                </form>
              </>
            ) : (
              <p className="text-sm text-[#5E5649]">
                {lang === 'en'
                  ? 'Select a conversation on the left to read and respond.'
                  : 'Seleccione uma mensagem à esquerda para ler e responder.'}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
