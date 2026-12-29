import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCircle2, Edit3, Megaphone, Pin, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Tx, useLanguage } from '../../context/LanguageContext';
import {
  deleteAnnouncement,
  listAllMembers,
  logActivity,
  saveAnnouncement,
  sendDirectMemberNotification,
  subscribeToAdminAnnouncements,
} from '../../services/firestoreService';
import type {
  Announcement,
  AnnouncementAudience,
  AnnouncementCategory,
  AnnouncementStatus,
} from '../../types/church';

export function AdminAnnouncementsTab() {
  const { user, adminRole, isGeneralAdmin } = useAuth();
  const { t, lang, formatDisplayDate } = useLanguage();
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<AnnouncementCategory>('geral');
  const [audience, setAudience] = useState<AnnouncementAudience>('all');
  const [status, setStatus] = useState<AnnouncementStatus>('published');
  const [publishAt, setPublishAt] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [notifyMembers, setNotifyMembers] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(null);
    const unsub = subscribeToAdminAnnouncements(
      (list) => {
        setItems(list);
        setLoading(false);
      },
      () => {
        setError(t('common.errorGeneric'));
        setLoading(false);
      }
    );
    return () => unsub();
  }, [t]);

  const load = useCallback(async () => {
    // Synchronized in real time via subscribeToAdminAnnouncements
  }, []);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setBody('');
    setCategory('geral');
    setAudience('all');
    setStatus('published');
    setPublishAt('');
    setIsPinned(false);
    setNotifyMembers(false);
    setModalOpen(true);
  };

  const openEdit = (item: Announcement) => {
    setEditing(item);
    setTitle(item.title);
    setBody(item.body);
    setCategory(item.category);
    setAudience(item.audience);
    setStatus(item.status);
    setPublishAt(item.publishAt || '');
    setIsPinned(item.isPinned);
    setNotifyMembers(false);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const id = await saveAnnouncement(
        {
          title,
          body,
          category,
          audience,
          status,
          publishAt,
          isPinned,
          createdBy: user?.email || 'admin',
        },
        editing?.id
      );

      // Optionally fan out direct notifications to active members (general admin only, since listing members is restricted)
      if (notifyMembers && status === 'published' && isGeneralAdmin) {
        const members = await listAllMembers(150);
        const active = members.filter((m) => (m.status || 'active') === 'active');
        await Promise.allSettled(
          active.map((m) =>
            sendDirectMemberNotification({
              targetUid: m.uid,
              category: t(`ann.cat.${category}`),
              title,
              preview: body.slice(0, 200),
              kind: 'announcement',
            })
          )
        );
      }

      await logActivity({
        action: editing ? 'announcement_updated' : 'announcement_created',
        targetType: 'announcement',
        targetId: id,
        actorRole: adminRole || 'admin',
        summary: `${editing ? 'Editou' : 'Publicou'} aviso: ${title}`,
      });

      setModalOpen(false);
      setNotice(t('common.savedSuccess'));
      await load();
    } catch {
      setError(t('common.errorGeneric'));
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (item: Announcement) => {
    const nextStatus: AnnouncementStatus = item.status === 'published' ? 'draft' : 'published';
    try {
      await saveAnnouncement({ ...item, status: nextStatus }, item.id);
      await load();
    } catch {
      setError(t('common.errorGeneric'));
    }
  };

  const handleDelete = async (item: Announcement) => {
    try {
      await deleteAnnouncement(item.id);
      await logActivity({
        action: 'announcement_deleted',
        targetType: 'announcement',
        targetId: item.id,
        actorRole: adminRole || 'admin',
        summary: `Eliminou aviso: ${item.title}`,
      });
      await load();
    } catch {
      setError(t('common.errorGeneric'));
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="font-serif text-lg sm:text-xl font-semibold text-church-brown leading-tight">
            {t('ann.title')}
          </h2>
          <p className="text-xs text-church-muted mt-0.5">
            {lang === 'en'
              ? 'Write once in Portuguese — published notices sync live to the website and Member Portal with automatic English translation.'
              : 'Escreva uma vez em português — os avisos publicados sincronizam automaticamente com o website e a Área dos Membros.'}
          </p>
        </div>
        <button
          onClick={openCreate}
          className="min-h-[34px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-church-gold text-white text-xs font-medium hover:bg-church-gold-dark transition shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          {t('ann.new')}
        </button>
      </div>

      {error && (
        <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          {notice}
        </div>
      )}

      {loading ? (
        <div className="p-6 bg-white border border-church-beige rounded-xl text-center text-xs text-church-muted">
          {t('common.loading')}
        </div>
      ) : items.length === 0 ? (
        <div className="p-8 bg-white border border-church-beige rounded-xl text-center space-y-1.5">
          <Megaphone className="w-6 h-6 text-church-muted mx-auto" />
          <p className="text-xs text-church-muted">{t('common.noResults')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5">
          {items.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-church-beige rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {item.isPinned && (
                    <span className="inline-flex items-center gap-1 font-semibold text-church-gold">
                      <Pin className="w-3.5 h-3.5" />
                      {t('home.pinned')}
                    </span>
                  )}
                  <span className="font-medium text-church-brown bg-church-beige-light px-2 py-0.5 rounded">
                    {t(`ann.cat.${item.category}`)}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded font-medium ${
                      item.status === 'published'
                        ? 'bg-emerald-50 text-emerald-800'
                        : item.status === 'scheduled'
                          ? 'bg-sky-50 text-sky-800'
                          : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {t(`common.${item.status}`)}
                  </span>
                  <span className="text-church-muted">
                    {item.audience === 'members' ? t('common.membersOnly') : t('common.public')}
                  </span>
                  {item.createdAt && (
                    <span className="text-church-muted">· {formatDisplayDate(item.createdAt)}</span>
                  )}
                </div>
                <h3 className="font-serif text-xl font-semibold text-church-ink">
                  <Tx text={item.title} />
                </h3>
                <p className="text-sm text-church-muted whitespace-pre-line line-clamp-3">
                  <Tx text={item.body} />
                </p>
              </div>
              <div className="flex flex-wrap sm:flex-col gap-2 shrink-0">
                <button
                  onClick={() => void togglePublish(item)}
                  className="min-h-[40px] px-3 rounded-lg border border-church-beige text-xs font-medium text-church-brown hover:bg-church-cream"
                >
                  {item.status === 'published' ? t('common.unpublish') : t('common.publish')}
                </button>
                <div className="flex gap-2">
                  <button
                    onClick={() => openEdit(item)}
                    className="min-h-[40px] flex-1 inline-flex items-center justify-center gap-1 px-3 rounded-lg border border-church-beige text-xs font-medium text-church-brown hover:bg-church-cream"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    {t('common.edit')}
                  </button>
                  <button
                    onClick={() => void handleDelete(item)}
                    className="min-h-[40px] px-3 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50"
                    title={t('common.delete')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3">
          <div className="bg-white rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto border border-church-beige shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3 border-b border-church-beige">
              <h3 className="font-serif text-lg font-semibold text-church-brown">
                {editing ? t('common.edit') : t('ann.new')}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-church-cream text-church-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-church-brown mb-1">
                  {t('common.title')}
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-church-beige text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-church-brown mb-1">
                  {t('common.description')}
                </label>
                <textarea
                  rows={5}
                  required
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="w-full p-3 rounded-lg border border-church-beige text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-church-brown mb-1">
                    {t('common.category')}
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as AnnouncementCategory)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-church-beige text-sm bg-white"
                  >
                    <option value="geral">{t('ann.cat.geral')}</option>
                    <option value="urgente">{t('ann.cat.urgente')}</option>
                    <option value="culto">{t('ann.cat.culto')}</option>
                    <option value="evento">{t('ann.cat.evento')}</option>
                    <option value="comunicado">{t('ann.cat.comunicado')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-church-brown mb-1">
                    {t('ann.audience')}
                  </label>
                  <select
                    value={audience}
                    onChange={(e) => setAudience(e.target.value as AnnouncementAudience)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-church-beige text-sm bg-white"
                  >
                    <option value="all">{t('common.public')}</option>
                    <option value="members">{t('common.membersOnly')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-church-brown mb-1">
                    {t('common.status')}
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as AnnouncementStatus)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-church-beige text-sm bg-white"
                  >
                    <option value="published">{t('common.published')}</option>
                    <option value="draft">{t('common.draft')}</option>
                    <option value="scheduled">{t('common.scheduled')}</option>
                  </select>
                </div>
              </div>

              {status === 'scheduled' && (
                <div>
                  <label className="block text-xs font-medium text-church-brown mb-1">
                    {t('ann.publishAt')}
                  </label>
                  <input
                    type="datetime-local"
                    value={publishAt}
                    onChange={(e) => setPublishAt(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-church-beige text-sm"
                  />
                </div>
              )}

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 text-sm text-church-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPinned}
                    onChange={(e) => setIsPinned(e.target.checked)}
                    className="w-4 h-4 accent-church-gold"
                  />
                  {t('ann.pin')}
                </label>
                {isGeneralAdmin && status === 'published' && (
                  <label className="flex items-center gap-2 text-sm text-church-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={notifyMembers}
                      onChange={(e) => setNotifyMembers(e.target.checked)}
                      className="w-4 h-4 accent-church-gold"
                    />
                    <Bell className="w-4 h-4 text-church-gold" />
                    {lang === 'en'
                      ? 'Send notification to all active members'
                      : 'Enviar notificação a todos os membros activos'}
                  </label>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-church-beige">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] px-4 rounded-lg border border-church-beige text-sm text-church-brown"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-5 rounded-lg bg-church-gold text-white text-sm font-medium hover:bg-church-gold-dark disabled:opacity-60"
                >
                  {saving ? t('common.saving') : t('common.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
