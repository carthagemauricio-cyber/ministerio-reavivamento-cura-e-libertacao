import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type AppRoute =
  | '/'
  | '/area-dos-membros'
  | '/admin'
  | '/privacidade';

export type MemberPortalTab =
  | 'inicio'
  | 'sobre'
  | 'avisos'
  | 'pregacoes'
  | 'eventos'
  | 'biblioteca'
  | 'galeria'
  | 'transparencia'
  | 'oracao'
  | 'assistencia'
  | 'contacto'
  | 'testemunho'
  | 'conversas'
  | 'perfil';

const LEGACY_TO_MEMBER_TAB: Record<string, MemberPortalTab> = {
  '/sobre-nos': 'sobre',
  '/nossa-historia': 'sobre',
  '/ministerio': 'sobre',
  '/cultos-e-eventos': 'eventos',
  '/pregacoes': 'pregacoes',
  '/biblioteca-digital': 'biblioteca',
  '/galeria': 'galeria',
  '/testemunhos': 'testemunho',
  '/pedido-de-oracao': 'oracao',
  '/contactos': 'contacto',
};

const ROUTE_SEO: Record<AppRoute, { title: string; description: string }> = {
  '/': {
    title: 'Ministério Reavivamento, Cura e Libertação',
    description:
      'Plataforma digital oficial do Ministério Reavivamento, Cura e Libertação. Acesso para membros e administração.',
  },
  '/area-dos-membros': {
    title: 'Área dos Membros – Ministério Reavivamento, Cura e Libertação',
    description:
      'Portal dos membros com avisos, eventos, pregações, biblioteca digital, galeria, oração e acompanhamento pastoral.',
  },
  '/admin': {
    title: 'Painel Administrativo – Ministério Reavivamento, Cura e Libertação',
    description: 'Área de gestão segura para administradores autorizados do ministério.',
  },
  '/privacidade': {
    title: 'Política de Privacidade – Ministério Reavivamento, Cura e Libertação',
    description:
      'Política de privacidade e protecção de dados do Ministério Reavivamento, Cura e Libertação.',
  },
};

function resolveLocation(pathname: string): { route: AppRoute; tab: MemberPortalTab | null } {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean in ROUTE_SEO) {
    return { route: clean as AppRoute, tab: null };
  }
  if (clean in LEGACY_TO_MEMBER_TAB) {
    return { route: '/area-dos-membros', tab: LEGACY_TO_MEMBER_TAB[clean] };
  }
  return { route: '/', tab: null };
}

interface RouterContextValue {
  route: AppRoute;
  memberTabIntent: MemberPortalTab | null;
  clearMemberTabIntent: () => void;
  navigate: (to: string) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

export function RouterProvider({ children }: { children: React.ReactNode }) {
  const initial = resolveLocation(window.location.pathname);
  const [route, setRoute] = useState<AppRoute>(initial.route);
  const [memberTabIntent, setMemberTabIntent] = useState<MemberPortalTab | null>(initial.tab);

  useEffect(() => {
    const onPopState = () => {
      const next = resolveLocation(window.location.pathname);
      setRoute(next.route);
      if (next.tab) setMemberTabIntent(next.tab);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const meta = ROUTE_SEO[route] || ROUTE_SEO['/'];
    document.title = meta.title;
    const descTag = document.querySelector('meta[name="description"]');
    if (descTag) {
      descTag.setAttribute('content', meta.description);
    }
  }, [route]);

  const clearMemberTabIntent = useCallback(() => {
    setMemberTabIntent(null);
  }, []);

  const navigate = useCallback((to: string) => {
    const next = resolveLocation(to);
    if (window.location.pathname !== next.route) {
      window.history.pushState({}, '', next.route);
    }
    setRoute(next.route);
    setMemberTabIntent(next.tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <RouterContext.Provider value={{ route, memberTabIntent, clearMemberTabIntent, navigate }}>
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouter deve ser utilizado dentro de RouterProvider.');
  return ctx;
}
