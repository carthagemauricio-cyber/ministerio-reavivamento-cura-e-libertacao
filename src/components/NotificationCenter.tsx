import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Check, CheckCheck, X } from 'lucide-react';
import { useLanguage, Tx } from '../context/LanguageContext';
import type { PortalNotification } from '../types/church';

interface NotificationCenterProps {
  notifications: PortalNotification[];
  onMarkRead: (id: string) => Promise<void>;
  onMarkAllRead?: (unreadIds: string[]) => Promise<void>;
  onSelectNotification?: (notification: PortalNotification) => void;
  buttonLabel?: string;
  compactMobile?: boolean;
}

export function NotificationCenter({
  notifications,
  onMarkRead,
  onMarkAllRead,
  onSelectNotification,
  buttonLabel,
  compactMobile = false,
}: NotificationCenterProps) {
  const { lang, formatDisplayDate } = useLanguage();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<'unread' | 'all'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyAll, setBusyAll] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const unreadItems = useMemo(
    () => notifications.filter((n) => !n.isRead),
    [notifications]
  );

  const visibleItems = useMemo(() => {
    const base = filter === 'unread' ? unreadItems : notifications;
    return base.slice(0, 25);
  }, [filter, unreadItems, notifications]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [open]);

  const handleMarkSingle = async (n: PortalNotification) => {
    if (n.isRead) return;
    setBusyId(n.id);
    try {
      await onMarkRead(n.id);
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkAll = async () => {
    if (unreadItems.length === 0) return;
    setBusyAll(true);
    try {
      if (onMarkAllRead) {
        await onMarkAllRead(unreadItems.map((n) => n.id));
      } else {
        await Promise.all(unreadItems.slice(0, 20).map((n) => onMarkRead(n.id)));
      }
    } finally {
      setBusyAll(false);
    }
  };

  const formatTypeLabel = (type: string) => {
    const map: Record<string, { pt: string; en: string }> = {
      new_message: { pt: 'Mensagem', en: 'Message' },
      new_prayer: { pt: 'Oração', en: 'Prayer' },
      admin_reply: { pt: 'Resposta', en: 'Reply' },
      announcement: { pt: 'Aviso', en: 'Notice' },
      testimonial: { pt: 'Testemunho', en: 'Testimony' },
      finance: { pt: 'Finanças', en: 'Finance' },
      member: { pt: 'Membro', en: 'Member' },
      activity: { pt: 'Actividade', en: 'Activity' },
    };
    return map[type]?.[lang] || (lang === 'en' ? 'Alert' : 'Alerta');
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={buttonLabel || (lang === 'en' ? 'Notifications' : 'Notificações')}
        className={`relative inline-flex items-center justify-center gap-1.5 bg-white border border-[#E8E1D2] hover:border-[#C69736] rounded-lg text-xs font-semibold text-[#1F1B16] transition-colors ${
          compactMobile ? 'w-10 h-10 p-0' : 'px-2.5 py-1.5 min-h-[34px]'
        }`}
      >
        <Bell className="w-3.5 h-3.5 text-[#9A6F18]" />
        {!compactMobile && (
          <span className="font-mono tabular-nums text-[11.5px]">{unreadItems.length}</span>
        )}
        {compactMobile && unreadItems.length > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#9A6F18] text-white font-mono text-[9.5px] font-bold flex items-center justify-center tabular-nums">
            {unreadItems.length > 9 ? '9+' : unreadItems.length}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={lang === 'en' ? 'Notification Center' : 'Central de Notificações'}
          className="fixed inset-x-3 top-14 sm:inset-x-auto sm:absolute sm:right-0 sm:top-full sm:mt-1.5 sm:w-[360px] max-w-[calc(100vw-24px)] bg-white border border-[#E8E1D2] rounded-xl shadow-[0_12px_36px_rgba(31,27,22,0.14)] z-50 flex flex-col overflow-hidden"
        >
          <div className="px-3.5 py-2.5 border-b border-[#E8E1D2] flex items-center justify-between gap-2 bg-[#FAF8F4]/70">
            <div className="min-w-0">
              <h3 className="text-xs font-semibold text-[#1F1B16]">
                {lang === 'en' ? 'Notifications' : 'Notificações'}
              </h3>
              <p className="text-[11px] text-[#5E5649] tabular-nums">
                {unreadItems.length === 0
                  ? lang === 'en'
                    ? 'All caught up'
                    : 'Tudo lido'
                  : lang === 'en'
                  ? `${unreadItems.length} unread`
                  : `${unreadItems.length} por ler`}
              </p>
            </div>
            <div className="flex items-center gap-1">
              {unreadItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleMarkAll()}
                  disabled={busyAll}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#9A6F18] hover:bg-[#FBF7EE] rounded-md transition-colors disabled:opacity-50"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>{lang === 'en' ? 'Mark all' : 'Ler todas'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={lang === 'en' ? 'Close' : 'Fechar'}
                className="p-1 rounded-md text-[#5E5649] hover:bg-[#F3EFE6]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="px-3 py-1.5 border-b border-[#E8E1D2] flex items-center gap-1 bg-white">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                filter === 'all'
                  ? 'bg-[#FBF7EE] text-[#9A6F18] font-semibold'
                  : 'text-[#5E5649] hover:text-[#1F1B16]'
              }`}
            >
              {lang === 'en' ? 'All' : 'Todas'} ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                filter === 'unread'
                  ? 'bg-[#FBF7EE] text-[#9A6F18] font-semibold'
                  : 'text-[#5E5649] hover:text-[#1F1B16]'
              }`}
            >
              {lang === 'en' ? 'Unread' : 'Por ler'} ({unreadItems.length})
            </button>
          </div>

          <div className="max-h-[340px] overflow-y-auto divide-y divide-[#E8E1D2]/70">
            {visibleItems.length === 0 ? (
              <div className="px-4 py-8 text-center space-y-1">
                <Bell className="w-5 h-5 text-[#C69736] mx-auto" />
                <p className="text-xs font-medium text-[#1F1B16]">
                  {lang === 'en' ? 'No notifications here' : 'Sem notificações'}
                </p>
                <p className="text-[11px] text-[#5E5649]">
                  {lang === 'en'
                    ? 'New updates appear here in real time.'
                    : 'Novas actualizações aparecem aqui em tempo real.'}
                </p>
              </div>
            ) : (
              visibleItems.map((n) => (
                <div
                  key={n.id}
                  className={`px-3.5 py-2.5 flex items-start gap-2 transition-colors ${
                    n.isRead ? 'bg-white hover:bg-[#FAF8F4]' : 'bg-[#FBF7EE]/65 hover:bg-[#FBF7EE]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (!n.isRead) void handleMarkSingle(n);
                      if (onSelectNotification) {
                        onSelectNotification(n);
                        setOpen(false);
                      }
                    }}
                    className="flex-1 min-w-0 text-left space-y-0.5"
                  >
                    <p className="text-[10.5px] text-[#7D7465] flex items-center gap-1.5">
                      <span className={n.isRead ? 'font-medium' : 'font-semibold text-[#9A6F18]'}>
                        {n.category || formatTypeLabel(n.kind || 'alert')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatDisplayDate(n.createdAt)}
                      </span>
                    </p>
                    <p className={`text-xs truncate ${n.isRead ? 'text-[#1F1B16]' : 'font-semibold text-[#1F1B16]'}`}>
                      <Tx text={n.title} />
                    </p>
                    {n.preview && (
                      <p className="text-[11px] text-[#5E5649] line-clamp-2 leading-snug">
                        <Tx text={n.preview} />
                      </p>
                    )}
                  </button>

                  {!n.isRead && (
                    <button
                      type="button"
                      disabled={busyId === n.id}
                      onClick={() => void handleMarkSingle(n)}
                      title={lang === 'en' ? 'Mark as read' : 'Marcar como lida'}
                      aria-label={lang === 'en' ? 'Mark as read' : 'Marcar como lida'}
                      className="p-1.5 rounded-md text-[#9A6F18] hover:bg-white border border-transparent hover:border-[#E8E1D2] shrink-0 disabled:opacity-40"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
