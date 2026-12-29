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
import type {
  AdminPermissionMatrix,
  MemberProfile,
  MemberStatus,
  PermissionAction,
  PermissionModule,
  StaffRole,
} from '../types/church';
import { checkModulePermission, resolveEffectivePermissions } from '../utils/permissions';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  isRootAdmin: boolean;
  isSuperAdmin: boolean;
  isFullAdmin: boolean;
  isGeneralAdmin: boolean;
  isContentManager: boolean;
  isFinancialAdmin: boolean;
  isAnyStaff: boolean;
  isDeactivatedAdmin: boolean;
  adminRole: StaffRole | null;
  adminPermissions: AdminPermissionMatrix | null;
  hasModulePermission: (module: PermissionModule, action: PermissionAction) => boolean;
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
    raw === 'full_admin' ||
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
    full_admin: 4,
    super_admin: 5,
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
  const [adminPermissions, setAdminPermissions] = useState<AdminPermissionMatrix | null>(null);
  const [isDeactivatedAdmin, setIsDeactivatedAdmin] = useState(false);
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

  // Real-time listener on /admins/{uid} for instant permission sync & account deactivation across devices
  useEffect(() => {
    if (!user?.uid) return;
    const adminRef = doc(db, 'admins', user.uid);
    const unsubscribe = onSnapshot(
      adminRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        const emailLower = typeof data?.email === 'string' ? data.email.toLowerCase() : '';
        const isProtectedRoot =
          emailLower === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() ||
          user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

        if (!isProtectedRoot && data?.isActive === false) {
          setIsDeactivatedAdmin(true);
          setAdminRole(null);
          setAdminPermissions(null);
          setIsRootAdmin(false);
          return;
        }

        setIsDeactivatedAdmin(false);
        const rawRole = data?.role;
        const nextRole: StaffRole | null = isProtectedRoot
          ? 'super_admin'
          : isValidStaffRole(rawRole)
            ? rawRole
            : null;
        if (nextRole) {
          setAdminRole((prev) => (isProtectedRoot ? 'super_admin' : nextRole || prev));
          const customPerms =
            data?.permissions && typeof data.permissions === 'object'
              ? (data.permissions as AdminPermissionMatrix)
              : null;
          setAdminPermissions(resolveEffectivePermissions(nextRole, customPerms, isProtectedRoot));
        }
        if (isProtectedRoot && rawRole === 'super_admin') {
          setIsRootAdmin(true);
        }
      },
      () => {
        // Non-fatal for regular members without an admin document
      }
    );
    return () => unsubscribe();
  }, [user?.uid, user?.email]);

  const checkAdminRole = useCallback(async (currentUser: User | null): Promise<StaffRole | null> => {
    if (!currentUser) {
      setAdminRole(null);
      setAdminPermissions(null);
      setIsDeactivatedAdmin(false);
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
        let docDeactivated = false;
        let docCustomPerms: AdminPermissionMatrix | null = null;
        let docRole: StaffRole | null = null;
        try {
          const snap = await getDoc(doc(db, 'admins', currentUser.uid));
          if (snap.exists()) {
            const data = snap.data();
            const isProtectedRootDoc =
              typeof data?.email === 'string' &&
              data.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
            if (!isProtectedRootDoc && data?.isActive === false) {
              docDeactivated = true;
            } else {
              const raw = data?.role;
              if (isValidStaffRole(raw)) {
                docRole = raw;
                resolvedRole = getHigherRole(resolvedRole, raw);
              } else {
                docRole = 'editor';
                resolvedRole = getHigherRole(resolvedRole, 'editor');
              }
              if (data?.permissions && typeof data.permissions === 'object') {
                docCustomPerms = data.permissions as AdminPermissionMatrix;
              }
              if (raw === 'super_admin' && isProtectedRootDoc) {
                resolvedRoot = true;
              }
            }
          }
        } catch {
          // Non-fatal if Firestore is unavailable or rules deny
        }

        if (docDeactivated && !resolvedRoot) {
          setIsDeactivatedAdmin(true);
          setAdminRole(null);
          setAdminPermissions(null);
          setIsRootAdmin(false);
          return null;
        }
        setIsDeactivatedAdmin(false);

        // 4) Last-resort fallback for verified primary Root Admin email when backend/Firestore are unreachable
        if (
          !resolvedRole &&
          currentUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
          currentUser.emailVerified
        ) {
          resolvedRole = 'super_admin';
          resolvedRoot = true;
        }

        const effectiveRole = resolvedRoot ? 'super_admin' : docRole || resolvedRole;
        setAdminRole(effectiveRole);
        setIsRootAdmin(resolvedRoot);
        setAdminPermissions(
          effectiveRole
            ? resolveEffectivePermissions(effectiveRole, docCustomPerms, resolvedRoot)
            : null
        );
        return effectiveRole;
      } catch {
        setAdminRole(null);
        setAdminPermissions(null);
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
    setAdminPermissions(null);
    setIsDeactivatedAdmin(false);
    setIsRootAdmin(false);
    setClaimsStatus(null);
    setMemberProfile(null);
    await signOut(auth);
  }, []);

  const hasPasswordProvider = Boolean(
    user?.providerData?.some((p) => p.providerId === 'password')
  );

  const hasModulePermission = useCallback(
    (module: PermissionModule, action: PermissionAction): boolean => {
      if (isDeactivatedAdmin) return false;
      return checkModulePermission(
        adminRole,
        adminPermissions,
        module,
        action,
        isRootAdmin,
        !isDeactivatedAdmin
      );
    },
    [adminRole, adminPermissions, isRootAdmin, isDeactivatedAdmin]
  );

  const isSuperAdmin = !isDeactivatedAdmin && (isRootAdmin || adminRole === 'super_admin');
  const isFullAdmin =
    !isDeactivatedAdmin && (isSuperAdmin || adminRole === 'full_admin');
  const isGeneralAdmin =
    !isDeactivatedAdmin &&
    (isSuperAdmin ||
      isFullAdmin ||
      adminRole === 'admin' ||
      hasModulePermission('members', 'view'));
  const isContentManager =
    !isDeactivatedAdmin &&
    (isSuperAdmin ||
      isFullAdmin ||
      hasModulePermission('content', 'view') ||
      hasModulePermission('prayers', 'view') ||
      hasModulePermission('messages', 'view') ||
      hasModulePermission('testimonials', 'view'));
  const isFinancialAdmin =
    !isDeactivatedAdmin &&
    (isSuperAdmin || isFullAdmin || hasModulePermission('finance', 'view'));
  const isAnyStaff = Boolean(!isDeactivatedAdmin && adminRole);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin: isContentManager,
        isRootAdmin,
        isSuperAdmin,
        isFullAdmin,
        isGeneralAdmin,
        isContentManager,
        isFinancialAdmin,
        isAnyStaff,
        isDeactivatedAdmin,
        adminRole,
        adminPermissions,
        hasModulePermission,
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
