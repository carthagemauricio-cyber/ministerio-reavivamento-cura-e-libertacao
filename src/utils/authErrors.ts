export interface MappedAuthError {
  code: string;
  message: string;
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

export function mapFirebaseAuthError(err: unknown, lang: 'pt' | 'en'): MappedAuthError {
  const code = extractAuthErrorCode(err);
  const en = lang === 'en';
  const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';

  switch (code) {
    case 'auth/unauthorized-domain':
      return {
        code,
        message: en
          ? `The domain${currentHost ? ` "${currentHost}"` : ''} is not authorized in Firebase Authentication. Add it under Authorized Domains in the Firebase Console.`
          : `O domínio${currentHost ? ` "${currentHost}"` : ''} não está autorizado no Firebase Authentication. Adicione-o em Domínios Autorizados na Consola Firebase.`,
        isAccountConflict: false,
        isConfigIssue: true,
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        message: en
          ? 'Email and password sign-in is disabled in Firebase Authentication. Enable it in the Firebase Console.'
          : 'O início de sessão com e-mail e palavra-passe está desactivado no Firebase Authentication. Active-o na Consola Firebase.',
        isAccountConflict: false,
        isConfigIssue: true,
      };
    case 'auth/account-exists-with-different-credential':
      return {
        code,
        message: en
          ? 'An account with this email already exists. Use "Forgot password?" to set a password and sign in with email and password.'
          : 'Já existe uma conta registada com este e-mail. Utilize "Esqueceu a palavra-passe?" para definir uma palavra-passe e entrar com e-mail e palavra-passe.',
        isAccountConflict: true,
        isConfigIssue: false,
      };
    case 'auth/network-request-failed':
      return {
        code,
        message: en
          ? 'Network error while connecting to authentication. Check your internet connection and retry.'
          : 'Erro de rede ao comunicar com o serviço de autenticação. Verifique a sua ligação à internet e tente novamente.',
        isAccountConflict: false,
        isConfigIssue: false,
      };
    case 'auth/web-storage-unsupported':
      return {
        code,
        message: en
          ? 'Browser storage is blocked. Enable cookies/storage and try again.'
          : 'O armazenamento do navegador está bloqueado. Active os cookies e tente novamente.',
        isAccountConflict: false,
        isConfigIssue: false,
      };
    case 'auth/user-disabled':
      return {
        code,
        message: en
          ? 'This account has been disabled. Contact the ministry administration.'
          : 'Esta conta encontra-se desactivada. Contacte a administração do ministério.',
        isAccountConflict: false,
        isConfigIssue: false,
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        code,
        message: en
          ? 'Invalid email or password. If your account previously used another sign-in method, click "Forgot password?" to set a password.'
          : 'E-mail ou palavra-passe incorrectos. Se a sua conta foi criada anteriormente sem palavra-passe, clique em "Esqueceu a palavra-passe?" para definir uma.',
        isAccountConflict: false,
        isConfigIssue: false,
      };
    case 'auth/email-already-in-use':
      return {
        code,
        message: en
          ? 'An account with this email already exists. Sign in or use "Forgot password?" to set or reset your password.'
          : 'Já existe uma conta registada com este e-mail. Inicie sessão ou utilize "Esqueceu a palavra-passe?" para definir ou recuperar a sua palavra-passe.',
        isAccountConflict: true,
        isConfigIssue: false,
      };
    case 'auth/weak-password':
      return {
        code,
        message: en
          ? 'Your password must be at least 6 characters long.'
          : 'A palavra-passe deve ter pelo menos 6 caracteres.',
        isAccountConflict: false,
        isConfigIssue: false,
      };
    case 'auth/invalid-email':
      return {
        code,
        message: en
          ? 'Please provide a valid email address.'
          : 'Por favor, indique um endereço de e-mail válido.',
        isAccountConflict: false,
        isConfigIssue: false,
      };
    case 'auth/too-many-requests':
      return {
        code,
        message: en
          ? 'Too many attempts. Please wait a few moments before trying again.'
          : 'Demasiadas tentativas. Aguarde alguns instantes e tente novamente.',
        isAccountConflict: false,
        isConfigIssue: false,
      };
    case 'auth/missing-password':
      return {
        code,
        message: en
          ? 'Please enter your password.'
          : 'Por favor, introduza a sua palavra-passe.',
        isAccountConflict: false,
        isConfigIssue: false,
      };
    case 'auth/requires-recent-login':
      return {
        code,
        message: en
          ? 'For security, please sign in again before changing your password.'
          : 'Por segurança, inicie sessão novamente antes de alterar a palavra-passe.',
        isAccountConflict: false,
        isConfigIssue: false,
      };
    default:
      return {
        code,
        message: en
          ? 'Could not complete authentication. Please try again.'
          : 'Não foi possível concluir a autenticação. Tente novamente.',
        isAccountConflict: false,
        isConfigIssue: false,
      };
  }
}
