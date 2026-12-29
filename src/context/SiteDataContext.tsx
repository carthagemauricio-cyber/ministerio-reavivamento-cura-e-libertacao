import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  DEFAULT_SITE_SETTINGS,
  PLACEHOLDER_EVENTS,
  PLACEHOLDER_HISTORY_MILESTONES,
  PLACEHOLDER_MINISTRIES,
  PLACEHOLDER_SERMONS,
  PLACEHOLDER_TESTIMONIALS,
} from '../data/defaults';
import { formatTimestamp } from '../services/firestoreService';
import { useAuth } from './AuthContext';
import type {
  Announcement,
  ChurchEvent,
  FinanceSummary,
  GalleryAlbum,
  GalleryItem,
  HistoryMilestone,
  LibraryDocument,
  Ministry,
  Sermon,
  SiteSettings,
  Testimonial,
} from '../types/church';

interface SiteDataContextValue {
  settings: SiteSettings;
  historyMilestones: HistoryMilestone[];
  ministries: Ministry[];
  events: ChurchEvent[];
  sermons: Sermon[];
  announcements: Announcement[];
  libraryDocs: LibraryDocument[];
  galleryItems: GalleryItem[];
  galleryAlbums: GalleryAlbum[];
  testimonials: Testimonial[];
  financeSummaries: FinanceSummary[];
  loading: boolean;
  isOnline: boolean;
  syncError: string | null;
  refreshSiteData: () => Promise<void>;
  refreshGallery: () => Promise<void>;
  refreshLibrary: () => Promise<void>;
  refreshAnnouncements: () => Promise<void>;
}

const SiteDataContext = createContext<SiteDataContextValue | null>(null);

