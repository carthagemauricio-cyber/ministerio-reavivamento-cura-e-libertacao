import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getRedirectResult,
  GoogleAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updatePassword,
  updateProfile,
  type AuthCredential,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, authPersistenceReady, BOOTSTRAPPED_ADMIN_EMAIL, db, googleProvider } from '../firebase';
import type { MemberProfile, MemberStatus, StaffRole } from '../types/church';
import { extractAuthErrorCode, isInIframe, isMobileBrowser } from '../utils/authErrors';

const RETURN_ROUTE_KEY = 'mrcl_auth_return_route';
const ALLOWED_RETURN_ROUTES = new Set(['/admin', '/area-dos-membros']);

export type AuthReturnRoute = '/admin' | '/area-dos-membros';

export interface GoogleSignInOptions {
  returnRoute?: AuthReturnRoute;
  forceRedirect?: boolean;
  preferredLanguage?: 'pt' | 'en';
}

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
  claimsStatus: 'provisioned' | 'needs_iam' | null;
  memberProfile: MemberProfile | null;
  hasPasswordProvider: boolean;
  redirectReturnRoute: AuthReturnRoute | null;
  redirectError: unknown | null;
  pendingLinkEmail: string | null;
  hasPendingGoogleLink: boolean;
  clearRedirectReturnRoute: () => void;
  clearRedirectError: () => void;
  clearPendingGoogleLink: () => void;
  signInWithGoogle: (options?: GoogleSignInOptions) => Promise<'popup' | 'redirect'>;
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
  refreshUserSession: () => Promise<{ emailVerified: boolean }>;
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

function storeReturnRoute(route?: AuthReturnRoute): void {
  if (!route || !ALLOWED_RETURN_ROUTES.has(route)) return;
  try {
    sessionStorage.setItem(RETURN_ROUTE_KEY, route);
  } catch {
    // Ignore storage restrictions
  }
}

function consumeReturnRoute(): AuthReturnRoute | null {
  try {
    const raw = sessionStorage.getItem(RETURN_ROUTE_KEY);
    if (raw) sessionStorage.removeItem(RETURN_ROUTE_KEY);
    if (raw && ALLOWED_RETURN_ROUTES.has(raw)) {
      return raw as AuthReturnRoute;
    }
  } catch {
    // Ignore storage restrictions
  }
  return null;
}

