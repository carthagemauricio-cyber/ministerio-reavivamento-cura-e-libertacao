import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  GALLERY_CATEGORY_EN_MAP,
  INBOX_CATEGORY_EN_MAP,
  MESSAGE_STATUS_LABELS,
  TESTIMONIAL_CATEGORY_EN_MAP,
} from '../data/defaults';
import { FINANCE_CATEGORY_LABELS, UI_DICT, type AppLanguage } from '../i18n/translations';
import type { GalleryCategory, InboxCategory, MessageStatus } from '../types/church';

export type { AppLanguage };

const LANG_STORAGE_KEY = 'mrcl_lang';
const TX_CACHE_STORAGE_KEY = 'mrcl_tx_cache_v1';
const MAX_LOCAL_CACHE = 1200;

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  toggleLang: () => void;
  t: (key: string, fallback?: string) => string;
  getDynamicText: (text: string | undefined | null) => string;
  requestTranslation: (text: string | undefined | null) => void;
  isTranslating: boolean;
  cacheVersion: number;
  translateGalleryCategory: (category: GalleryCategory | string) => string;
  translateInboxCategory: (category: InboxCategory | string) => string;
  translateMessageStatus: (status: MessageStatus | string) => string;
  translateTestimonialCategory: (category: string) => string;
  translateFinanceCategory: (category: string) => string;
  translateRole: (role: string) => string;
  translateMemberStatus: (status: string) => string;
  formatDisplayDate: (isoOrText: string | undefined) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function makeCacheKey(targetLang: AppLanguage, text: string): string {
  return `${targetLang}::${text}`;
}

