import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, db, googleProvider } from '../firebase';
import type { MemberProfile, MemberStatus, StaffRole } from '../types/church';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isGeneralAdmin: boolean;
  isContentManager: boolean;
  isFinancialAdmin: boolean;
  isAnyStaff: boolean;
  adminRole: StaffRole | null;
  checkingRole: boolean;
  memberProfile: MemberProfile | null;
  hasPasswordProvider: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerMember: (input: {
    displayName: string;
    email: string;
    password: string;
    phone?: string;
    preferredLanguage?: 'pt' | 'en';
  }) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  updateAccountName: (displayName: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshUserSession: () => Promise<void>;
  refreshMemberProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [, setUserRevision] = useState(0);
  const [authReady, setAuthReady] = useState(false);
  const [adminRole, setAdminRole] = useState<StaffRole | null>(null);
  const [checkingRole, setCheckingRole] = useState(false);
  const [memberProfile, setMemberProfile] = useState<MemberProfile | null>(null);

  const loadMemberProfile = useCallback(async (currentUser: User | null) => {
    if (!currentUser) {
      setMemberProfile(null);
      return;
    }
    try {
      const snap = await getDoc(doc(db, 'members', currentUser.uid));
      if (snap.exists()) {
        const data = snap.data();
        const rawStatus = String(data.status || 'active');
        const status: MemberStatus =
          rawStatus === 'inactive' || rawStatus === 'pending' || rawStatus === 'suspended'
            ? rawStatus
            : 'active';
        setMemberProfile({
          uid: snap.id,
          displayName: String(data.displayName || currentUser.displayName || currentUser.email || ''),
          email: String(data.email || currentUser.email || ''),
          phone: typeof data.phone === 'string' ? data.phone : '',
          preferredLanguage: data.preferredLanguage === 'en' ? 'en' : 'pt',
          status,
          role: 'member',
          joinedAt: typeof data.joinedAt === 'string' ? data.joinedAt : undefined,
        });
      } else {
        setMemberProfile(null);
      }
    } catch {
      setMemberProfile(null);
    }
  }, []);

  const ensureGoogleMemberProfile = useCallback(async (currentUser: User) => {
    if (!currentUser.email) return;
    try {
      const ref = doc(db, 'members', currentUser.uid);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          uid: currentUser.uid,
          displayName: (currentUser.displayName || currentUser.email.split('@')[0] || 'Membro').slice(0, 120),
          email: currentUser.email.slice(0, 160),
          phone: '',
          preferredLanguage: 'pt',
          status: 'active',
          role: 'member',
          joinedAt: new Date().toISOString().slice(0, 10),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-fatal if user signed in on /admin and profile creation is deferred
    }
  }, []);

  const checkAdminRole = useCallback(async (currentUser: User | null) => {
    if (!currentUser || !currentUser.emailVerified) {
      setAdminRole(null);
      setCheckingRole(false);
      return;
    }

    setCheckingRole(true);
    try {
      const isPrimary =
        currentUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
      if (isPrimary) {
        setAdminRole('super_admin');
        setCheckingRole(false);
        return;
      }

      const snap = await getDoc(doc(db, 'admins', currentUser.uid));
      if (snap.exists()) {
        const raw = String(snap.data()?.role || 'admin');
        const validRole: StaffRole =
          raw === 'super_admin' ||
          raw === 'admin' ||
          raw === 'content_manager' ||
          raw === 'financial_admin' ||
          raw === 'editor'
            ? raw
            : 'editor';
        setAdminRole(validRole);
      } else {
        setAdminRole(null);
      }
    } catch {
      setAdminRole(null);
    } finally {
      setCheckingRole(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      void checkAdminRole(firebaseUser);
      void loadMemberProfile(firebaseUser);
    });
    return unsubscribe;
  }, [checkAdminRole, loadMemberProfile]);

  const signInWithGoogle = useCallback(async () => {
    const result = await signInWithPopup(auth, googleProvider);
    await ensureGoogleMemberProfile(result.user);
    await loadMemberProfile(result.user);
  }, [ensureGoogleMemberProfile, loadMemberProfile]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const result = await signInWithEmailAndPassword(auth, email.trim(), password);
      await loadMemberProfile(result.user);
    },
    [loadMemberProfile]
  );

  const registerMember = useCallback(
    async (input: {
      displayName: string;
      email: string;
      password: string;
      phone?: string;
      preferredLanguage?: 'pt' | 'en';
    }) => {
      const cleanName = input.displayName.trim().slice(0, 120) || 'Membro';
      const cleanEmail = input.email.trim().slice(0, 160);
      const cleanPhone = (input.phone || '').trim().slice(0, 60);
      const preferredLanguage = input.preferredLanguage === 'en' ? 'en' : 'pt';

      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, input.password);
      await updateProfile(cred.user, { displayName: cleanName });
      await setDoc(doc(db, 'members', cred.user.uid), {
        uid: cred.user.uid,
        displayName: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        preferredLanguage,
        status: 'active',
        role: 'member',
        joinedAt: new Date().toISOString().slice(0, 10),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Non-fatal in dev
      }
      await loadMemberProfile(cred.user);
    },
    [loadMemberProfile]
  );

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.email) {
      throw new Error('Sessão inválida para alterar a palavra-passe.');
    }
    const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
    await reauthenticateWithCredential(currentUser, credential);
    await updatePassword(currentUser, newPassword);
  }, []);

  const updateAccountName = useCallback(
    async (displayName: string) => {
      const currentUser = auth.currentUser;
      if (!currentUser) return;
      const cleanName = displayName.trim().slice(0, 120);
      if (!cleanName) return;
      await updateProfile(currentUser, { displayName: cleanName });
      setUser(currentUser);
      setUserRevision((r) => r + 1);
      await loadMemberProfile(currentUser);
    },
    [loadMemberProfile]
  );

  const resendVerificationEmail = useCallback(async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  }, []);

  const refreshUserSession = useCallback(async () => {
    if (auth.currentUser) {
      await auth.currentUser.reload();
      const reloaded = auth.currentUser;
      setUser(reloaded);
      setUserRevision((r) => r + 1);
      await checkAdminRole(reloaded);
      await loadMemberProfile(reloaded);
    }
  }, [checkAdminRole, loadMemberProfile]);

  const refreshMemberProfile = useCallback(async () => {
    await loadMemberProfile(auth.currentUser);
  }, [loadMemberProfile]);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const hasPasswordProvider = Boolean(
    user?.providerData?.some((p) => p.providerId === 'password')
  );

  const isSuperAdmin = adminRole === 'super_admin';
  const isGeneralAdmin = adminRole === 'super_admin' || adminRole === 'admin';
  const isContentManager =
    adminRole === 'super_admin' ||
    adminRole === 'admin' ||
    adminRole === 'content_manager' ||
    adminRole === 'editor';
  const isFinancialAdmin =
    adminRole === 'super_admin' ||
    adminRole === 'admin' ||
    adminRole === 'financial_admin';
  const isAnyStaff = Boolean(adminRole);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin: isContentManager,
        isSuperAdmin,
        isGeneralAdmin,
        isContentManager,
        isFinancialAdmin,
        isAnyStaff,
        adminRole,
        checkingRole,
        memberProfile,
        hasPasswordProvider,
        signInWithGoogle,
        signInWithEmail,
        registerMember,
        resetPassword,
        changePassword,
        updateAccountName,
        resendVerificationEmail,
        refreshUserSession,
        refreshMemberProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de AuthProvider.');
  }
  return ctx;
}
