import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Crown,
  Eye,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../components/Toast';
import {
  addAdminUser,
  deleteFinanceVisibilityOverride,
  deletePermissionGroup,
  logActivity,
  removeAdminUser,
  saveFinanceVisibility,
  savePermissionGroup,
  subscribeToActivityLogs,
  subscribeToAllFinanceVisibilityOverrides,
  subscribeToPermissionGroups,
  updateAdminUserAccess,
} from '../../services/firestoreService';
import type {
  ActivityLog,
  AdminPermissionMatrix,
  AdminUserRecord,
  FinanceVisibilitySettings,
  MemberProfile,
  PermissionAction,
  PermissionGroup,
  PermissionModule,
  StaffRole,
} from '../../types/church';
import {
  DEFAULT_FINANCE_VISIBILITY,
  DEFAULT_ROLE_PERMISSIONS,
  FINANCE_VISIBILITY_FIELDS,
  getStaffRoleLabel,
  mergeFinanceVisibility,
  PERMISSION_ACTIONS,
  PERMISSION_MODULES,
  resolveEffectivePermissions,
  ROOT_ADMIN_EMAIL,
} from '../../utils/permissions';

interface AdminOwnerControlTabProps {
  admins: AdminUserRecord[];
  members: MemberProfile[];
}

type OwnerSubTab = 'admins' | 'groups' | 'visibility' | 'audit';

