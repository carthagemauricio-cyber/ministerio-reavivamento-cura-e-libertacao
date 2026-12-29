import React, { useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  LogOut,
  Mail,
  Save,
  Shield,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { updateAdminSelfName } from '../../services/firestoreService';
import type { AdminUserRecord } from '../../types/church';
import { useToast } from '../../components/Toast';
import { SaasButton, SaasCard, SaasSectionHeader } from '../../components/ui/SaasPrimitives';

export function AdminSettingsTab({
  mode = 'all',
  onRefresh,
}: {
  admins?: AdminUserRecord[];
  isSuperAdmin?: boolean;
  mode?: 'settings' | 'profile' | 'all';
  onRefresh: () => Promise<void>;
}) {
  const {
    user,
    adminRole,
    hasPasswordProvider,
    updateAccountName,
    changePassword,
    resetPassword,
    logout,
  } = useAuth();
  const { lang, setLang, t, translateRole } = useLanguage();
  const { showToast } = useToast();

  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [savingName, setSavingName] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [changingPwd, setChangingPwd] = useState(false);

  useEffect(() => {
    setDisplayName(user?.displayName || '');
  }, [user]);

  const showSystemSettings = mode === 'settings' || mode === 'all';
  const showProfileSecurity = mode === 'profile' || mode === 'all';

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !displayName.trim()) return;
    setSavingName(true);
    try {
      await updateAccountName(displayName);
      await updateAdminSelfName(user.uid, displayName);
      showToast(
        lang === 'en' ? 'Administrator name updated.' : 'Nome do administrador actualizado.'
      );
      await onRefresh();
    } catch {
      showToast(
        lang === 'en' ? 'Error updating name.' : 'Erro ao actualizar o nome.',
        'error'
      );
    } finally {
      setSavingName(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      showToast(
        lang === 'en'
          ? 'New password must be at least 6 characters.'
          : 'A nova palavra-passe deve ter pelo menos 6 caracteres.',
        'error'
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast(
        lang === 'en'
          ? 'Passwords do not match.'
          : 'A confirmação da palavra-passe não coincide.',
        'error'
      );
      return;
    }
    setChangingPwd(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast(
        lang === 'en'
          ? 'Password updated successfully.'
          : 'Palavra-passe actualizada com sucesso!'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('invalid-credential') || msg.includes('wrong-password')) {
        showToast(
          lang === 'en'
            ? 'Current password is incorrect.'
            : 'A palavra-passe actual está incorrecta.',
          'error'
        );
      } else {
        showToast(
          lang === 'en'
            ? 'Could not update password. Try signing in again.'
            : 'Não foi possível alterar a palavra-passe. Tente iniciar sessão novamente.',
          'error'
        );
      }
    } finally {
      setChangingPwd(false);
    }
  };

  const handleSendResetLink = async () => {
    if (!user?.email) return;
    try {
      await resetPassword(user.email);
      showToast(
        lang === 'en'
          ? 'Password setup / reset email sent to your inbox.'
          : 'E-mail de definição / recuperação de palavra-passe enviado!'
      );
    } catch {
      showToast(
        lang === 'en'
          ? 'Could not send reset email.'
          : 'Erro ao enviar e-mail de recuperação.',
        'error'
      );
    }
  };

  const handleClearTranslationCache = () => {
    try {
      window.localStorage.removeItem('mrcl_tx_cache_v1');
      showToast(t('settings.translation.cleared'));
    } catch {
      showToast(t('common.errorGeneric'), 'error');
    }
  };

  return (
    <div className="space-y-3.5">
      {showSystemSettings && (
        <>
          <SaasSectionHeader
            title={lang === 'en' ? 'Platform Settings' : 'Definições da Plataforma'}
            subtitle={
              lang === 'en'
                ? 'Language preferences, cache maintenance, and system defaults.'
                : 'Preferências de idioma, manutenção de cache e opções do sistema.'
            }
          />
          <SaasCard className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5 max-w-2xl">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#9A6F18]">
                <Globe className="w-3.5 h-3.5" />
                {t('settings.translation.title')}
              </div>
              <p className="text-xs text-[#5E5649] leading-relaxed">
                {t('settings.translation.desc')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="inline-flex items-center border border-[#E8E1D2] rounded-lg bg-[#FAF8F4] p-0.5">
                <button
                  type="button"
                  onClick={() => setLang('pt')}
                  className={`px-2.5 py-1 text-[11.5px] font-semibold rounded-md min-h-[30px] ${
                    lang === 'pt' ? 'bg-[#1F1B16] text-white' : 'text-[#5E5649]'
                  }`}
                >
                  PT-MZ
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-2.5 py-1 text-[11.5px] font-semibold rounded-md min-h-[30px] ${
                    lang === 'en' ? 'bg-[#1F1B16] text-white' : 'text-[#5E5649]'
                  }`}
                >
                  EN
                </button>
              </div>
              <SaasButton
                variant="secondary"
                size="sm"
                icon={Trash2}
                onClick={handleClearTranslationCache}
              >
                {t('settings.translation.clearCache')}
              </SaasButton>
            </div>
          </SaasCard>
        </>
      )}

      {showProfileSecurity && (
        <>
          {mode === 'profile' && (
            <SaasSectionHeader
              title={lang === 'en' ? 'My Profile' : 'Meu Perfil'}
              subtitle={
                lang === 'en'
                  ? 'Manage your display name, role details, and account password.'
                  : 'Gira o seu nome de exibição, detalhes de função e palavra-passe.'
              }
            />
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <form onSubmit={(e) => void handleSaveName(e)}>
              <SaasCard className="p-3.5 sm:p-4 space-y-3 h-full">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-serif text-lg font-semibold text-[#1F1B16]">
                    {lang === 'en' ? 'Administrator Account' : 'Conta do Administrador'}
                  </h2>
                  <Shield className="w-4 h-4 text-[#9A6F18]" />
                </div>

                <div className="bg-[#FAF8F4] border border-[#E8E1D2] rounded-lg p-3 space-y-1 text-xs text-[#5E5649]">
                  <p className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#1F1B16]">{lang === 'en' ? 'Email' : 'E-mail'}</span>
                    <span className="truncate">{user?.email}</span>
                  </p>
                  <p className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#1F1B16]">{lang === 'en' ? 'Role' : 'Função'}</span>
                    <span className="text-[#9A6F18] font-semibold">
                      {translateRole(adminRole || 'admin')}
                    </span>
                  </p>
                  <p className="flex items-center justify-between gap-2 pt-1 border-t border-[#E8E1D2]/70">
                    <span className="font-medium text-[#1F1B16]">UID</span>
                    <span className="font-mono text-[11px] truncate">{user?.uid}</span>
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1F1B16] mb-1">
                    {lang === 'en' ? 'Display Name (shown on replies)' : 'Nome de Exibição (visível nas respostas)'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ex.: Pastor / Administração"
                    className="saas-input"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <SaasButton
                    type="submit"
                    variant="primary"
                    loading={savingName}
                    icon={Save}
                  >
                    {lang === 'en' ? 'Save Name' : 'Guardar Nome'}
                  </SaasButton>
                  <SaasButton
                    variant="danger"
                    icon={LogOut}
                    onClick={() => void logout()}
                  >
                    {lang === 'en' ? 'Sign Out' : 'Terminar Sessão'}
                  </SaasButton>
                </div>
              </SaasCard>
            </form>

            <SaasCard className="p-3.5 sm:p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif text-lg font-semibold text-[#1F1B16]">
                  {lang === 'en' ? 'Password & Security' : 'Palavra-passe e Segurança'}
                </h2>
                <KeyRound className="w-4 h-4 text-[#9A6F18]" />
              </div>

              {hasPasswordProvider ? (
                <form onSubmit={(e) => void handleChangePassword(e)} className="space-y-2.5">
                  <div>
                    <label className="block text-xs font-medium text-[#1F1B16] mb-1">
                      {lang === 'en' ? 'Current Password' : 'Palavra-passe Actual'}
                    </label>
                    <div className="relative">
                      <input
                        type={showPasswords ? 'text' : 'password'}
                        required
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="saas-input pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswords((p) => !p)}
                        className="absolute inset-y-0 right-0 px-3 text-[#5E5649] hover:text-[#1F1B16]"
                        aria-label={lang === 'en' ? 'Toggle password visibility' : 'Mostrar/Ocultar'}
                      >
                        {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#1F1B16] mb-1">
                      {lang === 'en' ? 'New Password (min. 6 characters)' : 'Nova Palavra-passe (mín. 6 caracteres)'}
                    </label>
                    <input
                      type={showPasswords ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="saas-input"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#1F1B16] mb-1">
                      {lang === 'en' ? 'Confirm New Password' : 'Confirmar Nova Palavra-passe'}
                    </label>
                    <input
                      type={showPasswords ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="saas-input"
                    />
                  </div>

                  <div className="pt-1">
                    <SaasButton
                      type="submit"
                      variant="dark"
                      loading={changingPwd}
                      icon={KeyRound}
                    >
                      {lang === 'en' ? 'Change Password' : 'Alterar Palavra-passe'}
                    </SaasButton>
                  </div>
                </form>
              ) : (
                <div className="space-y-3 text-xs text-[#5E5649]">
                  <p className="leading-relaxed">
                    {lang === 'en'
                      ? 'Your account does not have a password set yet. Send a password setup link to your email to continue signing in securely.'
                      : 'A sua conta ainda não tem uma palavra-passe definida. Envie uma ligação de definição de palavra-passe para o seu e-mail.'}
                  </p>
                  <SaasButton
                    variant="dark"
                    icon={Mail}
                    onClick={() => void handleSendResetLink()}
                  >
                    {lang === 'en'
                      ? 'Send Password Setup Email'
                      : 'Enviar E-mail para Definir Palavra-passe'}
                  </SaasButton>
                </div>
              )}
            </SaasCard>
          </div>
        </>
      )}
    </div>
  );
}
