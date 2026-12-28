export interface MappedAuthError {
  code: string;
  message: string;
  shouldOfferRedirectFallback: boolean;
  isCancellation: boolean;
  isAccountConflict: boolean;
  isConfigIssue: boolean;
}

export function extractAuthErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const match = msg.match(/\b(auth\/[a-z0-9-]+)\b/i);
  return match ? match[1].toLowerCase() : '';
}

export function isMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '');
}

export function isInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function mapFirebaseAuthError(err: unknown, lang: 'pt' | 'en'): MappedAuthError {
  const code = extractAuthErrorCode(err);
  const en = lang === 'en';

  switch (code) {
    case 'auth/unauthorized-domain':
      return {
        code,
        message: en
          ? 'This domain is not authorized in Firebase Authentication. Add this app domain under Authorized Domains in the Firebase Console.'
          : 'Este domínio ainda não está autorizado no Firebase Authentication. Adicione o domínio desta aplicação em Domínios Autorizados na Consola Firebase.',
        shouldOfferRedirectFallback: false,
        isCancellation: false,
        isAccountConflict: false,
        isConfigIssue: true,
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        message: en
          ? 'Google Sign-In or this login method is disabled in Firebase Authentication. Enable it in the Firebase Console.'
          : 'O início de sessão com Google (ou este método) está desactivado no Firebase Authentication. Active-o na Consola Firebase.',
        shouldOfferRedirectFallback: false,
        isCancellation: false,
        isAccountConflict: false,
        isConfigIssue: true,
      };
    case 'auth/popup-blocked':
      return {
        code,
        message: en
          ? 'The browser blocked the Google sign-in popup. Allow pop-ups or continue using redirect sign-in.'
          : 'O navegador bloqueou a janela de início de sessão do Google. Permita janelas pop-up ou use o redireccionamento.',
        shouldOfferRedirectFallback: true,
        isCancellation: false,
        isAccountConflict: false,
        isConfigIssue: false,
      };
    case 'auth/operation-not-supported-in-this-environment':
      return {
        code,
        message: en
          ? 'This browser does not support pop-up sign-in. Please use redirect sign-in or open in Chrome.'
          : 'Este navegador não suporta janelas pop-up para autenticação. Utilize o redireccionamento ou abra no Google Chrome.',
        shouldOfferRedirectFallback: true,
        isCancellation: false,
        isAccountConflict: false,
        isConfigIssue: false,
      };
    case 'auth/popup-closed-by-user':
      return {
        code,
        message: en
          ? 'The Google sign-in window was closed before finishing. Click again to retry.'
          : 'A janela de início de sessão com Google foi fechada antes de concluir. Clique novamente para tentar.',
        shouldOfferRedirectFallback: false,
        isCancellation: true,
        isAccountConflict: false,
        isConfigIssue: false,
      };
    case 'auth/cancelled-popup-request':
    case 'auth/redirect-cancelled-by-user':
      return {
        code,
        message: en
          ? 'The sign-in request was cancelled. Please try again.'
          : 'O pedido de autenticação foi cancelado. Tente novamente.',
        shouldOfferRedirectFallback: false,
        isCancellation: true,
        isAccountConflict: false,
        isConfigIssue: false,
      };
    case 'auth/account-exists-with-different-credential':
      return {
        code,
        message: en
          ? 'An account with this email already exists with a different sign-in method (such as email and password). Sign in with your password to link your Google account safely.'
          : 'Já existe uma conta com este e-mail usando outro método (como e-mail e palavra-passe). Inicie sessão com a sua palavra-passe para associar a sua conta Google com segurança.',
        shouldOfferRedirectFallback: false,
        isCancellation: false,
        isAccountConflict: true,
        isConfigIssue: false,
      };
    case 'auth/credential-already-in-use':
      return {
        code,
        message: en
          ? 'This Google credential is already linked to another account.'
          : 'Esta credencial Google já está associada a outra conta.',
        shouldOfferRedirectFallback: false,
        isCancellation: false,
        isAccountConflict: true,
        isConfigIssue: false,
      };
    case 'auth/network-request-failed':
      return {
        code,
        message: en
          ? 'Network error while connecting to Google Authentication. Check your internet connection and retry.'
          : 'Erro de rede ao comunicar com a autenticação Google. Verifique a sua ligação à internet e tente novamente.',
        shouldOfferRedirectFallback: false,
        isCancellation: false,
        isAccountConflict: false,
        isConfigIssue: false,
      };
    case 'auth/web-storage-unsupported':
      return {
        code,
        message: en
          ? 'Browser storage is disabled or blocked. Enable cookies/storage or open this page directly in Chrome.'
          : 'O armazenamento do navegador está bloqueado. Active os cookies ou abra esta página directamente no Google Chrome.',
        shouldOfferRedirectFallback: false,
        isCancellation: false,
        isAccountConflict: false,
        isConfigIssue: false,
      };
    case 'auth/user-disabled':
      return {
        code,
        message: en
          ? 'This account has been disabled. Contact the ministry administration.'
          : 'Esta conta encontra-se desactivada. Contacte a administração do ministério.',
        shouldOfferRedirectFallback: false,
        isCancellation: false,
        isAccountConflict: false,
        isConfigIssue: false,
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        code,
        message: en
          ? 'Invalid email or password. Please verify your details and try again.'
          : 'E-mail ou palavra-passe incorrectos. Verifique os seus dados e tente novamente.',
        shouldOfferRedirectFallback: false,
        isCancellation: false,
        isAccountConflict: false,
        isConfigIssue: false,
      };
    case 'auth/email-already-in-use':
      return {
        code,
        message: en
          ? 'An account with this email already exists. Please sign in instead.'
          : 'Já existe uma conta registada com este e-mail. Por favor, inicie sessão.',
        shouldOfferRedirectFallback: false,
        isCancellation: false,
        isAccountConflict: true,
        isConfigIssue: false,
      };
    case 'auth/weak-password':
      return {
        code,
        message: en
          ? 'Your password must be at least 6 characters long.'
          : 'A palavra-passe deve ter pelo menos 6 caracteres.',
        shouldOfferRedirectFallback: false,
        isCancellation: false,
        isAccountConflict: false,
        isConfigIssue: false,
      };
    case 'auth/invalid-email':
      return {
        code,
        message: en
          ? 'Please provide a valid email address.'
          : 'Por favor, indique um endereço de e-mail válido.',
        shouldOfferRedirectFallback: false,
        isCancellation: false,
        isAccountConflict: false,
        isConfigIssue: false,
      };
    case 'auth/too-many-requests':
      return {
        code,
        message: en
          ? 'Too many attempts. Please wait a few moments before trying again.'
          : 'Demasiadas tentativas. Aguarde alguns instantes e tente novamente.',
        shouldOfferRedirectFallback: false,
        isCancellation: false,
        isAccountConflict: false,
        isConfigIssue: false,
      };
    default:
      return {
        code,
        message: en
          ? 'Could not complete authentication. Please try again.'
          : 'Não foi possível concluir a autenticação. Tente novamente.',
        shouldOfferRedirectFallback: false,
        isCancellation: false,
        isAccountConflict: false,
        isConfigIssue: false,
      };
  }
}