export function AdminOwnerControlTab({ admins, members }: AdminOwnerControlTabProps) {
  const { user, isSuperAdmin, isRootAdmin, adminRole } = useAuth();
  const { lang, formatDisplayDate } = useLanguage();
  const { showToast } = useToast();

  const [subTab, setSubTab] = useState<OwnerSubTab>('admins');
  const [saving, setSaving] = useState(false);

  // Admins state
  const [selectedAdminUid, setSelectedAdminUid] = useState<string>('');
  const [matrixDraft, setMatrixDraft] = useState<AdminPermissionMatrix>({});
  const [showAddModal, setShowAddModal] = useState(false);
  const [newAdminForm, setNewAdminForm] = useState({
    uid: '',
    email: '',
    name: '',
    role: 'financial_admin' as StaffRole,
    permissionGroupId: '',
  });
  const [confirmRemove, setConfirmRemove] = useState<AdminUserRecord | null>(null);

  // Permission Groups state
  const [groups, setGroups] = useState<PermissionGroup[]>([]);
  const [groupDraft, setGroupDraft] = useState<{
    id?: string;
    name: string;
    description: string;
    baseRole: StaffRole;
    permissions: AdminPermissionMatrix;
  }>({
    name: '',
    description: '',
    baseRole: 'admin',
    permissions: structuredClone(DEFAULT_ROLE_PERMISSIONS.admin),
  });

  // Member Financial Visibility state
  const [visibilityMap, setVisibilityMap] = useState<
    Record<string, Partial<FinanceVisibilitySettings>>
  >({});
  const [visibilityTargetId, setVisibilityTargetId] = useState<string>('default');
  const [memberSearch, setMemberSearch] = useState('');

  // Audit Log state
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [logSearch, setLogSearch] = useState('');
  const [logModuleFilter, setLogModuleFilter] = useState('all');

  useEffect(() => {
    if (!isSuperAdmin) return;
    const unsubGroups = subscribeToPermissionGroups(setGroups);
    const unsubVis = subscribeToAllFinanceVisibilityOverrides(setVisibilityMap);
    const unsubLogs = subscribeToActivityLogs(setLogs, undefined, 150);
    return () => {
      unsubGroups();
      unsubVis();
      unsubLogs();
    };
  }, [isSuperAdmin]);

  const selectedAdmin = useMemo(
    () => admins.find((a) => a.uid === selectedAdminUid) || null,
    [admins, selectedAdminUid]
  );

  useEffect(() => {
    if (!selectedAdmin) return;
    const isProtected = selectedAdmin.email.toLowerCase() === ROOT_ADMIN_EMAIL.toLowerCase();
    setMatrixDraft(
      structuredClone(
        resolveEffectivePermissions(selectedAdmin.role, selectedAdmin.permissions, isProtected)
      )
    );
  }, [selectedAdmin]);

  const globalVisibility = useMemo(
    () => mergeFinanceVisibility(visibilityMap['default'], null),
    [visibilityMap]
  );

  const activeVisibilityDraft = useMemo(() => {
    if (visibilityTargetId === 'default') return globalVisibility;
    return mergeFinanceVisibility(visibilityMap['default'], visibilityMap[visibilityTargetId]);
  }, [visibilityTargetId, globalVisibility, visibilityMap]);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return members.slice(0, 60);
    return members
      .filter(
        (m) =>
          m.displayName.toLowerCase().includes(q) || m.email.toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [members, memberSearch]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return logs.filter((l) => {
      if (logModuleFilter !== 'all' && (l.module || l.targetType) !== logModuleFilter) {
        return false;
      }
      if (!q) return true;
      return (
        l.summary.toLowerCase().includes(q) ||
        l.actorEmail.toLowerCase().includes(q) ||
        (l.actorName || '').toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q)
      );
    });
  }, [logs, logSearch, logModuleFilter]);

  if (!isSuperAdmin) {
    return (
      <div className="bg-white border border-rose-200 rounded-2xl p-8 text-center space-y-2">
        <Lock className="w-8 h-8 text-[#BE123C] mx-auto" />
        <h3 className="font-serif text-xl font-semibold text-[#1F1B16]">
          {lang === 'en' ? 'Owner Access Only' : 'Acesso Exclusivo do Proprietário'}
        </h3>
        <p className="text-xs text-[#5E5649]">
          {lang === 'en'
            ? 'This control center is strictly reserved for the Primary Super Administrator.'
            : 'Este centro de controlo está reservado exclusivamente ao Super Administrador Principal.'}
        </p>
      </div>
    );
  }

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminForm.uid.trim() || !newAdminForm.email.trim() || !newAdminForm.name.trim()) {
      showToast(
        lang === 'en' ? 'Fill UID, name, and email.' : 'Preencha UID, nome e e-mail.',
        'error'
      );
      return;
    }
    setSaving(true);
    try {
      const selectedGroup = groups.find((g) => g.id === newAdminForm.permissionGroupId);
      const roleToUse = selectedGroup ? selectedGroup.baseRole : newAdminForm.role;
      const perms = selectedGroup
        ? structuredClone(selectedGroup.permissions)
        : structuredClone(DEFAULT_ROLE_PERMISSIONS[roleToUse]);

      await addAdminUser({
        uid: newAdminForm.uid.trim(),
        email: newAdminForm.email.trim(),
        name: newAdminForm.name.trim(),
        role: roleToUse,
        isActive: true,
        permissions: perms,
        permissionGroupId: selectedGroup?.id,
      });

      await logActivity({
        action: 'create_admin',
        module: 'admins',
        targetType: 'admins',
        targetId: newAdminForm.uid.trim(),
        actorRole: adminRole || 'super_admin',
        summary: `Adicionou administrador ${newAdminForm.name.trim()} (${newAdminForm.email.trim()}) com perfil ${roleToUse}.`,
        newValue: `role=${roleToUse}; active=true; group=${selectedGroup?.name || 'none'}`,
      });

      showToast(
        lang === 'en' ? 'Administrator added.' : 'Administrador adicionado com sucesso.'
      );
      setNewAdminForm({ uid: '', email: '', name: '', role: 'financial_admin', permissionGroupId: '' });
      setShowAddModal(false);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : lang === 'en' ? 'Failed to add admin.' : 'Erro ao adicionar administrador.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAdminActive = async (target: AdminUserRecord) => {
    const nextActive = target.isActive === false;
    setSaving(true);
    try {
      await updateAdminUserAccess(target.uid, { isActive: nextActive });
      await logActivity({
        action: nextActive ? 'activate_admin' : 'deactivate_admin',
        module: 'admins',
        targetType: 'admins',
        targetId: target.uid,
        actorRole: adminRole || 'super_admin',
        summary: `${nextActive ? 'Reactivou' : 'Desactivou'} a conta administrativa de ${target.email}.`,
        previousValue: `isActive=${target.isActive !== false}`,
        newValue: `isActive=${nextActive}`,
      });
      showToast(
        nextActive
          ? lang === 'en' ? 'Account reactivated.' : 'Conta reactivada com sucesso.'
          : lang === 'en' ? 'Account deactivated immediately.' : 'Conta desactivada imediatamente em todos os dispositivos.'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao actualizar estado.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (target: AdminUserRecord, nextRole: StaffRole) => {
    if (nextRole === 'super_admin' && !isRootAdmin) {
      showToast(
        lang === 'en'
          ? 'Only the Root Admin can assign Super Administrator.'
          : 'Apenas o Administrador Principal (Root Admin) pode atribuir o papel Super Administrador.',
        'error'
      );
      return;
    }
    setSaving(true);
    try {
      const nextPerms = structuredClone(DEFAULT_ROLE_PERMISSIONS[nextRole]);
      await updateAdminUserAccess(target.uid, {
        role: nextRole,
        permissions: nextPerms,
        permissionGroupId: '',
      });
      await logActivity({
        action: 'update_admin_role',
        module: 'admins',
        targetType: 'admins',
        targetId: target.uid,
        actorRole: adminRole || 'super_admin',
        summary: `Alterou papel de ${target.email}: ${target.role} → ${nextRole}.`,
        previousValue: `role=${target.role}`,
        newValue: `role=${nextRole}`,
      });
      showToast(lang === 'en' ? 'Role updated.' : 'Papel administrativo actualizado.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao alterar papel.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMatrix = async () => {
    if (!selectedAdmin) return;
    setSaving(true);
    try {
      await updateAdminUserAccess(selectedAdmin.uid, { permissions: matrixDraft });
      await logActivity({
        action: 'update_admin_permissions',
        module: 'admins',
        targetType: 'admins',
        targetId: selectedAdmin.uid,
        actorRole: adminRole || 'super_admin',
        summary: `Actualizou matriz granular de permissões de ${selectedAdmin.email}.`,
        previousValue: JSON.stringify(selectedAdmin.permissions || {}),
        newValue: JSON.stringify(matrixDraft),
      });
      showToast(
        lang === 'en'
          ? 'Permissions saved and synced in real time.'
          : 'Permissões guardadas e sincronizadas em tempo real.'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao guardar permissões.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleApplyGroupToAdmin = async (target: AdminUserRecord, groupId: string) => {
    const grp = groups.find((g) => g.id === groupId);
    if (!grp) return;
    setSaving(true);
    try {
      await updateAdminUserAccess(target.uid, {
        role: grp.baseRole,
        permissions: structuredClone(grp.permissions),
        permissionGroupId: grp.id,
      });
      await logActivity({
        action: 'apply_permission_group',
        module: 'admins',
        targetType: 'admins',
        targetId: target.uid,
        actorRole: adminRole || 'super_admin',
        summary: `Aplicou grupo "${grp.name}" a ${target.email}.`,
        newValue: `group=${grp.name}; role=${grp.baseRole}`,
      });
      showToast(lang === 'en' ? 'Group applied.' : `Grupo "${grp.name}" aplicado.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao aplicar grupo.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveAdmin = async () => {
    if (!confirmRemove) return;
    setSaving(true);
    try {
      await removeAdminUser(confirmRemove.uid);
      await logActivity({
        action: 'remove_admin',
        module: 'admins',
        targetType: 'admins',
        targetId: confirmRemove.uid,
        actorRole: adminRole || 'super_admin',
        summary: `Removeu administrador ${confirmRemove.email}.`,
        previousValue: `role=${confirmRemove.role}; email=${confirmRemove.email}`,
      });
      if (selectedAdminUid === confirmRemove.uid) setSelectedAdminUid('');
      setConfirmRemove(null);
      showToast(lang === 'en' ? 'Administrator removed.' : 'Administrador removido.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao remover administrador.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupDraft.name.trim()) {
      showToast(lang === 'en' ? 'Enter a group name.' : 'Indique o nome do grupo.', 'error');
      return;
    }
    setSaving(true);
    try {
      const id = await savePermissionGroup(
        {
          name: groupDraft.name.trim(),
          description: groupDraft.description.trim(),
          baseRole: groupDraft.baseRole,
          permissions: groupDraft.permissions,
        },
        groupDraft.id
      );
      await logActivity({
        action: groupDraft.id ? 'update_permission_group' : 'create_permission_group',
        module: 'admins',
        targetType: 'permission_groups',
        targetId: id,
        actorRole: adminRole || 'super_admin',
        summary: `${groupDraft.id ? 'Editou' : 'Criou'} grupo de permissões "${groupDraft.name.trim()}".`,
      });
      showToast(lang === 'en' ? 'Permission group saved.' : 'Grupo de permissões guardado.');
      setGroupDraft({
        name: '',
        description: '',
        baseRole: 'admin',
        permissions: structuredClone(DEFAULT_ROLE_PERMISSIONS.admin),
      });
    } catch {
      showToast('Erro ao guardar grupo de permissões.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleVisibilityFlag = async (
    key: Exclude<keyof FinanceVisibilitySettings, 'updatedBy' | 'updatedAt'>
  ) => {
    const nextVal = !activeVisibilityDraft[key];
    setSaving(true);
    try {
      const prevVal = activeVisibilityDraft[key];
      await saveFinanceVisibility(visibilityTargetId, {
        ...activeVisibilityDraft,
        [key]: nextVal,
      });
      await logActivity({
        action: 'update_finance_visibility',
        module: 'finance',
        targetType: 'finance_visibility',
        targetId: visibilityTargetId,
        actorRole: adminRole || 'super_admin',
        summary: `Alterou visibilidade financeira (${visibilityTargetId === 'default' ? 'Padrão Global' : visibilityTargetId}): ${key} → ${nextVal ? 'Activo' : 'Oculto'}.`,
        previousValue: `${key}=${prevVal}`,
        newValue: `${key}=${nextVal}`,
      });
      showToast(
        lang === 'en'
          ? 'Visibility updated in real time.'
          : 'Visibilidade actualizada e sincronizada em tempo real.'
      );
    } catch {
      showToast('Erro ao actualizar visibilidade financeira.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleResetMemberOverride = async () => {
    if (visibilityTargetId === 'default') return;
    setSaving(true);
    try {
      await deleteFinanceVisibilityOverride(visibilityTargetId);
      await logActivity({
        action: 'reset_member_finance_visibility',
        module: 'finance',
        targetType: 'finance_visibility',
        targetId: visibilityTargetId,
        actorRole: adminRole || 'super_admin',
        summary: `Repôs visibilidade financeira do membro ${visibilityTargetId} para o padrão global.`,
      });
      showToast(
        lang === 'en' ? 'Reset to global defaults.' : 'Reposto para as regras globais padrão.'
      );
    } catch {
      showToast('Erro ao repor regras do membro.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleMatrixCell = (
    setter: React.Dispatch<React.SetStateAction<AdminPermissionMatrix>>,
    mod: PermissionModule,
    action: PermissionAction
  ) => {
    if (mod === 'admins') return;
    setter((prev) => ({
      ...prev,
      [mod]: {
        ...(prev[mod] || {}),
        [action]: !prev[mod]?.[action],
      },
    }));
  };

  const renderPermissionMatrix = (
    matrix: AdminPermissionMatrix,
    setter: React.Dispatch<React.SetStateAction<AdminPermissionMatrix>>,
    readOnly = false
  ) => (
    <div className="overflow-x-auto border border-[#E8E1D2] rounded-xl">
      <table className="w-full text-xs text-left">
        <thead className="bg-[#FAF8F4] border-b border-[#E8E1D2] text-[10px] uppercase tracking-wider text-[#5E5649]">
          <tr>
            <th className="py-1.5 px-2.5">{lang === 'en' ? 'Module' : 'Módulo'}</th>
            {PERMISSION_ACTIONS.map((act) => (
              <th key={act.key} className="py-1.5 px-1.5 text-center">
                {lang === 'en' ? act.labelEn : act.labelPt}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E8E1D2]/70">
          {PERMISSION_MODULES.map((mod) => {
            const locked = readOnly || Boolean(mod.ownerOnly);
            return (
              <tr key={mod.key} className={mod.ownerOnly ? 'bg-[#FAF8F4]/60' : 'hover:bg-[#FAF8F4]/40'}>
                <td className="py-1.5 px-2.5 font-medium text-[#1F1B16] text-[11.5px]">
                  <span className="inline-flex items-center gap-1.5">
                    {mod.ownerOnly && <Lock className="w-3 h-3 text-[#9A6F18]" />}
                    {lang === 'en' ? mod.labelEn : mod.labelPt}
                  </span>
                </td>
                {PERMISSION_ACTIONS.map((act) => {
                  const checked = Boolean(matrix[mod.key]?.[act.key]);
                  return (
                    <td key={act.key} className="py-1.5 px-1.5 text-center">
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => toggleMatrixCell(setter, mod.key, act.key)}
                        className={`w-6 h-6 rounded-md inline-flex items-center justify-center transition-colors border ${
                          checked
                            ? 'bg-[#047857] border-[#047857] text-white'
                            : 'bg-white border-[#E8E1D2] text-transparent hover:border-[#9A6F18]'
                        } ${locked ? 'opacity-45 cursor-not-allowed' : ''}`}
                        aria-label={`${mod.key} ${act.key}`}
                      >
                        <Check className="w-3 h-3" />
                      </button>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const hasMemberOverride =
    visibilityTargetId !== 'default' && Boolean(visibilityMap[visibilityTargetId]);
  const selectedMemberProfile = members.find((m) => m.uid === visibilityTargetId);

  return (
    <div className="space-y-3">
      {/* Owner Center Header */}
      <div className="bg-[#1F1B16] text-white rounded-xl p-3.5 sm:p-4 border border-[#9A6F18]/50">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-[#E5C675] text-[10.5px] font-bold uppercase tracking-[0.16em]">
              <Crown className="w-3.5 h-3.5" />
              {lang === 'en' ? 'Exclusive Super Admin Center' : 'Centro de Controlo do Proprietário'}
            </div>
            <h2 className="font-serif text-lg sm:text-xl font-semibold leading-tight">
              {lang === 'en'
                ? 'Roles, Permissions & Member Visibility'
                : 'Administradores, Permissões e Visibilidade Financeira'}
            </h2>
            <p className="text-[11.5px] text-[#E8E1D2]/80">
              {isRootAdmin
                ? lang === 'en'
                  ? `Protected Root Administrator: ${user?.email}`
                  : `Administrador Principal (Root Admin) protegido: ${user?.email}`
                : lang === 'en'
                  ? 'All changes enforce immediately in Firestore rules and open devices.'
                  : 'Todas as alterações aplicam-se de imediato nas regras do Firestore e em todos os dispositivos ligados.'}
            </p>
          </div>
          {subTab === 'admins' && (
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#9A6F18] hover:bg-[#7F5A10] text-white text-[11.5px] font-bold self-start lg:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              {lang === 'en' ? 'Add Administrator' : 'Adicionar Administrador'}
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1 mt-3 pt-2.5 border-t border-white/10">
          {(
            [
              { id: 'admins', pt: 'Administradores e Matriz', en: 'Admins & Matrix', icon: Shield },
              { id: 'groups', pt: 'Grupos de Permissões', en: 'Permission Groups', icon: Layers },
              { id: 'visibility', pt: 'Visibilidade Financeira (11 Controlos)', en: 'Member Finance Visibility (11)', icon: Eye },
              { id: 'audit', pt: 'Auditoria e Segurança', en: 'Audit & Security', icon: Activity },
            ] as Array<{ id: OwnerSubTab; pt: string; en: string; icon: React.ComponentType<{ className?: string }> }>
          ).map((tItem) => {
            const Icon = tItem.icon;
            return (
              <button
                key={tItem.id}
                type="button"
                onClick={() => setSubTab(tItem.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11.5px] font-semibold transition-colors ${
                  subTab === tItem.id ? 'bg-white text-[#1F1B16]' : 'text-[#E8E1D2] hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {lang === 'en' ? tItem.en : tItem.pt}
              </button>
            );
          })}
        </div>
      </div>

      {/* ADMINS & GRANULAR PERMISSION MATRIX */}
      {subTab === 'admins' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
          <div className="xl:col-span-5 space-y-2">
            {admins.map((adm) => {
              const isProtectedRoot =
                adm.email.toLowerCase() === ROOT_ADMIN_EMAIL.toLowerCase();
              const isActive = adm.isActive !== false;
              const isSelected = adm.uid === selectedAdminUid;
              return (
                <div
                  key={adm.uid}
                  className={`bg-white rounded-xl p-3 border transition-colors ${
                    isSelected ? 'border-[#9A6F18] ring-1 ring-[#9A6F18]/40' : 'border-[#E8E1D2]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-sm font-semibold text-[#1F1B16] truncate">{adm.name}</p>
                        {isProtectedRoot && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#9A6F18]">
                            <Crown className="w-3 h-3" /> ROOT
                          </span>
                        )}
                        {!isActive && (
                          <span className="text-[10px] font-bold uppercase text-[#BE123C]">
                            {lang === 'en' ? 'Inactive' : 'Desactivado'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#5E5649] truncate">{adm.email}</p>
                      <p className="text-[10px] text-[#9A6F18] font-semibold mt-0.5">
                        {getStaffRoleLabel(adm.role, lang)}
                      </p>
                    </div>
                    {!isProtectedRoot && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleAdminActive(adm)}
                          title={isActive ? 'Desactivar' : 'Reactivar'}
                          className={`p-1.5 rounded-lg border border-[#E8E1D2] ${
                            isActive
                              ? 'text-[#047857] hover:bg-rose-50 hover:text-[#BE123C]'
                              : 'text-[#BE123C] hover:bg-emerald-50 hover:text-[#047857]'
                          }`}
                        >
                          {isActive ? <UserCheck className="w-3.5 h-3.5" /> : <UserX className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRemove(adm)}
                          title="Remover"
                          className="p-1.5 rounded-lg border border-[#E8E1D2] text-[#5E5649] hover:text-[#BE123C] hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {!isProtectedRoot && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mt-2 pt-2 border-t border-[#E8E1D2]/70">
                      <select
                        value={adm.role}
                        onChange={(e) => handleRoleChange(adm, e.target.value as StaffRole)}
                        className="text-xs border border-[#E8E1D2] rounded-lg px-2 py-1.5 bg-[#FAF8F4]"
                      >
                        <option value="financial_admin">{lang === 'en' ? 'Financial Manager' : 'Gestor Financeiro'}</option>
                        <option value="admin">{lang === 'en' ? 'General Administrator' : 'Administrador Geral'}</option>
                        <option value="full_admin">{lang === 'en' ? 'Full Access Admin' : 'Acesso Total'}</option>
                        <option value="content_manager">{lang === 'en' ? 'Content Manager' : 'Gestor de Conteúdo'}</option>
                        <option value="editor">{lang === 'en' ? 'Editor' : 'Editor'}</option>
                        {isRootAdmin && <option value="super_admin">Super Administrador</option>}
                      </select>

                      <button
                        type="button"
                        onClick={() => setSelectedAdminUid(adm.uid)}
                        className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1F1B16] hover:bg-[#352E25] text-white text-xs font-semibold"
                      >
                        <KeyRound className="w-3 h-3" />
                        {lang === 'en' ? 'Custom Permissions' : 'Permissões Granulares'}
                      </button>
                    </div>
                  )}

                  {!isProtectedRoot && groups.length > 0 && (
                    <div className="mt-2">
                      <select
                        value={adm.permissionGroupId || ''}
                        onChange={(e) => e.target.value && handleApplyGroupToAdmin(adm, e.target.value)}
                        className="w-full text-[11px] border border-[#E8E1D2] rounded-lg px-2 py-1.5 bg-white text-[#5E5649]"
                      >
                        <option value="">
                          {lang === 'en' ? 'Apply permission group...' : 'Aplicar grupo de permissões...'}
                        </option>
                        {groups.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name} ({getStaffRoleLabel(g.baseRole, lang)})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="xl:col-span-7 bg-white border border-[#E8E1D2] rounded-xl p-3.5 sm:p-4 space-y-3">
            {!selectedAdmin ? (
              <div className="py-10 text-center space-y-1.5">
                <ShieldCheck className="w-8 h-8 text-[#9A6F18]/60 mx-auto" />
                <p className="text-sm font-semibold text-[#1F1B16]">
                  {lang === 'en'
                    ? 'Select an administrator to customize permissions'
                    : 'Seleccione um administrador para personalizar permissões'}
                </p>
                <p className="text-xs text-[#5E5649]">
                  {lang === 'en'
                    ? 'Grant or revoke individual module access (view, create, edit, delete, manage).'
                    : 'Active ou desactive individualmente cada acção por módulo (ver, criar, editar, eliminar, gerir).'}
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-serif text-lg font-semibold text-[#1F1B16]">
                      {selectedAdmin.name}
                    </h3>
                    <p className="text-xs text-[#5E5649]">
                      {selectedAdmin.email} · {getStaffRoleLabel(selectedAdmin.role, lang)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setMatrixDraft(
                          structuredClone(DEFAULT_ROLE_PERMISSIONS[selectedAdmin.role])
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E8E1D2] text-xs font-semibold text-[#5E5649]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {lang === 'en' ? 'Role Default' : 'Padrão do Papel'}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSaveMatrix}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#9A6F18] hover:bg-[#7F5A10] text-white text-xs font-bold disabled:opacity-50"
                    >
                      {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      {lang === 'en' ? 'Save Matrix' : 'Guardar Permissões'}
                    </button>
                  </div>
                </div>
                {renderPermissionMatrix(
                  matrixDraft,
                  setMatrixDraft,
                  selectedAdmin.email.toLowerCase() === ROOT_ADMIN_EMAIL.toLowerCase()
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* PERMISSION GROUPS */}
      {subTab === 'groups' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
          <form
            onSubmit={handleSaveGroup}
            className="xl:col-span-7 bg-white border border-[#E8E1D2] rounded-xl p-3.5 sm:p-4 space-y-3"
          >
            <h3 className="font-serif text-base font-semibold text-[#1F1B16]">
              {groupDraft.id
                ? lang === 'en' ? 'Edit Permission Group' : 'Editar Grupo de Permissões'
                : lang === 'en' ? 'Create Custom Permission Group' : 'Criar Grupo de Permissões'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={groupDraft.name}
                onChange={(e) => setGroupDraft((p) => ({ ...p, name: e.target.value }))}
                placeholder={lang === 'en' ? 'Group name (e.g. Auditors)' : 'Nome do grupo (ex. Auditores Financeiros)'}
                className="px-3 py-2 text-sm border border-[#E8E1D2] rounded-lg"
              />
              <select
                value={groupDraft.baseRole}
                onChange={(e) => {
                  const next = e.target.value as StaffRole;
                  setGroupDraft((p) => ({
                    ...p,
                    baseRole: next,
                    permissions: structuredClone(DEFAULT_ROLE_PERMISSIONS[next]),
                  }));
                }}
                className="px-3 py-2 text-sm border border-[#E8E1D2] rounded-lg bg-white"
              >
                <option value="financial_admin">{lang === 'en' ? 'Base: Financial Manager' : 'Base: Gestor Financeiro'}</option>
                <option value="admin">{lang === 'en' ? 'Base: General Admin' : 'Base: Administrador Geral'}</option>
                <option value="full_admin">{lang === 'en' ? 'Base: Full Access' : 'Base: Acesso Total'}</option>
                <option value="content_manager">{lang === 'en' ? 'Base: Content Manager' : 'Base: Gestor de Conteúdo'}</option>
                <option value="editor">{lang === 'en' ? 'Base: Editor' : 'Base: Editor'}</option>
              </select>
            </div>
            <input
              type="text"
              value={groupDraft.description}
              onChange={(e) => setGroupDraft((p) => ({ ...p, description: e.target.value }))}
              placeholder={lang === 'en' ? 'Short description (optional)' : 'Descrição breve (opcional)'}
              className="w-full px-3 py-2 text-sm border border-[#E8E1D2] rounded-lg"
            />

            {renderPermissionMatrix(groupDraft.permissions, (updater) =>
              setGroupDraft((p) => ({
                ...p,
                permissions:
                  typeof updater === 'function' ? updater(p.permissions) : updater,
              }))
            )}

            <div className="flex justify-end gap-2">
              {groupDraft.id && (
                <button
                  type="button"
                  onClick={() =>
                    setGroupDraft({
                      name: '',
                      description: '',
                      baseRole: 'admin',
                      permissions: structuredClone(DEFAULT_ROLE_PERMISSIONS.admin),
                    })
                  }
                  className="px-3 py-2 rounded-lg border border-[#E8E1D2] text-xs font-semibold text-[#5E5649]"
                >
                  {lang === 'en' ? 'Cancel Edit' : 'Cancelar'}
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-[#9A6F18] hover:bg-[#7F5A10] text-white text-xs font-bold"
              >
                {lang === 'en' ? 'Save Group' : 'Guardar Grupo'}
              </button>
            </div>
          </form>

          <div className="xl:col-span-5 space-y-2.5">
            {groups.length === 0 ? (
              <div className="bg-white border border-[#E8E1D2] rounded-xl p-8 text-center text-xs text-[#5E5649]">
                {lang === 'en'
                  ? 'No custom permission groups yet.'
                  : 'Ainda não existem grupos personalizados criados.'}
              </div>
            ) : (
              groups.map((grp) => (
                <div
                  key={grp.id}
                  className="bg-white border border-[#E8E1D2] rounded-xl p-3 flex items-start justify-between gap-2"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#1F1B16]">{grp.name}</p>
                    <p className="text-[11px] text-[#9A6F18] font-semibold">
                      {getStaffRoleLabel(grp.baseRole, lang)}
                    </p>
                    {grp.description && (
                      <p className="text-xs text-[#5E5649] mt-1">{grp.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setGroupDraft({
                          id: grp.id,
                          name: grp.name,
                          description: grp.description || '',
                          baseRole: grp.baseRole,
                          permissions: structuredClone(grp.permissions),
                        })
                      }
                      className="px-2.5 py-1 rounded-lg border border-[#E8E1D2] text-xs font-semibold text-[#1F1B16]"
                    >
                      {lang === 'en' ? 'Edit' : 'Editar'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deletePermissionGroup(grp.id);
                        showToast(lang === 'en' ? 'Group deleted.' : 'Grupo eliminado.');
                      }}
                      className="p-1.5 rounded-lg border border-[#E8E1D2] text-[#BE123C]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 11-SWITCH MEMBER FINANCIAL VISIBILITY CONTROL */}
      {subTab === 'visibility' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
          <div className="xl:col-span-4 bg-white border border-[#E8E1D2] rounded-xl p-3.5 space-y-2.5 h-fit">
            <h3 className="font-serif text-base font-semibold text-[#1F1B16]">
              {lang === 'en' ? 'Visibility Scope' : 'Âmbito de Visibilidade'}
            </h3>
            <button
              type="button"
              onClick={() => setVisibilityTargetId('default')}
              className={`w-full text-left p-3 rounded-xl border transition-colors ${
                visibilityTargetId === 'default'
                  ? 'bg-[#1F1B16] text-white border-[#1F1B16]'
                  : 'bg-[#FAF8F4] text-[#1F1B16] border-[#E8E1D2]'
              }`}
            >
              <p className="text-xs font-bold uppercase tracking-wider">
                {lang === 'en' ? 'Global Default Policy' : 'Política Global Padrão'}
              </p>
              <p className={`text-[11px] mt-0.5 ${visibilityTargetId === 'default' ? 'text-[#E8E1D2]' : 'text-[#5E5649]'}`}>
                {lang === 'en'
                  ? 'Applies to all members without individual override'
                  : 'Aplica-se a todos os membros sem regra individual'}
              </p>
            </button>

            <div className="relative pt-1">
              <Search className="w-3.5 h-3.5 text-[#5E5649] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder={lang === 'en' ? 'Search member for override...' : 'Pesquisar membro para excepção...'}
                className="w-full pl-8 pr-3 py-2 text-xs border border-[#E8E1D2] rounded-lg bg-[#FAF8F4]"
              />
            </div>

            <div className="max-h-[360px] overflow-y-auto space-y-1.5 pr-1">
              {filteredMembers.map((m) => {
                const overridden = Boolean(visibilityMap[m.uid]);
                return (
                  <button
                    key={m.uid}
                    type="button"
                    onClick={() => setVisibilityTargetId(m.uid)}
                    className={`w-full text-left px-3 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                      visibilityTargetId === m.uid
                        ? 'border-[#9A6F18] bg-[#FAF8F4] font-semibold'
                        : 'border-[#E8E1D2] hover:bg-[#FAF8F4]/70'
                    }`}
                  >
                    <span className="truncate">
                      {m.displayName || m.email}
                      <span className="block text-[10px] text-[#5E5649] font-normal truncate">
                        {m.email}
                      </span>
                    </span>
                    {overridden && (
                      <span className="text-[10px] font-bold text-[#9A6F18] shrink-0">
                        {lang === 'en' ? 'Custom' : 'Individual'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="xl:col-span-8 bg-white border border-[#E8E1D2] rounded-xl p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E8E1D2] pb-2.5">
              <div>
                <h3 className="font-serif text-base font-semibold text-[#1F1B16]">
                  {visibilityTargetId === 'default'
                    ? lang === 'en'
                      ? 'Global Member Financial Permissions (11 Controls)'
                      : 'Permissões Financeiras Globais dos Membros (11 Controlos)'
                    : `${selectedMemberProfile?.displayName || visibilityTargetId}`}
                </h3>
                <p className="text-xs text-[#5E5649]">
                  {visibilityTargetId === 'default'
                    ? lang === 'en'
                      ? 'Enforced directly in Firestore & Storage Security Rules.'
                      : 'Aplicado directamente nas regras de segurança do Firestore e Storage.'
                    : hasMemberOverride
                      ? lang === 'en'
                        ? 'Individual override active for this member.'
                        : 'Regra individual activa para este membro.'
                      : lang === 'en'
                        ? 'Currently inheriting global default settings.'
                        : 'Actualmente a herdar as definições globais padrão.'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {visibilityTargetId === 'default' && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      await saveFinanceVisibility('default', DEFAULT_FINANCE_VISIBILITY);
                      showToast(lang === 'en' ? 'Defaults restored.' : 'Padrão seguro reposto.');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E8E1D2] text-xs font-semibold text-[#5E5649]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {lang === 'en' ? 'Safe Default' : 'Padrão Seguro'}
                  </button>
                )}
                {hasMemberOverride && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleResetMemberOverride}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E8E1D2] text-xs font-semibold text-[#BE123C]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {lang === 'en' ? 'Remove Override' : 'Usar Regra Global'}
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {FINANCE_VISIBILITY_FIELDS.map((field) => {
                const enabled = Boolean(activeVisibilityDraft[field.key]);
                return (
                  <button
                    key={field.key}
                    type="button"
                    disabled={saving}
                    onClick={() => handleToggleVisibilityFlag(field.key)}
                    className={`flex items-start justify-between gap-2.5 p-2.5 rounded-lg border text-left transition-colors ${
                      enabled
                        ? 'border-[#047857]/40 bg-emerald-50/40'
                        : 'border-[#E8E1D2] bg-[#FAF8F4]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-[11.5px] font-bold text-[#1F1B16]">
                        {lang === 'en' ? field.labelEn : field.labelPt}
                      </p>
                      <p className="text-[10.5px] text-[#5E5649] mt-0.5 leading-snug">
                        {lang === 'en' ? field.descEn : field.descPt}
                      </p>
                    </div>
                    <span
                      className={`w-9 h-5 rounded-full shrink-0 p-0.5 transition-colors flex items-center ${
                        enabled ? 'bg-[#047857] justify-end' : 'bg-[#CBD5E1] justify-start'
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* AUDIT LOG */}
      {subTab === 'audit' && (
        <div className="space-y-2.5">
          <div className="bg-white border border-[#E8E1D2] rounded-xl p-2.5 flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[#5E5649] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder={lang === 'en' ? 'Search audit logs...' : 'Pesquisar registos de auditoria...'}
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-[#E8E1D2] rounded-lg bg-[#FAF8F4]"
              />
            </div>
            <select
              value={logModuleFilter}
              onChange={(e) => setLogModuleFilter(e.target.value)}
              className="text-xs border border-[#E8E1D2] rounded-lg px-2.5 py-1.5 bg-[#FAF8F4]"
            >
              <option value="all">{lang === 'en' ? 'All modules' : 'Todos os módulos'}</option>
              <option value="finance">{lang === 'en' ? 'Finance' : 'Finanças'}</option>
              <option value="admins">{lang === 'en' ? 'Administrators' : 'Administradores'}</option>
              <option value="members">{lang === 'en' ? 'Members' : 'Membros'}</option>
              <option value="content">{lang === 'en' ? 'Content' : 'Conteúdo'}</option>
            </select>
          </div>

          <div className="bg-white border border-[#E8E1D2] rounded-xl divide-y divide-[#E8E1D2]">
            {filteredLogs.length === 0 ? (
              <p className="p-6 text-center text-xs text-[#5E5649]">
                {lang === 'en' ? 'No audit events recorded.' : 'Nenhum evento registado.'}
              </p>
            ) : (
              filteredLogs.map((log) => (
                <div key={log.id} className="p-3 space-y-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-[12.5px] font-medium text-[#1F1B16]">{log.summary}</p>
                      <p className="text-[11px] text-[#5E5649]">
                        {log.actorName || log.actorEmail} ({log.actorRole}) ·{' '}
                        <span className="font-mono">{log.module || log.targetType}</span> ·{' '}
                        <span className="font-mono">{log.action}</span>
                      </p>
                    </div>
                    <span className="text-[11px] text-[#5E5649] whitespace-nowrap">
                      {formatDisplayDate(log.createdAt)}
                    </span>
                  </div>
                  {(log.previousValue || log.newValue) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1 text-[11px]">
                      {log.previousValue && (
                        <div className="rounded-lg bg-rose-50/70 border border-rose-200 px-2.5 py-1.5 text-rose-900 break-all">
                          <span className="font-bold block text-[10px] uppercase">
                            {lang === 'en' ? 'Previous Value' : 'Valor Anterior'}
                          </span>
                          {log.previousValue}
                        </div>
                      )}
                      {log.newValue && (
                        <div className="rounded-lg bg-emerald-50/70 border border-emerald-200 px-2.5 py-1.5 text-emerald-900 break-all">
                          <span className="font-bold block text-[10px] uppercase">
                            {lang === 'en' ? 'New Value' : 'Novo Valor'}
                          </span>
                          {log.newValue}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ADD ADMIN MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3">
          <div className="bg-white rounded-xl max-w-md w-full border border-[#E8E1D2] shadow-xl">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#E8E1D2]">
              <h3 className="font-serif text-lg font-semibold text-[#1F1B16]">
                {lang === 'en' ? 'Add Administrator' : 'Adicionar Administrador'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-lg hover:bg-[#FAF8F4] text-[#5E5649]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddAdmin} className="p-4 space-y-2.5">
              <input
                type="text"
                required
                value={newAdminForm.uid}
                onChange={(e) => setNewAdminForm((p) => ({ ...p, uid: e.target.value }))}
                placeholder="Firebase Auth UID"
                className="w-full px-3 py-2 text-sm border border-[#E8E1D2] rounded-lg font-mono"
              />
              <input
                type="text"
                required
                value={newAdminForm.name}
                onChange={(e) => setNewAdminForm((p) => ({ ...p, name: e.target.value }))}
                placeholder={lang === 'en' ? 'Full Name' : 'Nome Completo'}
                className="w-full px-3 py-2 text-sm border border-[#E8E1D2] rounded-lg"
              />
              <input
                type="email"
                required
                value={newAdminForm.email}
                onChange={(e) => setNewAdminForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="email@exemplo.com"
                className="w-full px-3 py-2 text-sm border border-[#E8E1D2] rounded-lg"
              />
              <select
                value={newAdminForm.role}
                onChange={(e) => setNewAdminForm((p) => ({ ...p, role: e.target.value as StaffRole }))}
                className="w-full px-3 py-2 text-sm border border-[#E8E1D2] rounded-lg bg-white"
              >
                <option value="financial_admin">{lang === 'en' ? 'Financial Manager (Finance only)' : 'Gestor Financeiro (Apenas Finanças)'}</option>
                <option value="admin">{lang === 'en' ? 'General Administrator' : 'Administrador Geral'}</option>
                <option value="full_admin">{lang === 'en' ? 'Full Access Administrator' : 'Administrador de Acesso Total'}</option>
                <option value="content_manager">{lang === 'en' ? 'Content Manager' : 'Gestor de Conteúdo'}</option>
                <option value="editor">{lang === 'en' ? 'Editor' : 'Editor'}</option>
              </select>
              {groups.length > 0 && (
                <select
                  value={newAdminForm.permissionGroupId}
                  onChange={(e) => setNewAdminForm((p) => ({ ...p, permissionGroupId: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#E8E1D2] rounded-lg bg-white"
                >
                  <option value="">
                    {lang === 'en' ? 'Optional: assign permission group' : 'Opcional: usar grupo de permissões'}
                  </option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-lg border border-[#E8E1D2] text-xs font-semibold text-[#5E5649]"
                >
                  {lang === 'en' ? 'Cancel' : 'Cancelar'}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-[#9A6F18] hover:bg-[#7F5A10] text-white text-xs font-bold"
                >
                  {lang === 'en' ? 'Grant Access' : 'Conceder Acesso'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM REMOVE MODAL */}
      {confirmRemove && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3">
          <div className="bg-white rounded-xl max-w-sm w-full p-4 space-y-3 border border-[#E8E1D2]">
            <h4 className="font-serif text-base font-semibold text-[#1F1B16]">
              {lang === 'en' ? 'Remove Administrator' : 'Remover Administrador'}
            </h4>
            <p className="text-xs text-[#5E5649]">
              {lang === 'en'
                ? `Revoke all admin permissions for ${confirmRemove.email}?`
                : `Deseja remover todas as permissões administrativas de ${confirmRemove.email}?`}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmRemove(null)}
                className="px-4 py-2 rounded-lg border border-[#E8E1D2] text-xs font-semibold text-[#5E5649]"
              >
                {lang === 'en' ? 'Cancel' : 'Cancelar'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleRemoveAdmin}
                className="px-4 py-2 rounded-lg bg-[#BE123C] text-white text-xs font-bold"
              >
                {lang === 'en' ? 'Remove' : 'Remover'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
