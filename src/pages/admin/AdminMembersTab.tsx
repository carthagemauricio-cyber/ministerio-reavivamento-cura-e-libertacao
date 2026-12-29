import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  UserCheck,
  UserMinus,
  UserX,
  X,
} from 'lucide-react';
import { MemberAvatar } from '../../components/MemberAvatar';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  addAdminUser,
  deleteMemberByAdmin,
  listAdminUsers,
  listAllMembers,
  logActivity,
  removeAdminUser,
  subscribeToAllMembers,
  syncBackendAdminAllowlist,
  updateMemberByAdmin,
} from '../../services/firestoreService';
import type { AdminUserRecord, MemberProfile, MemberStatus, StaffRole } from '../../types/church';

const PAGE_SIZE = 12;

export function AdminMembersTab() {
  const { isSuperAdmin, adminRole } = useAuth();
  const { t, lang, translateMemberStatus, translateRole, formatDisplayDate } = useLanguage();
  const [members, setMembers] = useState<MemberProfile[]>([]);
  const [admins, setAdmins] = useState<AdminUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | MemberStatus>('all');
  const [page, setPage] = useState(1);

  const [selected, setSelected] = useState<MemberProfile | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editStatus, setEditStatus] = useState<MemberStatus>('active');
  const [editNotes, setEditNotes] = useState('');
  const [selectedRole, setSelectedRole] = useState<'member' | StaffRole>('member');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [mList, aList] = await Promise.all([listAllMembers(400), listAdminUsers()]);
      setMembers(mList);
      setAdmins(aList);
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
      const unavailable =
        msg.includes('does not exist') ||
        msg.includes('not-found') ||
        msg.includes('client is offline') ||
        msg.includes('permission denied on the service');
      setError(
        unavailable
          ? lang === 'en'
            ? 'Cloud Firestore is not yet active for project "reavivamento-cura-e-libertacao". Create the (default) database and publish firestore.rules in the Firebase Console.'
            : 'A base de dados Cloud Firestore ainda não está activa no projecto "reavivamento-cura-e-libertacao". Crie a base de dados (default) e publique as regras na Consola Firebase.'
          : lang === 'en'
            ? 'Could not load member records. Check your administrator permissions.'
            : 'Não foi possível carregar os registos de membros. Verifique as suas permissões.'
      );
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    void loadData();
    const unsubscribe = subscribeToAllMembers(
      (liveMembers) => {
        setMembers(liveMembers);
        setLoading(false);
        setSelected((prev) => {
          if (!prev) return prev;
          const updated = liveMembers.find((m) => m.uid === prev.uid);
          if (!updated) return prev;
          if (
            updated.photoURL !== prev.photoURL ||
            updated.photoUpdatedAt !== prev.photoUpdatedAt
          ) {
            return {
              ...prev,
              photoURL: updated.photoURL,
              photoPath: updated.photoPath,
              photoUpdatedAt: updated.photoUpdatedAt,
            };
          }
          return prev;
        });
      },
      () => {
        // Initial loadData fallback already handles errors cleanly
      },
      400
    );
    return () => unsubscribe();
  }, [loadData]);

  const adminRoleMap = useMemo(() => {
    const map = new Map<string, AdminUserRecord>();
    admins.forEach((a) => map.set(a.uid, a));
    return map;
  }, [admins]);

  const counts = useMemo(() => {
    const total = members.length;
    const active = members.filter((m) => (m.status || 'active') === 'active').length;
    const inactive = members.filter((m) => m.status === 'inactive').length;
    const pending = members.filter((m) => m.status === 'pending').length;
    const suspended = members.filter((m) => m.status === 'suspended').length;
    return { total, active, inactive, pending, suspended };
  }, [members]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      const st = (m.status || 'active') as MemberStatus;
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      return (
        m.displayName.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (m.phone || '').toLowerCase().includes(q)
      );
    });
  }, [members, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openMember = (m: MemberProfile) => {
    setSelected(m);
    setEditName(m.displayName);
    setEditPhone(m.phone || '');
    setEditStatus((m.status || 'active') as MemberStatus);
    setEditNotes(m.membershipNotes || '');
    const adm = adminRoleMap.get(m.uid);
    setSelectedRole(adm ? adm.role : 'member');
    setNotice(null);
  };

  const quickStatus = async (m: MemberProfile, nextStatus: MemberStatus) => {
    setError(null);
    setNotice(null);
    try {
      await updateMemberByAdmin(m.uid, {
        displayName: m.displayName,
        phone: m.phone,
        status: nextStatus,
        membershipNotes: m.membershipNotes,
        preferredLanguage: m.preferredLanguage,
      });
      await logActivity({
        action: `member_${nextStatus}`,
        targetType: 'member',
        targetId: m.uid,
        actorRole: adminRole || 'admin',
        summary: `${m.displayName} → ${nextStatus}`,
      });
      setNotice(
        lang === 'en'
          ? `Member status updated to ${translateMemberStatus(nextStatus)}.`
          : `Estado do membro actualizado para ${translateMemberStatus(nextStatus)}.`
      );
      await loadData();
    } catch {
      setError(t('common.errorGeneric'));
    }
  };

  const handleSaveSelected = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await updateMemberByAdmin(selected.uid, {
        displayName: editName,
        phone: editPhone,
        status: editStatus,
        membershipNotes: editNotes,
        preferredLanguage: selected.preferredLanguage,
      });

      if (isSuperAdmin) {
        const currentAdmin = adminRoleMap.get(selected.uid);
        if (selectedRole === 'member' && currentAdmin) {
          await removeAdminUser(selected.uid);
          const remainingEmails = admins
            .filter((a) => a.uid !== selected.uid)
            .map((a) => a.email);
          await syncBackendAdminAllowlist(remainingEmails).catch(() => {});
        } else if (selectedRole !== 'member') {
          await addAdminUser({
            uid: selected.uid,
            email: selected.email,
            name: editName || selected.displayName,
            role: selectedRole,
          });
          const nextEmails = Array.from(new Set([...admins.map((a) => a.email), selected.email]));
          await syncBackendAdminAllowlist(nextEmails).catch(() => {});
        }
      }

      await logActivity({
        action: 'member_updated',
        targetType: 'member',
        targetId: selected.uid,
        actorRole: adminRole || 'admin',
        summary: `Actualizou perfil de ${editName || selected.email} (${editStatus})`,
      });

      setNotice(t('common.savedSuccess'));
      setSelected(null);
      await loadData();
    } catch {
      setError(t('common.errorGeneric'));
    } finally {
      setSaving(false);
    }
  };

  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);

  const handleDelete = async (m: MemberProfile) => {
    try {
      await deleteMemberByAdmin(m.uid);
      await logActivity({
        action: 'member_deleted',
        targetType: 'member',
        targetId: m.uid,
        actorRole: adminRole || 'admin',
        summary: `Eliminou registo de membro ${m.email}`,
      });
      setConfirmDeleteUid(null);
      setSelected(null);
      await loadData();
    } catch {
      setError(t('common.errorGeneric'));
    }
  };

  const statusBadgeClass = (st: MemberStatus) => {
    if (st === 'active') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    if (st === 'pending') return 'bg-sky-50 text-sky-800 border-sky-200';
    if (st === 'suspended') return 'bg-rose-50 text-rose-800 border-rose-200';
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="font-serif text-lg sm:text-xl font-semibold text-church-brown leading-tight">
            {t('members.title')}
          </h2>
          <p className="text-xs text-church-muted mt-0.5">
            {lang === 'en'
              ? 'View, approve, update, activate, deactivate, suspend, and manage permissions for church members.'
              : 'Consulte, aprove, edite, active, desactive, suspenda e gira permissões dos membros da igreja.'}
          </p>
        </div>
        <button
          onClick={() => void loadData()}
          className="min-h-[34px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-church-beige bg-white text-church-brown text-xs font-medium hover:bg-church-cream transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          {t('common.refresh')}
        </button>
      </div>

      {/* Summary counters */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
        {[
          { label: t('admin.kpi.totalMembers'), value: counts.total, tone: 'text-church-brown' },
          { label: translateMemberStatus('active'), value: counts.active, tone: 'text-emerald-700' },
          { label: translateMemberStatus('pending'), value: counts.pending, tone: 'text-sky-700' },
          { label: translateMemberStatus('inactive'), value: counts.inactive, tone: 'text-slate-600' },
          { label: translateMemberStatus('suspended'), value: counts.suspended, tone: 'text-rose-700' },
        ].map((item) => (
          <div key={item.label} className="bg-white border border-church-beige rounded-xl p-2.5 sm:p-3">
            <p className="text-[10.5px] font-medium uppercase tracking-wider text-church-muted truncate">
              {item.label}
            </p>
            <p className={`text-lg sm:text-xl font-semibold mt-0.5 font-mono tabular-nums ${item.tone}`}>{item.value}</p>
          </div>
        ))}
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

      {/* Filters */}
      <div className="bg-white border border-church-beige rounded-xl p-2.5 flex flex-col md:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-church-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={t('members.searchPlaceholder')}
            className="w-full min-h-[36px] pl-9 pr-3 rounded-lg border border-church-beige text-xs focus:outline-none focus:ring-2 focus:ring-church-gold/30 focus:border-church-gold"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'all' | MemberStatus);
            setPage(1);
          }}
          className="min-h-[36px] px-2.5 rounded-lg border border-church-beige text-xs bg-white focus:outline-none focus:ring-2 focus:ring-church-gold/30"
        >
          <option value="all">{t('common.all')}</option>
          <option value="active">{translateMemberStatus('active')}</option>
          <option value="pending">{translateMemberStatus('pending')}</option>
          <option value="inactive">{translateMemberStatus('inactive')}</option>
          <option value="suspended">{translateMemberStatus('suspended')}</option>
        </select>
      </div>

      {/* Table (Desktop) & Cards (Mobile) */}
      <div className="bg-white border border-church-beige rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-church-muted">{t('common.loading')}</div>
        ) : paged.length === 0 ? (
          <div className="p-8 text-center text-sm text-church-muted">{t('common.noResults')}</div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-church-cream/80 text-church-brown text-[10.5px] uppercase tracking-wider border-b border-church-beige">
                  <tr>
                    <th className="px-3 py-2">{t('common.name')}</th>
                    <th className="px-3 py-2">{t('common.email')}</th>
                    <th className="px-3 py-2">{t('common.phone')}</th>
                    <th className="px-3 py-2">{lang === 'en' ? 'Role' : 'Função'}</th>
                    <th className="px-3 py-2">{t('common.status')}</th>
                    <th className="px-3 py-2 text-right">{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-church-beige/60">
                  {paged.map((m) => {
                    const st = (m.status || 'active') as MemberStatus;
                    const adm = adminRoleMap.get(m.uid);
                    return (
                      <tr key={m.uid} className="hover:bg-church-cream/40">
                        <td className="px-3 py-2 font-medium text-church-ink">
                          <div className="flex items-center gap-2 min-w-0">
                            <MemberAvatar
                              src={m.photoURL}
                              updatedAt={m.photoUpdatedAt}
                              name={m.displayName}
                              email={m.email}
                              size="sm"
                            />
                            <span className="truncate">{m.displayName}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2 text-church-muted">{m.email}</td>
                        <td className="px-3 py-2 text-church-muted">{m.phone || '—'}</td>
                        <td className="px-3 py-2">
                          {adm ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-church-brown">
                              <Shield className="w-3 h-3 text-church-gold" />
                              {translateRole(adm.role)}
                            </span>
                          ) : (
                            <span className="text-[11px] text-church-muted">{translateRole('member')}</span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`inline-block text-[11px] font-medium px-2 py-0.5 rounded border ${statusBadgeClass(st)}`}
                          >
                            {translateMemberStatus(st)}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex items-center justify-end gap-1">
                            {st === 'pending' && (
                              <button
                                onClick={() => void quickStatus(m, 'active')}
                                title={t('members.approve')}
                                className="p-2 rounded-lg text-emerald-700 hover:bg-emerald-50"
                              >
                                <UserCheck className="w-4 h-4" />
                              </button>
                            )}
                            {st === 'active' && (
                              <button
                                onClick={() => void quickStatus(m, 'suspended')}
                                title={t('members.suspend')}
                                className="p-2 rounded-lg text-rose-700 hover:bg-rose-50"
                              >
                                <UserX className="w-4 h-4" />
                              </button>
                            )}
                            {(st === 'inactive' || st === 'suspended') && (
                              <button
                                onClick={() => void quickStatus(m, 'active')}
                                title={t('members.activate')}
                                className="p-2 rounded-lg text-emerald-700 hover:bg-emerald-50"
                              >
                                <UserCheck className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              onClick={() => openMember(m)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-church-beige text-xs font-medium text-church-brown hover:bg-church-cream"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              {t('common.edit')}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile card layout */}
            <div className="md:hidden divide-y divide-church-beige">
              {paged.map((m) => {
                const st = (m.status || 'active') as MemberStatus;
                const adm = adminRoleMap.get(m.uid);
                return (
                  <div key={m.uid} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <MemberAvatar
                          src={m.photoURL}
                          updatedAt={m.photoUpdatedAt}
                          name={m.displayName}
                          email={m.email}
                          size="md"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-church-ink truncate">{m.displayName}</p>
                          <p className="text-xs text-church-muted truncate">{m.email}</p>
                          {m.phone && <p className="text-xs text-church-muted mt-0.5">{m.phone}</p>}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 text-[11px] font-medium px-2 py-0.5 rounded border ${statusBadgeClass(st)}`}
                      >
                        {translateMemberStatus(st)}
                      </span>
                    </div>
                    {adm && (
                      <p className="text-xs font-medium text-church-brown inline-flex items-center gap-1">
                        <Shield className="w-3.5 h-3.5 text-church-gold" />
                        {translateRole(adm.role)}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        onClick={() => openMember(m)}
                        className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 rounded-lg border border-church-beige text-xs font-medium text-church-brown bg-white"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {t('common.edit')}
                      </button>
                      {st !== 'active' ? (
                        <button
                          onClick={() => void quickStatus(m, 'active')}
                          className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 rounded-lg bg-emerald-700 text-white text-xs font-medium"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          {t('members.activate')}
                        </button>
                      ) : (
                        <button
                          onClick={() => void quickStatus(m, 'inactive')}
                          className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 rounded-lg border border-rose-200 text-rose-700 text-xs font-medium bg-rose-50"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                          {t('members.deactivate')}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-church-muted">
          <span>
            {t('common.page')} {page} {t('common.of')} {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="min-h-[44px] px-4 rounded-lg border border-church-beige bg-white disabled:opacity-40"
            >
              {t('common.prev')}
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="min-h-[44px] px-4 rounded-lg border border-church-beige bg-white disabled:opacity-40"
            >
              {t('common.next')}
            </button>
          </div>
        </div>
      )}

      {/* Member Edit Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl border border-church-beige">
            <div className="flex items-center justify-between gap-3 p-5 border-b border-church-beige">
              <div className="flex items-center gap-3.5 min-w-0">
                <MemberAvatar
                  src={selected.photoURL}
                  updatedAt={selected.photoUpdatedAt}
                  name={selected.displayName}
                  email={selected.email}
                  size="xl"
                />
                <div className="min-w-0">
                  <h3 className="font-serif text-xl font-semibold text-church-brown truncate">
                    {t('members.profile')}
                  </h3>
                  <p className="text-sm font-medium text-church-ink truncate">{selected.displayName}</p>
                  <p className="text-xs text-church-muted truncate mt-0.5">{selected.email}</p>
                </div>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="p-2 rounded-lg hover:bg-church-cream text-church-muted shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveSelected} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-church-brown mb-1">
                  {t('common.name')}
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-church-beige text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-church-brown mb-1">
                    {t('common.phone')}
                  </label>
                  <input
                    type="text"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-church-beige text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-church-brown mb-1">
                    {t('common.status')}
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as MemberStatus)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-church-beige text-sm bg-white"
                  >
                    <option value="active">{translateMemberStatus('active')}</option>
                    <option value="pending">{translateMemberStatus('pending')}</option>
                    <option value="inactive">{translateMemberStatus('inactive')}</option>
                    <option value="suspended">{translateMemberStatus('suspended')}</option>
                  </select>
                </div>
              </div>

              {isSuperAdmin && (
                <div>
                  <label className="block text-xs font-medium text-church-brown mb-1">
                    {t('members.promote')}
                  </label>
                  <select
                    value={selectedRole}
                    onChange={(e) => setSelectedRole(e.target.value as 'member' | StaffRole)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-church-beige text-sm bg-white"
                  >
                    <option value="member">{translateRole('member')}</option>
                    <option value="content_manager">{translateRole('content_manager')}</option>
                    <option value="financial_admin">{translateRole('financial_admin')}</option>
                    <option value="admin">{translateRole('admin')}</option>
                    <option value="super_admin">{translateRole('super_admin')}</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-church-brown mb-1">
                  {t('members.internalNotes')}
                </label>
                <textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full p-3 rounded-lg border border-church-beige text-sm"
                />
              </div>

              {selected.createdAt && (
                <p className="text-xs text-church-muted">
                  {lang === 'en' ? 'Registered on:' : 'Registado em:'}{' '}
                  {formatDisplayDate(selected.createdAt)}
                </p>
              )}

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-2 border-t border-church-beige">
                {confirmDeleteUid === selected.uid ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleDelete(selected)}
                      className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 rounded-lg bg-rose-700 text-white text-sm font-medium hover:bg-rose-800"
                    >
                      {lang === 'en' ? 'Confirm Delete' : 'Confirmar Eliminação'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteUid(null)}
                      className="min-h-[44px] px-3 rounded-lg border border-church-beige text-sm text-church-brown"
                    >
                      {t('common.cancel')}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteUid(selected.uid)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 rounded-lg border border-rose-200 text-rose-700 text-sm hover:bg-rose-50"
                  >
                    <Trash2 className="w-4 h-4" />
                    {t('common.delete')}
                  </button>
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeleteUid(null);
                      setSelected(null);
                    }}
                    className="min-h-[44px] flex-1 sm:flex-none px-4 rounded-lg border border-church-beige text-sm text-church-brown"
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[44px] flex-1 sm:flex-none px-5 rounded-lg bg-church-gold text-white text-sm font-medium hover:bg-church-gold-dark disabled:opacity-60"
                  >
                    {saving ? t('common.saving') : t('common.save')}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