export function SiteDataProvider({ children }: { children: React.ReactNode }) {
  const { user, isContentManager, isFinancialAdmin } = useAuth();
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [historyMilestones, setHistoryMilestones] = useState<HistoryMilestone[]>(PLACEHOLDER_HISTORY_MILESTONES);
  const [ministries, setMinistries] = useState<Ministry[]>(PLACEHOLDER_MINISTRIES);
  const [events, setEvents] = useState<ChurchEvent[]>(PLACEHOLDER_EVENTS);
  const [sermons, setSermons] = useState<Sermon[]>(PLACEHOLDER_SERMONS);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [libraryDocs, setLibraryDocs] = useState<LibraryDocument[]>([]);
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);
  const [galleryAlbums, setGalleryAlbums] = useState<GalleryAlbum[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>(PLACEHOLDER_TESTIMONIALS);
  const [financeSummaries, setFinanceSummaries] = useState<FinanceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const [resubKey, setResubKey] = useState(0);

  // Track connectivity and automatically recover Firestore listeners when internet returns
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setSyncError(null);
      setResubKey((k) => k + 1);
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Public real-time listeners (always active)
  useEffect(() => {
    const unsubs: Unsubscribe[] = [];
    let resolved = false;
    const markReady = () => {
      if (!resolved) {
        resolved = true;
        setLoading(false);
      }
    };

    let serviceWarned = false;
    const handleErr = (label: string) => (err: unknown) => {
      const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
      if (
        msg.includes('permission denied on the service') ||
        msg.includes('client is offline') ||
        msg.includes('does not exist') ||
        msg.includes('not-found')
      ) {
        if (!serviceWarned) {
          serviceWarned = true;
          console.warn(
            'Sincronização Firestore indisponível: confirme que a API Cloud Firestore e a base de dados (default) estão activas no projecto Firebase.'
          );
        }
        setSyncError('Base de dados temporariamente indisponível.');
      } else {
        console.warn(`Aviso de sincronização (${label}):`, err);
        setSyncError('Alguns dados poderão estar temporariamente desactualizados.');
      }
      markReady();
    };

    unsubs.push(
      onSnapshot(
        doc(db, 'site_settings', 'main'),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data();
            setSettings({
              ...DEFAULT_SITE_SETTINGS,
              ...(data as Omit<SiteSettings, 'id' | 'updatedAt'>),
              id: snap.id,
              updatedAt: formatTimestamp(data.updatedAt),
            });
          }
          if (!snap.metadata.fromCache) {
            setSyncError(null);
          }
          markReady();
        },
        handleErr('site_settings')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'history_milestones'), limit(100)),
        (snap) => {
          if (snap.docs.length > 0) {
            const rows = snap.docs.map((d) => {
              const data = d.data();
              return {
                ...(data as Omit<HistoryMilestone, 'id' | 'createdAt' | 'updatedAt'>),
                id: d.id,
                createdAt: formatTimestamp(data.createdAt),
                updatedAt: formatTimestamp(data.updatedAt),
              };
            });
            rows.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
            setHistoryMilestones(rows);
          } else {
            setHistoryMilestones(PLACEHOLDER_HISTORY_MILESTONES);
          }
        },
        handleErr('history_milestones')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'ministries'), limit(100)),
        (snap) => {
          if (snap.docs.length > 0) {
            const rows = snap.docs.map((d) => {
              const data = d.data();
              return {
                ...(data as Omit<Ministry, 'id' | 'createdAt' | 'updatedAt'>),
                id: d.id,
                createdAt: formatTimestamp(data.createdAt),
                updatedAt: formatTimestamp(data.updatedAt),
              };
            });
            rows.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
            setMinistries(rows);
          } else {
            setMinistries(PLACEHOLDER_MINISTRIES);
          }
        },
        handleErr('ministries')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'events'), limit(100)),
        (snap) => {
          if (snap.docs.length > 0) {
            const rows = snap.docs.map((d) => {
              const data = d.data();
              return {
                ...(data as Omit<ChurchEvent, 'id' | 'createdAt' | 'updatedAt'>),
                id: d.id,
                createdAt: formatTimestamp(data.createdAt),
                updatedAt: formatTimestamp(data.updatedAt),
              };
            });
            rows.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
            setEvents(rows);
          } else {
            setEvents(PLACEHOLDER_EVENTS);
          }
        },
        handleErr('events')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'sermons'), limit(100)),
        (snap) => {
          if (snap.docs.length > 0) {
            const rows = snap.docs.map((d) => {
              const data = d.data();
              return {
                ...(data as Omit<Sermon, 'id' | 'createdAt' | 'updatedAt'>),
                id: d.id,
                createdAt: formatTimestamp(data.createdAt),
                updatedAt: formatTimestamp(data.updatedAt),
              };
            });
            rows.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
            setSermons(rows);
          } else {
            setSermons(PLACEHOLDER_SERMONS);
          }
        },
        handleErr('sermons')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'testimonials'), where('status', '==', 'approved'), limit(100)),
        (snap) => {
          if (snap.docs.length > 0) {
            const rows = snap.docs.map((d) => {
              const data = d.data();
              return {
                ...(data as Omit<Testimonial, 'id' | 'createdAt' | 'updatedAt'>),
                id: d.id,
                createdAt: formatTimestamp(data.createdAt),
                updatedAt: formatTimestamp(data.updatedAt),
              };
            });
            rows.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
            setTestimonials(rows);
          } else {
            setTestimonials(PLACEHOLDER_TESTIMONIALS);
          }
        },
        handleErr('testimonials')
      )
    );

    setSyncError(null);
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [resubKey]);

  // Audience-scoped real-time listeners (public vs member vs content_manager)
  useEffect(() => {
    const unsubs: Unsubscribe[] = [];
    const signedIn = Boolean(user);

    let scopedServiceWarned = false;
    const handleErr = (label: string) => (err: unknown) => {
      const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
      if (
        msg.includes('permission denied on the service') ||
        msg.includes('client is offline') ||
        msg.includes('does not exist') ||
        msg.includes('not-found')
      ) {
        if (!scopedServiceWarned) {
          scopedServiceWarned = true;
          console.warn(
            'Sincronização Firestore (área protegida) indisponível: verifique a API Cloud Firestore no projecto Firebase.'
          );
        }
        return;
      }
      console.warn(`Aviso de sincronização (${label}):`, err);
    };

    // Announcements
    const annQ = isContentManager
      ? query(collection(db, 'announcements'), where('status', '==', 'published'), limit(150))
      : signedIn
        ? query(collection(db, 'announcements'), where('status', '==', 'published'), limit(150))
        : query(
            collection(db, 'announcements'),
            where('status', '==', 'published'),
            where('audience', '==', 'all'),
            limit(100)
          );

    unsubs.push(
      onSnapshot(
        annQ,
        (snap) => {
          const rows = snap.docs.map((d) => {
            const data = d.data();
            return {
              ...(data as Omit<Announcement, 'id' | 'createdAt' | 'updatedAt'>),
              id: d.id,
              createdAt: formatTimestamp(data.createdAt),
              updatedAt: formatTimestamp(data.updatedAt),
            };
          });
          rows.sort((a, b) => {
            if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
            return (b.createdAt || '').localeCompare(a.createdAt || '');
          });
          setAnnouncements(rows);
        },
        handleErr('announcements')
      )
    );

    // Library documents
    const libQ = signedIn
      ? query(collection(db, 'library_documents'), where('visibility', 'in', ['public', 'members']), limit(200))
      : query(collection(db, 'library_documents'), where('visibility', '==', 'public'), limit(200));

    unsubs.push(
      onSnapshot(
        libQ,
        (snap) => {
          const rows = snap.docs.map((d) => {
            const data = d.data();
            return {
              ...(data as Omit<LibraryDocument, 'id' | 'createdAt' | 'updatedAt'>),
              id: d.id,
              createdAt: formatTimestamp(data.createdAt),
              updatedAt: formatTimestamp(data.updatedAt),
            };
          });
          rows.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setLibraryDocs(rows);
        },
        handleErr('library_documents')
      )
    );

    // Gallery albums
    const albumQ = signedIn
      ? query(collection(db, 'gallery_albums'), where('visibility', 'in', ['public', 'members']), limit(100))
      : query(collection(db, 'gallery_albums'), where('visibility', '==', 'public'), limit(100));

    unsubs.push(
      onSnapshot(
        albumQ,
        (snap) => {
          const rows = snap.docs.map((d) => {
            const data = d.data();
            return {
              ...(data as Omit<GalleryAlbum, 'id' | 'createdAt' | 'updatedAt'>),
              id: d.id,
              createdAt: formatTimestamp(data.createdAt),
              updatedAt: formatTimestamp(data.updatedAt),
            };
          });
          rows.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
          setGalleryAlbums(rows);
        },
        handleErr('gallery_albums')
      )
    );

    // Gallery items (published only on public/member views; filter member-only in query for unauthenticated)
    const galQ = isContentManager || signedIn
      ? query(collection(db, 'gallery_items'), where('status', '==', 'published'), limit(200))
      : query(
          collection(db, 'gallery_items'),
          where('status', '==', 'published'),
          where('visibility', '==', 'public'),
          limit(200)
        );

    unsubs.push(
      onSnapshot(
        galQ,
        (snap) => {
          const rows = snap.docs.map((d) => {
            const data = d.data();
            return {
              ...(data as Omit<GalleryItem, 'id' | 'createdAt' | 'updatedAt'>),
              id: d.id,
              visibility: (data.visibility === 'members' ? 'members' : 'public') as 'public' | 'members',
              status: (data.status === 'draft' ? 'draft' : 'published') as GalleryItem['status'],
              createdAt: formatTimestamp(data.createdAt),
              updatedAt: formatTimestamp(data.updatedAt),
            };
          });
          rows.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setGalleryItems(rows);
        },
        handleErr('gallery_items')
      )
    );

    // Finance summaries (published summaries visible to signed-in members; financial admins see all)
    if (signedIn || isFinancialAdmin) {
      const finQ = isFinancialAdmin
        ? query(collection(db, 'finance_summaries'), limit(50))
        : query(collection(db, 'finance_summaries'), where('isPublished', '==', true), limit(50));

      unsubs.push(
        onSnapshot(
          finQ,
          (snap) => {
            const rows = snap.docs.map((d) => {
              const data = d.data();
              return {
                ...(data as Omit<FinanceSummary, 'id' | 'updatedAt'>),
                id: d.id,
                updatedAt: formatTimestamp(data.updatedAt),
              };
            });
            rows.sort((a, b) => (b.monthKey || '').localeCompare(a.monthKey || ''));
            setFinanceSummaries(rows);
          },
          handleErr('finance_summaries')
        )
      );
    } else {
      setFinanceSummaries([]);
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [user, isContentManager, isFinancialAdmin, resubKey]);

  const triggerResub = useCallback(async () => {
    setResubKey((k) => k + 1);
  }, []);

  return (
    <SiteDataContext.Provider
      value={{
        settings,
        historyMilestones,
        ministries,
        events,
        sermons,
        announcements,
        libraryDocs,
        galleryItems,
        galleryAlbums,
        testimonials,
        financeSummaries,
        loading,
        isOnline,
        syncError,
        refreshSiteData: triggerResub,
        refreshGallery: triggerResub,
        refreshLibrary: triggerResub,
        refreshAnnouncements: triggerResub,
      }}
    >
      {children}
    </SiteDataContext.Provider>
  );
}

export function useSiteData(): SiteDataContextValue {
  const ctx = useContext(SiteDataContext);
  if (!ctx) {
    throw new Error('useSiteData deve ser utilizado dentro de SiteDataProvider.');
  }
  return ctx;
}
