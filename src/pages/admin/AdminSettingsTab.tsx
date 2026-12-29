import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Globe, KeyRound, LogOut, Mail, Save, Shield, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { updateAdminSelfName } from '../../services/firestoreService';
import type { AdminUserRecord } from '../../types/church';
import { useToast } from '../../components/Toast';
import { AdminUsersTab } from './AdminEngagementTabs';

export function AdminSettingsTab({
  admins,
  isSuperAdmin,
  onRefresh,
}: {
  admins: AdminUserRecord[];
  isSuperAdmin: boolean;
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
  const { lang, setLang, t } = useLanguage();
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
    <div className="space-y-5">
      {/* Global Translation Settings */}
      <div className="bg-white border border-[#E8E1D2] rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#9A6F18]">
            <Globe className="w-4 h-4" />
            {t('settings.translation.title')}
          </div>
          <p className="text-xs sm:text-sm text-[#5E5649] leading-relaxed">
            {t('settings.translation.desc')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center border border-[#E8E1D2] rounded-lg bg-[#FAF8F4] p-0.5">
            <button
              type="button"
              onClick={() => setLang('pt')}
              className={`px-3 py-1.5 text-xs font-bold rounded-md min-h-[36px] ${
                lang === 'pt' ? 'bg-[#1F1B16] text-white' : 'text-[#5E5649]'
              }`}
            >
              PT-MZ
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-3 py-1.5 text-xs font-bold rounded-md min-h-[36px] ${
                lang === 'en' ? 'bg-[#1F1B16] text-white' : 'text-[#5E5649]'
              }`}
            >
              EN
            </button>
          </div>
          <button
            type="button"
            onClick={handleClearTranslationCache}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8E1D2] hover:border-[#1F1B16] text-[#1F1B16] text-xs font-semibold rounded-lg min-h-[40px]"
          >
            <Trash2 className="w-3.5 h-3.5 text-[#9A6F18]" />
            {t('settings.translation.clearCache')}
          </button>
        </div>
      </div>

      {/* Admin Account Overview & Name Update */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form
          onSubmit={(e) => void handleSaveName(e)}
          className="bg-white border border-[#E8E1D2] rounded-xl p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-serif text-2xl font-semibold text-[#1F1B16]">
              {lang === 'en' ? 'Administrator Account' : 'Conta do Administrador'}
            </h2>
            <Shield className="w-5 h-5 text-[#9A6F18]" />
          </div>

          <div className="bg-[#FAF8F4] border border-[#E8E1D2] rounded-lg p-3.5 space-y-1 text-xs text-[#2B465F]">
            <p>
              <strong>{lang === 'en' ? 'Email:' : 'E-mail:'}</strong> {user?.email}
            </p>
            <p>
              <strong>{lang === 'en' ? 'Role:' : 'Função:'}</strong> {adminRole || 'admin'}
            </p>
            <p className="font-mono break-all">
              <strong>UID:</strong> {user?.uid}
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1F1B16] mb-1.5">
              {lang === 'en' ? 'Display Name (shown on replies)' : 'Nome de Exibição (visível nas respostas)'}
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Ex.: Pastor / Administração"
              className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="submit"
              disabled={savingName}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#9A6F18] hover:bg-[#7F5A10] text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[42px]"
            >
              <Save className="w-4 h-4" />
              {savingName
                ? lang === 'en'
                  ? 'Saving...'
                  : 'A guardar...'
                : lang === 'en'
                ? 'Save Name'
                : 'Guardar Nome'}
            </button>

            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-red-200 text-red-700 hover:bg-red-50 text-xs font-bold uppercase tracking-wider rounded-lg min-h-[42px]"
            >
              <LogOut className="w-4 h-4" />
              {lang === 'en' ? 'Sign Out' : 'Terminar Sessão'}
            </button>
          </div>
        </form>

        {/* Change Password / Security */}
        <div className="bg-white border border-[#E8E1D2] rounded-xl p-3.5 sm:p-4 space-y-3">
          <div className="flex items-center justify-between gap-2.5">
            <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#1F1B16]">
              {lang === 'en' ? 'Password & Security' : 'Palavra-passe e Segurança'}
            </h2>
            <KeyRound className="w-4 h-4 text-[#9A6F18]" />
          </div>

          {hasPasswordProvider ? (
            <form onSubmit={(e) => void handleChangePassword(e)} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                  {lang === 'en' ? 'Current Password' : 'Palavra-passe Actual'}
                </label>
                <div className="relative">
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 pr-10 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswords((p) => !p)}
                    className="absolute inset-y-0 right-0 px-3 text-[#5E5649]"
                    aria-label={lang === 'en' ? 'Toggle password visibility' : 'Mostrar/Ocultar'}
                  >
                    {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                  {lang === 'en' ? 'New Password (min. 6 characters)' : 'Nova Palavra-passe (mín. 6 caracteres)'}
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1F1B16] mb-1">
                  {lang === 'en' ? 'Confirm New Password' : 'Confirmar Nova Palavra-passe'}
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F4]/60 border border-[#E8E1D2] rounded-lg text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={changingPwd}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1F1B16] hover:bg-[#9A6F18] text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[42px]"
              >
                <KeyRound className="w-4 h-4 text-[#9A6F18]" />
                {changingPwd
                  ? lang === 'en'
                    ? 'Updating...'
                    : 'A actualizar...'
                  : lang === 'en'
                  ? 'Change Password'
                  : 'Alterar Palavra-passe'}
              </button>
            </form>
          ) : (
            <div className="space-y-3 text-sm text-[#2B465F]">
              <p className="leading-relaxed">
                {lang === 'en'
                  ? 'Your account does not have a password set yet. Send a password setup link to your email so you can continue signing in with email and password.'
                  : 'A sua conta ainda não tem uma palavra-passe definida. Envie uma ligação de definição de palavra-passe para o seu e-mail para continuar a entrar com e-mail e palavra-passe.'}
              </p>
              <button
                type="button"
                onClick={() => void handleSendResetLink()}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1F1B16] text-white text-xs font-bold uppercase tracking-wider rounded-lg min-h-[42px]"
              >
                <Mail className="w-4 h-4 text-[#9A6F18]" />
                {lang === 'en'
                  ? 'Send Password Setup Email'
                  : 'Enviar E-mail para Definir Palavra-passe'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Authorized Administrators Access Management */}
      <AdminUsersTab admins={admins} isSuperAdmin={isSuperAdmin} onRefresh={onRefresh} />
    </div>
  );
}
