import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  HeartHandshake,
  Lock,
  Mail,
  Phone,
  Search,
  Trash2,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import {
  deletePrayerRequest,
  updatePrayerRequest,
} from '../../services/firestoreService';
import type { PrayerRequest } from '../../types/church';
import { useToast } from '../../components/Toast';
import {
  SaasButton,
  SaasCard,
  SaasConfirmDialog,
  SaasEmptyState,
  SaasSectionHeader,
  SaasSegmentedTabs,
  SaasStatCard,
} from '../../components/ui/SaasPrimitives';

type PrayerFilter = 'all' | 'new' | 'praying' | 'answered';

interface AdminPrayersTabProps {
  prayers: PrayerRequest[];
  canEdit: boolean;
  canDelete: boolean;
  onRefresh: () => Promise<void>;
}

const STATUS_LABEL: Record<PrayerRequest['status'], { pt: string; en: string; color: string }> = {
  new: { pt: 'Novo', en: 'New', color: 'text-[#1D4ED8]' },
  praying: { pt: 'Em oração', en: 'Praying', color: 'text-[#9A6F18]' },
  answered: { pt: 'Respondido', en: 'Answered', color: 'text-[#15803D]' },
};

export function AdminPrayersTab({
  prayers,
  canEdit,
  canDelete,
  onRefresh,
}: AdminPrayersTabProps) {
  const { lang, formatDisplayDate } = useLanguage();
  const { showToast } = useToast();

  const [filter, setFilter] = useState<PrayerFilter>('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState<PrayerRequest | null>(null);

  const counts = useMemo(
    () => ({
      all: prayers.length,
      new: prayers.filter((p) => p.status === 'new').length,
      praying: prayers.filter((p) => p.status === 'praying').length,
      answered: prayers.filter((p) => p.status === 'answered').length,
    }),
    [prayers]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return prayers.filter((p) => {
      if (filter !== 'all' && p.status !== filter) return false;
      if (!q) return true;
      return `${p.fullName || ''} ${p.phone || ''} ${p.email || ''} ${p.requestText}`
        .toLowerCase()
        .includes(q);
    });
  }, [prayers, filter, search]);

  const handleUpdate = async (
    item: PrayerRequest,
    nextStatus: PrayerRequest['status'],
    nextNotes?: string
  ) => {
    setBusyId(item.id);
    try {
      await updatePrayerRequest(item.id, {
        status: nextStatus,
        adminNotes: nextNotes !== undefined ? nextNotes : item.adminNotes || '',
      });
      showToast(
        lang === 'en'
          ? 'Prayer request updated.'
          : 'Pedido de oração actualizado.'
      );
      await onRefresh();
    } catch {
      showToast(
        lang === 'en'
          ? 'Could not update prayer request.'
          : 'Erro ao actualizar pedido de oração.',
        'error'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setBusyId(confirmDelete.id);
    try {
      await deletePrayerRequest(confirmDelete.id);
      showToast(
        lang === 'en'
          ? 'Prayer request deleted.'
          : 'Pedido de oração eliminado.'
      );
      setConfirmDelete(null);
      await onRefresh();
    } catch {
      showToast(
        lang === 'en'
          ? 'Could not delete prayer request.'
          : 'Erro ao eliminar pedido de oração.',
        'error'
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-3">
      <SaasSectionHeader
        title={lang === 'en' ? 'Prayer Requests' : 'Pedidos de Oração'}
        subtitle={
          lang === 'en'
            ? 'Follow up, pray, and track confidential requests in real time.'
            : 'Acompanhe pedidos de intercessão e confidencialidade em tempo real.'
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <SaasStatCard label={lang === 'en' ? 'Total' : 'Total'} value={counts.all} />
        <SaasStatCard label={lang === 'en' ? 'New' : 'Novos'} value={counts.new} tone="info" />
        <SaasStatCard label={lang === 'en' ? 'Praying' : 'Em oração'} value={counts.praying} tone="gold" />
        <SaasStatCard label={lang === 'en' ? 'Answered' : 'Respondidos'} value={counts.answered} tone="success" />
      </div>

      <SaasCard className="p-2.5 flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="w-3.5 h-3.5 text-[#7D7465] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              lang === 'en'
                ? 'Search name, contact, or prayer text...'
                : 'Pesquisar nome, contacto ou pedido...'
            }
            className="w-full pl-8 pr-3 py-1.5 min-h-[34px] text-xs bg-[#FAF8F4]/70 border border-[#E8E1D2] rounded-lg"
          />
        </div>
        <SaasSegmentedTabs<PrayerFilter>
          activeId={filter}
          onChange={setFilter}
          items={[
            { id: 'all', label: lang === 'en' ? 'All' : 'Todos', count: counts.all },
            { id: 'new', label: lang === 'en' ? 'New' : 'Novos', count: counts.new },
            { id: 'praying', label: lang === 'en' ? 'Praying' : 'Em oração', count: counts.praying },
            { id: 'answered', label: lang === 'en' ? 'Answered' : 'Respondidos', count: counts.answered },
          ]}
          className="!p-0.5 !border-0 !bg-transparent"
        />
      </SaasCard>

      {filtered.length === 0 ? (
        <SaasEmptyState
          icon={HeartHandshake}
          title={lang === 'en' ? 'No prayer requests found' : 'Nenhum pedido de oração encontrado'}
          description={
            lang === 'en'
              ? 'New requests submitted by members appear here automatically.'
              : 'Novos pedidos enviados pelos membros aparecem aqui automaticamente.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          {filtered.map((item) => {
            const meta = STATUS_LABEL[item.status] || STATUS_LABEL.new;
            const draftVal =
              notesDraft[item.id] !== undefined ? notesDraft[item.id] : item.adminNotes || '';
            const busy = busyId === item.id;
            return (
              <SaasCard key={item.id} className="p-3.5 space-y-2.5 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] text-[#5E5649] flex flex-wrap items-center gap-1.5">
                        <span className={`font-semibold ${meta.color}`}>
                          {meta[lang]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatDisplayDate(item.createdAt)}
                        </span>
                        {item.isConfidential && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-[#9A6F18] font-medium">
                              <Lock className="w-3 h-3" />
                              {lang === 'en' ? 'Confidential' : 'Confidencial'}
                            </span>
                          </>
                        )}
                      </p>
                      <h3 className="text-sm font-semibold text-[#1F1B16] truncate mt-0.5">
                        {item.fullName?.trim() || (lang === 'en' ? 'Anonymous' : 'Anónimo')}
                      </h3>
                    </div>
                  </div>

                  <p className="text-xs text-[#1F1B16] leading-relaxed whitespace-pre-line">
                    {item.requestText}
                  </p>

                  {(item.phone || item.email) && (
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#5E5649]">
                      {item.phone && (
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Phone className="w-3 h-3 text-[#9A6F18]" />
                          {item.phone}
                        </span>
                      )}
                      {item.email && (
                        <span className="inline-flex items-center gap-1 truncate">
                          <Mail className="w-3 h-3 text-[#9A6F18]" />
                          {item.email}
                        </span>
                      )}
                    </div>
                  )}

                  {canEdit && (
                    <div className="pt-1 flex items-center gap-1.5">
                      <input
                        type="text"
                        value={draftVal}
                        onChange={(e) =>
                          setNotesDraft((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        placeholder={
                          lang === 'en' ? 'Pastoral note (optional)...' : 'Nota pastoral (opcional)...'
                        }
                        className="flex-1 min-w-0 px-2.5 py-1.5 text-[11.5px] bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg"
                      />
                      <SaasButton
                        size="sm"
                        variant="secondary"
                        disabled={busy || draftVal === (item.adminNotes || '')}
                        onClick={() => void handleUpdate(item, item.status, draftVal)}
                      >
                        {lang === 'en' ? 'Save' : 'Guardar'}
                      </SaasButton>
                    </div>
                  )}
                </div>

                {(canEdit || canDelete) && (
                  <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-[#E8E1D2]/70">
                    <div className="flex flex-wrap gap-1.5">
                      {canEdit && item.status !== 'praying' && (
                        <SaasButton
                          size="sm"
                          variant="secondary"
                          disabled={busy}
                          onClick={() => void handleUpdate(item, 'praying')}
                        >
                          {lang === 'en' ? 'Praying' : 'Em oração'}
                        </SaasButton>
                      )}
                      {canEdit && item.status !== 'answered' && (
                        <SaasButton
                          size="sm"
                          variant="primary"
                          icon={CheckCircle2}
                          disabled={busy}
                          onClick={() => void handleUpdate(item, 'answered')}
                        >
                          {lang === 'en' ? 'Mark answered' : 'Marcar respondido'}
                        </SaasButton>
                      )}
                    </div>
                    {canDelete && (
                      <SaasButton
                        size="sm"
                        variant="danger"
                        icon={Trash2}
                        disabled={busy}
                        onClick={() => setConfirmDelete(item)}
                      >
                        {lang === 'en' ? 'Delete' : 'Eliminar'}
                      </SaasButton>
                    )}
                  </div>
                )}
              </SaasCard>
            );
          })}
        </div>
      )}

      <SaasConfirmDialog
        open={Boolean(confirmDelete)}
        title={lang === 'en' ? 'Delete prayer request?' : 'Eliminar pedido de oração?'}
        description={
          lang === 'en'
            ? 'This action permanently removes the prayer request.'
            : 'Esta acção remove permanentemente este pedido de oração.'
        }
        confirmLabel={lang === 'en' ? 'Delete' : 'Eliminar'}
        cancelLabel={lang === 'en' ? 'Cancel' : 'Cancelar'}
        loading={Boolean(confirmDelete && busyId === confirmDelete.id)}
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