function clearStoredReturnRoute(): void {
  try {
    sessionStorage.removeItem(RETURN_ROUTE_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [, setUserRevision] = useState(0);
  const [authReady, setAuthReady] = useState(false);
  const [adminRole, setAdminRole] = useState<StaffRole | null>(null);
  const [checkingRole, setCheckingRole] = useState(false);
  const [claimsStatus, setClaimsStatus] = useState<'provisioned' | 'needs_iam' | null>(null);
  const [memberProfile, setMemberProfile] = useState<MemberProfile | null>(null);
  const [redirectReturnRoute, setRedirectReturnRoute] = useState<AuthReturnRoute | null>(null);
  const [redirectError, setRedirectError] = useState<unknown | null>(null);
  const [pendingLinkEmail, setPendingLinkEmail] = useState<string | null>(null);
  const pendingLinkCredentialRef = useRef<AuthCredential | null>(null);
  const googleAuthInFlightRef = useRef(false);
  const redirectCheckedRef = useRef(false);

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

  // Idempotent member profile creation: never overwrites existing member data or admin privileges
  const ensureGoogleMemberProfile = useCallback(
    async (currentUser: User, preferredLanguage: 'pt' | 'en' = 'pt') => {
      if (!currentUser.email) return;
      try {
        const ref = doc(db, 'members', currentUser.uid);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          await setDoc(ref, {
            uid: currentUser.uid,
            displayName: (
              currentUser.displayName ||
              currentUser.email.split('@')[0] ||
              'Membro'
            ).slice(0, 120),
            email: currentUser.email.slice(0, 160),
            phone: '',
            preferredLanguage: preferredLanguage === 'en' ? 'en' : 'pt',
            status: 'active',
            role: 'member',
            joinedAt: new Date().toISOString().slice(0, 10),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // Non-fatal if Firestore service is unavailable or user is entering /admin
      }
    },
    []
  );

  const checkAdminRole = useCallback(async (currentUser: User | null) => {
    if (!currentUser || !currentUser.emailVerified) {
      setAdminRole(null);
      setClaimsStatus(null);
      setCheckingRole(false);
      return;
    }

    setCheckingRole(true);
    let resolvedRole: StaffRole | null = null;
    try {
      // 1) Read verified ID token custom claims
      const tokenResult = await currentUser.getIdTokenResult();
      const claims = tokenResult.claims;
      if (claims.superAdmin === true || claims.role === 'super_admin') {
        resolvedRole = getHigherRole(resolvedRole, 'super_admin');
      } else if (isValidStaffRole(claims.role)) {
        resolvedRole = getHigherRole(resolvedRole, claims.role);
      }

      // 2) Verify identity and provision Super Admin custom claim through trusted backend endpoint
      try {
        const resp = await fetch('/api/auth/sync-role', {
          method: 'POST',
          headers: { Authorization: `Bearer ${tokenResult.token}` },
        });
        if (resp.ok) {
          const data = (await resp.json()) as {
            role?: unknown;
            isSuperAdmin?: boolean;
            claimsProvisioned?: boolean;
            claimsRequireIam?: boolean;
          };
          if (data.isSuperAdmin) {
            resolvedRole = getHigherRole(resolvedRole, 'super_admin');
          } else if (isValidStaffRole(data.role)) {
            resolvedRole = getHigherRole(resolvedRole, data.role);
          }
          if (data.claimsProvisioned) {
            setClaimsStatus('provisioned');
            // Refresh token if claims were just written so Firestore rules see them immediately
            if (data.isSuperAdmin && !(claims.superAdmin === true && claims.role === 'super_admin')) {
              await currentUser.getIdToken(true);
            }
          } else if (data.claimsRequireIam) {
            setClaimsStatus('needs_iam');
          }
        }
      } catch {
        // Backend sync is resilient; continue checking Firestore /admins/{uid}
      }

      // 3) Check designated primary Super Admin verified email only as fallback when backend is unreachable
      if (
        !resolvedRole &&
        currentUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
        currentUser.emailVerified
      ) {
        resolvedRole = 'super_admin';
      }

      // 4) Read Firestore staff role document (/admins/{uid}) — preserves all existing staff roles
      try {
        const snap = await getDoc(doc(db, 'admins', currentUser.uid));
        if (snap.exists()) {
          const raw = snap.data()?.role;
          if (isValidStaffRole(raw)) {
            resolvedRole = getHigherRole(resolvedRole, raw);
          } else {
            resolvedRole = getHigherRole(resolvedRole, 'editor');
          }
        }
      } catch {
        // Non-fatal if Firestore is unavailable or rules deny
      }

      setAdminRole(resolvedRole);
    } catch {
      setAdminRole(null);
    } finally {
      setCheckingRole(false);
    }
  }, []);

  // Process getRedirectResult ONCE after persistence initializes, and synchronize onAuthStateChanged
  useEffect(() => {
    let active = true;
    let redirectDone = false;
    let firstAuthEventDone = false;
    let unsubscribe: (() => void) | undefined;

    const finalizeReady = () => {
      if (active && redirectDone && firstAuthEventDone) {
        setAuthReady(true);
      }
    };

    const initAuth = async () => {
      await authPersistenceReady;
      if (!active) return;

      unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
        if (!active) return;
        setUser(firebaseUser);
        if (firebaseUser && firebaseUser.emailVerified) {
          setCheckingRole(true);
        } else {
          setAdminRole(null);
          setClaimsStatus(null);
          setCheckingRole(false);
        }
        firstAuthEventDone = true;
        void checkAdminRole(firebaseUser);
        void loadMemberProfile(firebaseUser);
        finalizeReady();
      });

      if (!redirectCheckedRef.current) {
        redirectCheckedRef.current = true;
        try {
          const result = await getRedirectResult(auth);
          if (active && result?.user) {
            const targetRoute = consumeReturnRoute();
            if (targetRoute) {
              setRedirectReturnRoute(targetRoute);
            }
            if (targetRoute !== '/admin') {
              await ensureGoogleMemberProfile(result.user);
              await loadMemberProfile(result.user);
            }
            void checkAdminRole(result.user);
          }
        } catch (err) {
          if (active) {
            clearStoredReturnRoute();
            const code = extractAuthErrorCode(err);
            if (code === 'auth/account-exists-with-different-credential') {
              const cred = GoogleAuthProvider.credentialFromError(err as Parameters<typeof GoogleAuthProvider.credentialFromError>[0]);
              const customEmail = (err as { customData?: { email?: string } })?.customData?.email;
              if (cred) {
                pendingLinkCredentialRef.current = cred;
                setPendingLinkEmail(customEmail || null);
              }
            }
            setRedirectError(err);
          }
        }
      }

      redirectDone = true;
      finalizeReady();
    };

    void initAuth();

    return () => {
      active = false;
      if (unsubscribe) unsubscribe();
    };
  }, [checkAdminRole, ensureGoogleMemberProfile, loadMemberProfile]);

  const signInWithGoogle = useCallback(
    async (options?: GoogleSignInOptions): Promise<'popup' | 'redirect'> => {
      if (googleAuthInFlightRef.current) {
        const dupErr = new Error('auth/cancelled-popup-request') as Error & { code: string };
        dupErr.code = 'auth/cancelled-popup-request';
        throw dupErr;
      }

      googleAuthInFlightRef.current = true;
      setRedirectError(null);
      const returnRoute = options?.returnRoute;
      const preferredLanguage = options?.preferredLanguage || 'pt';

      try {
        await authPersistenceReady;
        storeReturnRoute(returnRoute);

        // Explicit redirect requested (e.g. Android fallback button after popup blocked)
        if (options?.forceRedirect && !isInIframe()) {
          await signInWithRedirect(auth, googleProvider);
          return 'redirect';
        }

        try {
          const result = await signInWithPopup(auth, googleProvider);
          clearStoredReturnRoute();
          pendingLinkCredentialRef.current = null;
          setPendingLinkEmail(null);

          // Ensure non-destructive member profile creation only outside pure admin login check
          if (returnRoute !== '/admin') {
            await ensureGoogleMemberProfile(result.user, preferredLanguage);
            await loadMemberProfile(result.user);
          }
          await checkAdminRole(result.user);
          return 'popup';
        } catch (popupErr) {
          const code = extractAuthErrorCode(popupErr);

          // On standalone Android/mobile browsers, fall back automatically to signInWithRedirect if popup is blocked
          if (
            !isInIframe() &&
            isMobileBrowser() &&
            (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment')
          ) {
            await signInWithRedirect(auth, googleProvider);
            return 'redirect';
          }

          clearStoredReturnRoute();

          // Safely capture pending Google credential for explicit linking after password verification
          if (code === 'auth/account-exists-with-different-credential') {
            const cred = GoogleAuthProvider.credentialFromError(
              popupErr as Parameters<typeof GoogleAuthProvider.credentialFromError>[0]
            );
            const customEmail = (popupErr as { customData?: { email?: string } })?.customData?.email;
            if (cred) {
              pendingLinkCredentialRef.current = cred;
              setPendingLinkEmail(customEmail || null);
            }
          }

          throw popupErr;
        }
      } finally {
        googleAuthInFlightRef.current = false;
      }
    },
    [checkAdminRole, ensureGoogleMemberProfile, loadMemberProfile]
  );

  const linkPendingCredentialIfMatches = useCallback(async (signedInUser: User) => {
    const pending = pendingLinkCredentialRef.current;
    if (!pending) return;
    if (
      pendingLinkEmail &&
      signedInUser.email &&
      signedInUser.email.toLowerCase() !== pendingLinkEmail.toLowerCase()
    ) {
      return;
    }
    try {
      await linkWithCredential(signedInUser, pending);
    } finally {
      pendingLinkCredentialRef.current = null;
      setPendingLinkEmail(null);
    }
  }, [pendingLinkEmail]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      await authPersistenceReady;
      const result = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (pendingLinkCredentialRef.current) {
        try {
          await linkPendingCredentialIfMatches(result.user);
        } catch {
          // Account sign-in still succeeded; leave link error non-fatal if already linked
        }
      }
      await loadMemberProfile(result.user);
      await checkAdminRole(result.user);
    },
    [checkAdminRole, linkPendingCredentialIfMatches, loadMemberProfile]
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
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('Sessão expirada. Por favor, inicie sessão novamente.');
    }
    if (currentUser.emailVerified) {
      return;
    }
    await sendEmailVerification(currentUser);
  }, []);

  const refreshUserSession = useCallback(async (): Promise<{ emailVerified: boolean }> => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('Sessão expirada. Por favor, inicie sessão novamente.');
    }
    await currentUser.reload();
    const reloaded = auth.currentUser || currentUser;
    await reloaded.getIdToken(true);
    setUser(reloaded);
    setUserRevision((r) => r + 1);
    const verified = Boolean(reloaded.emailVerified);
    if (verified) {
      await checkAdminRole(reloaded);
    }
    await loadMemberProfile(reloaded);
    return { emailVerified: verified };
  }, [checkAdminRole, loadMemberProfile]);

  const refreshMemberProfile = useCallback(async () => {
    await loadMemberProfile(auth.currentUser);
  }, [loadMemberProfile]);

  const logout = useCallback(async () => {
    clearStoredReturnRoute();
    pendingLinkCredentialRef.current = null;
    setPendingLinkEmail(null);
    setAdminRole(null);
    setClaimsStatus(null);
    setMemberProfile(null);
    await signOut(auth);
  }, []);

  const clearRedirectReturnRoute = useCallback(() => setRedirectReturnRoute(null), []);
  const clearRedirectError = useCallback(() => setRedirectError(null), []);
  const clearPendingGoogleLink = useCallback(() => {
    pendingLinkCredentialRef.current = null;
    setPendingLinkEmail(null);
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
        claimsStatus,
        memberProfile,
        hasPasswordProvider,
        redirectReturnRoute,
        redirectError,
        pendingLinkEmail,
        hasPendingGoogleLink: Boolean(pendingLinkCredentialRef.current),
        clearRedirectReturnRoute,
        clearRedirectError,
        clearPendingGoogleLink,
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