function loadLocalTxCache(): Map<string, string> {
  const map = new Map<string, string>();
  try {
    const raw = window.localStorage.getItem(TX_CACHE_STORAGE_KEY);
    if (!raw) return map;
    const parsed = JSON.parse(raw) as Record<string, string>;
    if (parsed && typeof parsed === 'object') {
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'string') map.set(k, v);
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return map;
}

function saveLocalTxCache(map: Map<string, string>): void {
  try {
    while (map.size > MAX_LOCAL_CACHE) {
      const first = map.keys().next().value;
      if (!first) break;
      map.delete(first);
    }
    const obj = Object.fromEntries(map.entries());
    window.localStorage.setItem(TX_CACHE_STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore quota errors
  }
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(() => {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      return saved === 'en' ? 'en' : 'pt';
    } catch {
      return 'pt';
    }
  });

  const cacheRef = useRef<Map<string, string>>(loadLocalTxCache());
  const pendingRef = useRef<Set<string>>(new Set());
  const inFlightRef = useRef<Set<string>>(new Set());
  const failedRef = useRef<Set<string>>(new Set());
  const timerRef = useRef<number | null>(null);
  const [cacheVersion, setCacheVersion] = useState(0);
  const [inFlightCount, setInFlightCount] = useState(0);

  useEffect(() => {
    document.documentElement.lang = lang === 'en' ? 'en' : 'pt-MZ';
  }, [lang]);

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
    failedRef.current.clear();
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === 'pt' ? 'en' : 'pt');
  }, [lang, setLang]);

  const flushBatch = useCallback(async (targetLang: AppLanguage) => {
    const queued = Array.from(pendingRef.current);
    pendingRef.current.clear();
    if (queued.length === 0) return;

    const batch = queued.slice(0, 35);
    const overflow = queued.slice(35);
    overflow.forEach((item) => pendingRef.current.add(item));

    batch.forEach((text) => inFlightRef.current.add(makeCacheKey(targetLang, text)));
    setInFlightCount((c) => c + 1);

    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texts: batch, targetLang }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          translations?: Record<string, string>;
          fallback?: boolean;
        };
        const translations = data.translations || {};
        let updated = false;
        for (const text of batch) {
          const translated = translations[text];
          const key = makeCacheKey(targetLang, text);
          if (typeof translated === 'string' && translated.trim().length > 0) {
            cacheRef.current.set(key, translated.trim());
            updated = true;
          } else {
            failedRef.current.add(key);
          }
        }
        if (updated) {
          saveLocalTxCache(cacheRef.current);
          setCacheVersion((v) => v + 1);
        }
      } else {
        batch.forEach((text) => failedRef.current.add(makeCacheKey(targetLang, text)));
      }
    } catch {
      batch.forEach((text) => failedRef.current.add(makeCacheKey(targetLang, text)));
    } finally {
      batch.forEach((text) => inFlightRef.current.delete(makeCacheKey(targetLang, text)));
      setInFlightCount((c) => Math.max(0, c - 1));
      if (pendingRef.current.size > 0) {
        timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          void flushBatch(targetLang);
        }, 180);
      }
    }
  }, []);

  const requestTranslation = useCallback(
    (rawText: string | undefined | null) => {
      if (lang !== 'en') return; // Source content is stored in Portuguese (PT-MZ)
      if (!rawText) return;
      const text = rawText.trim();
      if (text.length < 2 || text.length > 3500) return;
      // Skip pure URLs, emails, phone numbers, numbers/dates
      if (/^(https?:\/\/|\/|[\w.+-]+@[\w.-]+\.\w+$|[\d\s+\-():./,%]+$)/i.test(text)) return;

      const key = makeCacheKey(lang, text);
      if (
        cacheRef.current.has(key) ||
        inFlightRef.current.has(key) ||
        failedRef.current.has(key) ||
        pendingRef.current.has(text)
      ) {
        return;
      }

      pendingRef.current.add(text);
      if (timerRef.current === null) {
        timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          void flushBatch(lang);
        }, 140);
      }
    },
    [lang, flushBatch]
  );

  const getDynamicText = useCallback(
    (rawText: string | undefined | null): string => {
      if (!rawText) return '';
      if (lang !== 'en') return rawText;
      const trimmed = rawText.trim();
      if (!trimmed) return rawText;
      const hit = cacheRef.current.get(makeCacheKey('en', trimmed));
      return hit || rawText;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lang, cacheVersion]
  );

  const t = useCallback(
    (key: string, fallback?: string): string => {
      const entry = UI_DICT[key];
      if (!entry) return fallback ?? key;
      return lang === 'en' ? entry.en : entry.pt;
    },
    [lang]
  );

  const translateGalleryCategory = useCallback(
    (category: GalleryCategory | string) => {
      if (lang === 'en') return GALLERY_CATEGORY_EN_MAP[category as GalleryCategory] || category;
      return category;
    },
    [lang]
  );

  const translateInboxCategory = useCallback(
    (category: InboxCategory | string) => {
      if (lang === 'en') return INBOX_CATEGORY_EN_MAP[category] || category;
      return category;
    },
    [lang]
  );

  const translateMessageStatus = useCallback(
    (status: MessageStatus | string) => {
      const entry = MESSAGE_STATUS_LABELS[status];
      if (!entry) return status;
      return lang === 'en' ? entry.en : entry.pt;
    },
    [lang]
  );

  const translateTestimonialCategory = useCallback(
    (category: string) => {
      if (lang === 'en') return TESTIMONIAL_CATEGORY_EN_MAP[category] || category;
      return category;
    },
    [lang]
  );

  const translateFinanceCategory = useCallback(
    (category: string) => {
      const entry = FINANCE_CATEGORY_LABELS[category];
      if (!entry) return category;
      return lang === 'en' ? entry.en : entry.pt;
    },
    [lang]
  );

  const translateRole = useCallback(
    (role: string) => {
      const entry = UI_DICT[`role.${role}`];
      if (!entry) return role;
      return lang === 'en' ? entry.en : entry.pt;
    },
    [lang]
  );

  const translateMemberStatus = useCallback(
    (status: string) => {
      const entry = UI_DICT[`memberStatus.${status}`];
      if (!entry) return status;
      return lang === 'en' ? entry.en : entry.pt;
    },
    [lang]
  );

  const formatDisplayDate = useCallback(
    (isoOrText: string | undefined) => {
      if (!isoOrText) return '';
      const parsed = new Date(isoOrText);
      if (Number.isNaN(parsed.getTime())) return isoOrText;
      return parsed.toLocaleDateString(lang === 'en' ? 'en-GB' : 'pt-PT', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    },
    [lang]
  );

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        t,
        getDynamicText,
        requestTranslation,
        isTranslating: inFlightCount > 0,
        cacheVersion,
        translateGalleryCategory,
        translateInboxCategory,
        translateMessageStatus,
        translateTestimonialCategory,
        translateFinanceCategory,
        translateRole,
        translateMemberStatus,
        formatDisplayDate,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage deve ser utilizado dentro de LanguageProvider.');
  }
  return ctx;
}

export function useTranslatedText(text: string | undefined | null): string {
  const { lang, getDynamicText, requestTranslation } = useLanguage();
  useEffect(() => {
    if (lang === 'en' && text) {
      requestTranslation(text);
    }
  }, [lang, text, requestTranslation]);
  return getDynamicText(text);
}

/**
 * Renders database/user-submitted Portuguese text translated automatically
 * when the interface language is set to English, with instant fallback.
 */
export function Tx({ text, className }: { text: string | undefined | null; className?: string }) {
  const translated = useTranslatedText(text);
  if (!text) return null;
  if (className) return <span className={className}>{translated}</span>;
  return <>{translated}</>;
}
