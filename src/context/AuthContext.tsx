import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, authPersistenceReady, BOOTSTRAPPED_ADMIN_EMAIL, db } from '../firebase';
import type { MemberProfile, MemberStatus, StaffRole } from '../types/church';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  isRootAdmin: boolean;
  isSuperAdmin: boolean;
  isGeneralAdmin: boolean;
  isContentManager: boolean;
  isFinancialAdmin: boolean;
  isAnyStaff: boolean;
  adminRole: StaffRole | null;
  checkingRole: boolean;
  claimsStatus: 'provisioned' | 'needs_iam' | null;
  memberProfile: MemberProfile | null;
  hasPasswordProvider: boolean;
  signInWithEmail: (email: string, password: string) => Promise<StaffRole | null>;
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
  refreshMemberProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function isValidStaffRole(raw: unknown): raw is StaffRole {
  return (
    raw === 'super_admin' ||
    raw === 'admin' ||
    raw === 'content_manager' ||
    raw === 'financial_admin' ||
    raw === 'editor'
  );
}

function getHigherRole(a: StaffRole | null, b: StaffRole | null): StaffRole | null {
  const rank: Record<StaffRole, number> = {
    editor: 1,
    content_manager: 2,
    financial_admin: 2,
    admin: 3,
    super_admin: 4,
  };
  if (!a) return b;
  if (!b) return a;
  return rank[a] >= rank[b] ? a : b;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [, setUserRevision] = useState(0);
  const [authReady, setAuthReady] = useState(false);
  const [adminRole, setAdminRole] = useState<StaffRole | null>(null);
  const [isRootAdmin, setIsRootAdmin] = useState(false);
  const [checkingRole, setCheckingRole] = useState(false);
  const [claimsStatus, setClaimsStatus] = useState<'provisioned' | 'needs_iam' | null>(null);
  const [memberProfile, setMemberProfile] = useState<MemberProfile | null>(null);
  const inFlightRoleCheckRef = useRef<{ uid: string; promise: Promise<StaffRole | null> } | null>(null);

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
        const hasPhotoField = Object.prototype.hasOwnProperty.call(data, 'photoURL');
        setMemberProfile({
          uid: snap.id,
          displayName: String(data.displayName || currentUser.displayName || currentUser.email || ''),
          email: String(data.email || currentUser.email || ''),
          phone: typeof data.phone === 'string' ? data.phone : '',
          photoURL: hasPhotoField ? String(data.photoURL || '') : currentUser.photoURL || '',
          photoPath: typeof data.photoPath === 'string' ? data.photoPath : '',
          photoUpdatedAt: typeof data.photoUpdatedAt === 'number' ? data.photoUpdatedAt : undefined,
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

  // Keep the signed-in member's profile (including profile photo) synced in real time
  useEffect(() => {
    if (!user?.uid) return;
    const ref = doc(db, 'members', user.uid);
    const unsubscribe = onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        const rawStatus = String(data.status || 'active');
        const status: MemberStatus =
          rawStatus === 'inactive' || rawStatus === 'pending' || rawStatus === 'suspended'
            ? rawStatus
            : 'active';
        const hasPhotoField = Object.prototype.hasOwnProperty.call(data, 'photoURL');
        setMemberProfile({
          uid: snap.id,
          displayName: String(data.displayName || user.displayName || user.email || ''),
          email: String(data.email || user.email || ''),
          phone: typeof data.phone === 'string' ? data.phone : '',
          photoURL: hasPhotoField ? String(data.photoURL || '') : user.photoURL || '',
          photoPath: typeof data.photoPath === 'string' ? data.photoPath : '',
          photoUpdatedAt: typeof data.photoUpdatedAt === 'number' ? data.photoUpdatedAt : undefined,
          preferredLanguage: data.preferredLanguage === 'en' ? 'en' : 'pt',
          status,
          role: 'member',
          joinedAt: typeof data.joinedAt === 'string' ? data.joinedAt : undefined,
        });
      },
      () => {
        // Non-fatal if Firestore service is unavailable
      }
    );
    return () => unsubscribe();
  }, [user?.uid, user?.displayName, user?.email, user?.photoURL]);

  const checkAdminRole = useCallback(async (currentUser: User | null): Promise<StaffRole | null> => {
    if (!currentUser) {
      setAdminRole(null);
      setIsRootAdmin(false);
      setClaimsStatus(null);
      setCheckingRole(false);
      return null;
    }

    if (inFlightRoleCheckRef.current && inFlightRoleCheckRef.current.uid === currentUser.uid) {
      return inFlightRoleCheckRef.current.promise;
    }

    setCheckingRole(true);
    const rolePromise = (async (): Promise<StaffRole | null> => {
      let resolvedRole: StaffRole | null = null;
      let resolvedRoot = false;
      try {
        // 1) Read verified Firebase ID token custom claims (authoritative, UID-bound)
        const tokenResult = await currentUser.getIdTokenResult();
        const claims = tokenResult.claims;
        if (claims.rootAdmin === true) {
          resolvedRoot = true;
          resolvedRole = getHigherRole(resolvedRole, 'super_admin');
        } else if (
          claims.superAdmin === true ||
          claims.role === 'super_admin' ||
          claims.role === 'superadmin'
        ) {
          resolvedRole = getHigherRole(resolvedRole, 'super_admin');
        } else if (isValidStaffRole(claims.role)) {
          resolvedRole = getHigherRole(resolvedRole, claims.role);
        }

        // 2) Verify identity and provision Root Admin custom claim through trusted backend endpoint
        try {
          const resp = await fetch('/api/auth/sync-role', {
            method: 'POST',
            headers: { Authorization: `Bearer ${tokenResult.token}` },
          });
          if (resp.ok) {
            const data = (await resp.json()) as {
              role?: unknown;
              isSuperAdmin?: boolean;
              isPrimarySuperAdmin?: boolean;
              claimsProvisioned?: boolean;
              claimsRequireIam?: boolean;
            };
            if (data.isPrimarySuperAdmin) {
              resolvedRoot = true;
              resolvedRole = getHigherRole(resolvedRole, 'super_admin');
            } else if (data.isSuperAdmin) {
              resolvedRole = getHigherRole(resolvedRole, 'super_admin');
            } else if (isValidStaffRole(data.role)) {
              resolvedRole = getHigherRole(resolvedRole, data.role);
            }
            if (data.claimsProvisioned) {
              setClaimsStatus('provisioned');
              // Refresh token if claims were just written so Firestore rules see them immediately
              if (
                data.isPrimarySuperAdmin &&
                !(claims.rootAdmin === true && claims.superAdmin === true && claims.role === 'super_admin')
              ) {
                await currentUser.getIdToken(true);
              }
            } else if (data.claimsRequireIam) {
              setClaimsStatus('needs_iam');
            }
          }
        } catch {
          // Backend sync is resilient; continue checking Firestore /admins/{uid}
        }

        // 3) Read Firestore staff role document (/admins/{uid}) — authoritative UID-bound record
        try {
          const snap = await getDoc(doc(db, 'admins', currentUser.uid));
          if (snap.exists()) {
            const data = snap.data();
            const raw = data?.role;
            if (isValidStaffRole(raw)) {
              resolvedRole = getHigherRole(resolvedRole, raw);
            } else {
              resolvedRole = getHigherRole(resolvedRole, 'editor');
            }
            if (
              raw === 'super_admin' &&
              typeof data?.email === 'string' &&
              data.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
            ) {
              resolvedRoot = true;
            }
          }
        } catch {
          // Non-fatal if Firestore is unavailable or rules deny
        }

        // 4) Last-resort fallback for verified primary Root Admin email when backend/Firestore are unreachable
        if (
          !resolvedRole &&
          currentUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
          currentUser.emailVerified
        ) {
          resolvedRole = 'super_admin';
          resolvedRoot = true;
        }

        setAdminRole(resolvedRole);
        setIsRootAdmin(resolvedRoot);
        return resolvedRole;
      } catch {
        setAdminRole(null);
        setIsRootAdmin(false);
        return null;
      } finally {
        if (inFlightRoleCheckRef.current?.uid === currentUser.uid) {
          inFlightRoleCheckRef.current = null;
        }
        setCheckingRole(false);
      }
    })();

    inFlightRoleCheckRef.current = { uid: currentUser.uid, promise: rolePromise };
    return rolePromise;
  }, []);

  // Initialize single onAuthStateChanged listener after persistence is configured
  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    // Safety timer prevents infinite loading in restricted mobile WebViews
    const readyFallbackTimer = window.setTimeout(() => {
      if (active) {
        setAuthReady(true);
      }
    }, 8_000);

    const initAuth = async () => {
      await authPersistenceReady;
      if (!active) return;

      unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
        if (!active) return;
        setUser(firebaseUser);
        if (firebaseUser) {
          setCheckingRole(true);
        } else {
          setAdminRole(null);
          setIsRootAdmin(false);
          setClaimsStatus(null);
          setCheckingRole(false);
        }
        window.clearTimeout(readyFallbackTimer);
        setAuthReady(true);
        void checkAdminRole(firebaseUser);
        void loadMemberProfile(firebaseUser);
      });
    };

    void initAuth();

    return () => {
      active = false;
      window.clearTimeout(readyFallbackTimer);
      if (unsubscribe) unsubscribe();
    };
  }, [checkAdminRole, loadMemberProfile]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<StaffRole | null> => {
      await authPersistenceReady;
      const result = await signInWithEmailAndPassword(auth, email.trim(), password);
      await loadMemberProfile(result.user);
      return checkAdminRole(result.user);
    },
    [checkAdminRole, loadMemberProfile]
  );

  const registerMember = useCallback(
    async (input: {
      displayName: string;
      email: string;
      password: string;
      phone?: string;
      preferredLanguage?: 'pt' | 'en';
    }) => {
      await authPersistenceReady;
      const cleanName = input.displayName.trim().slice(0, 120) || 'Membro';
      const cleanEmail = input.email.trim().slice(0, 160);
      const cleanPhone = (input.phone || '').trim().slice(0, 60);
      const preferredLanguage = input.preferredLanguage === 'en' ? 'en' : 'pt';

      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, input.password);
      await updateProfile(cred.user, { displayName: cleanName });
      try {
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
      } catch {
        // Keep authentication session valid if Firestore service is temporarily unavailable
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

  const refreshMemberProfile = useCallback(async () => {
    await loadMemberProfile(auth.currentUser);
  }, [loadMemberProfile]);

  const logout = useCallback(async () => {
    setAdminRole(null);
    setIsRootAdmin(false);
    setClaimsStatus(null);
    setMemberProfile(null);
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
        isRootAdmin,
        isSuperAdmin,
        isGeneralAdmin,
        isContentManager,
        isFinancialAdmin,
        isAnyStaff,
        adminRole,
        checkingRole,
        claimsStatus,
        memberProfile,
        hasPasswordProvider,
        signInWithEmail,
        registerMember,
        resetPassword,
        changePassword,
        updateAccountName,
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
