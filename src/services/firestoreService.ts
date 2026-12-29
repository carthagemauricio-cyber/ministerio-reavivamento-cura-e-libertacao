import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import {
  deleteFromFirebaseStorage,
  isFirebaseStorageUrl,
  uploadToFirebaseStorage,
  type StorageFolder,
} from './storageUploadService';
import {
  isImageFileCandidate,
  prepareImageForUpload,
} from '../utils/imageProcessing';
import type {
  ActivityLog,
  AdminPermissionMatrix,
  AdminUserRecord,
  Announcement,
  ChurchEvent,
  ContactMessage,
  ConversationReply,
  ConversationThread,
  FinanceCategoryRecord,
  FinanceSummary,
  FinanceTransaction,
  FinanceVisibilitySettings,
  GalleryAlbum,
  GalleryItem,
  HistoryMilestone,
  InboxCategory,
  LibraryDocument,
  MemberProfile,
  MemberStatus,
  MessageStatus,
  Ministry,
  PermissionGroup,
  PortalNotification,
  PrayerRequest,
  Sermon,
  SiteSettings,
  Testimonial,
} from '../types/church';
import { VALIDATION_LIMITS } from '../types/church';
import { DEFAULT_FINANCE_VISIBILITY } from '../utils/permissions';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    isAuthenticated: Boolean(auth.currentUser),
    emailVerified: Boolean(auth.currentUser?.emailVerified),
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function generateSafeId(prefix = 'item'): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '_')
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const raw = `${prefix}_${random}`.replace(/[^a-zA-Z0-9_\-]/g, '_');
  return raw.slice(0, 120);
}

export function sanitizeText(value: string | undefined | null, maxLen: number): string {
  if (!value) return '';
  return value.trim().slice(0, maxLen);
}

export function sanitizeExternalUrl(url: string | undefined | null, maxLen = 600): string {
  if (!url) return '';
  const trimmed = url.trim().slice(0, maxLen);
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
    return '';
  } catch {
    return '';
  }
}

export function formatTimestamp(value: unknown): string {
  if (!value) return '';
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return '';
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2).replace('.', ',')} MB`;
}

export function formatDisplayDatePt(isoOrText: string | undefined): string {
  if (!isoOrText) return '';
  const parsed = new Date(isoOrText);
  if (Number.isNaN(parsed.getTime())) return isoOrText;
  return parsed.toLocaleDateString('pt-PT', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

// ---------- SITE SETTINGS ----------
export async function getSiteSettings(): Promise<SiteSettings | null> {
  const path = 'site_settings/main';
  try {
    const snap = await getDoc(doc(db, 'site_settings', 'main'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      ...(data as Omit<SiteSettings, 'id' | 'updatedAt'>),
      id: snap.id,
      updatedAt: formatTimestamp(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveSiteSettings(settings: Omit<SiteSettings, 'id' | 'updatedAt'>): Promise<void> {
  const path = 'site_settings/main';
  const L = VALIDATION_LIMITS.SITE_SETTINGS;
  const payload = {
    churchName: sanitizeText(settings.churchName, L.churchName) || 'Ministério Reavivamento, Cura e Libertação',
    slogan: sanitizeText(settings.slogan, L.slogan) || 'REAVIVAMENTO • CURA • LIBERTAÇÃO',
    primaryMission: sanitizeText(settings.primaryMission, L.primaryMission) || 'Aproximar pessoas de Deus através de Jesus Cristo.',
    heroHeadline: sanitizeText(settings.heroHeadline, L.heroHeadline),
    heroSubheadline: sanitizeText(settings.heroSubheadline, L.heroSubheadline),
    heroImageUrl: sanitizeExternalUrl(settings.heroImageUrl, L.heroImageUrl),
    logoUrl: sanitizeExternalUrl(settings.logoUrl, L.logoUrl),
    missionTitle: sanitizeText(settings.missionTitle, L.missionTitle),
    missionText: sanitizeText(settings.missionText, L.missionText),
    verseText: sanitizeText(settings.verseText, L.verseText),
    verseReference: sanitizeText(settings.verseReference, L.verseReference),
    aboutSummary: sanitizeText(settings.aboutSummary, L.aboutSummary),
    whoWeAre: sanitizeText(settings.whoWeAre, L.whoWeAre),
    visionText: sanitizeText(settings.visionText, L.visionText),
    valuesText: sanitizeText(settings.valuesText, L.valuesText),
    beliefsText: sanitizeText(settings.beliefsText, L.beliefsText),
    gospelCommitment: sanitizeText(settings.gospelCommitment, L.gospelCommitment),
    historyIntro: sanitizeText(settings.historyIntro, L.historyIntro),
    historyFutureVision: sanitizeText(settings.historyFutureVision, L.historyFutureVision),
    ctaHeadline: sanitizeText(settings.ctaHeadline, L.ctaHeadline),
    ctaText: sanitizeText(settings.ctaText, L.ctaText),
    address: sanitizeText(settings.address, L.address),
    phone: sanitizeText(settings.phone, L.phone),
    whatsapp: sanitizeText(settings.whatsapp, L.whatsapp),
    email: sanitizeText(settings.email, L.email),
    mapsLocation: sanitizeExternalUrl(settings.mapsLocation, L.mapsLocation) || sanitizeText(settings.mapsLocation, L.mapsLocation),
    facebookUrl: sanitizeExternalUrl(settings.facebookUrl, L.facebookUrl),
    instagramUrl: sanitizeExternalUrl(settings.instagramUrl, L.instagramUrl),
    youtubeUrl: sanitizeExternalUrl(settings.youtubeUrl, L.youtubeUrl),
    privacyPolicy: sanitizeText(settings.privacyPolicy, L.privacyPolicy),
    updatedBy: sanitizeText(auth.currentUser?.email || settings.updatedBy || 'admin', 160),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'site_settings', 'main'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------- HISTORY MILESTONES ----------
export async function listHistoryMilestones(): Promise<HistoryMilestone[]> {
  const path = 'history_milestones';
  try {
    const q = query(collection(db, path), orderBy('order', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as Omit<HistoryMilestone, 'id' | 'createdAt' | 'updatedAt'>),
        id: d.id,
        createdAt: formatTimestamp(data.createdAt),
        updatedAt: formatTimestamp(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveHistoryMilestone(
  item: Omit<HistoryMilestone, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId && VALIDATION_LIMITS.ID_PATTERN.test(existingId) ? existingId : generateSafeId('marco');
  const path = `history_milestones/${id}`;
  const L = VALIDATION_LIMITS.MILESTONE;
  const basePayload = {
    yearOrDate: sanitizeText(item.yearOrDate, L.yearOrDate),
    title: sanitizeText(item.title, L.title),
    description: sanitizeText(item.description, L.description),
    imageUrl: sanitizeExternalUrl(item.imageUrl, L.imageUrl),
    order: Number.isFinite(item.order) ? Math.max(0, Math.min(10000, Math.round(item.order))) : 1,
    isPlaceholder: Boolean(item.isPlaceholder),
    updatedAt: serverTimestamp(),
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'history_milestones', id), basePayload);
    } else {
      await setDoc(doc(db, 'history_milestones', id), {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteHistoryMilestone(id: string): Promise<void> {
  const path = `history_milestones/${id}`;
  try {
    await deleteDoc(doc(db, 'history_milestones', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- MINISTRIES ----------
export async function listMinistries(): Promise<Ministry[]> {
  const path = 'ministries';
  try {
    const q = query(collection(db, path), orderBy('order', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as Omit<Ministry, 'id' | 'createdAt' | 'updatedAt'>),
        id: d.id,
        createdAt: formatTimestamp(data.createdAt),
        updatedAt: formatTimestamp(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveMinistry(
  item: Omit<Ministry, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId && VALIDATION_LIMITS.ID_PATTERN.test(existingId) ? existingId : generateSafeId('min');
  const path = `ministries/${id}`;
  const L = VALIDATION_LIMITS.MINISTRY;
  const basePayload = {
    name: sanitizeText(item.name, L.name),
    category: item.category,
    description: sanitizeText(item.description, L.description),
    leaderName: sanitizeText(item.leaderName, L.leaderName),
    contactInfo: sanitizeText(item.contactInfo, L.contactInfo),
    imageUrl: sanitizeExternalUrl(item.imageUrl, L.imageUrl),
    order: Number.isFinite(item.order) ? Math.max(0, Math.min(10000, Math.round(item.order))) : 1,
    isPlaceholder: Boolean(item.isPlaceholder),
    updatedAt: serverTimestamp(),
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'ministries', id), basePayload);
    } else {
      await setDoc(doc(db, 'ministries', id), {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteMinistry(id: string): Promise<void> {
  const path = `ministries/${id}`;
  try {
    await deleteDoc(doc(db, 'ministries', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- EVENTS ----------
export async function listEvents(): Promise<ChurchEvent[]> {
  const path = 'events';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as Omit<ChurchEvent, 'id' | 'createdAt' | 'updatedAt'>),
        id: d.id,
        createdAt: formatTimestamp(data.createdAt),
        updatedAt: formatTimestamp(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveEvent(
  item: Omit<ChurchEvent, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId && VALIDATION_LIMITS.ID_PATTERN.test(existingId) ? existingId : generateSafeId('ev');
  const path = `events/${id}`;
  const L = VALIDATION_LIMITS.EVENT;
  const basePayload = {
    title: sanitizeText(item.title, L.title),
    eventType: item.eventType,
    date: sanitizeText(item.date, L.date),
    startTime: sanitizeText(item.startTime, L.startTime),
    location: sanitizeText(item.location, L.location),
    description: sanitizeText(item.description, L.description),
    bannerUrl: sanitizeExternalUrl(item.bannerUrl, L.bannerUrl),
    registrationInfo: sanitizeText(item.registrationInfo, L.registrationInfo),
    status: item.status,
    isFeatured: Boolean(item.isFeatured),
    isPlaceholder: Boolean(item.isPlaceholder),
    updatedAt: serverTimestamp(),
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'events', id), basePayload);
    } else {
      await setDoc(doc(db, 'events', id), {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteEvent(id: string): Promise<void> {
  const path = `events/${id}`;
  try {
    await deleteDoc(doc(db, 'events', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- SERMONS ----------
export async function listSermons(): Promise<Sermon[]> {
  const path = 'sermons';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as Omit<Sermon, 'id' | 'createdAt' | 'updatedAt'>),
        id: d.id,
        createdAt: formatTimestamp(data.createdAt),
        updatedAt: formatTimestamp(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveSermon(
  item: Omit<Sermon, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId && VALIDATION_LIMITS.ID_PATTERN.test(existingId) ? existingId : generateSafeId('sermao');
  const path = `sermons/${id}`;
  const L = VALIDATION_LIMITS.SERMON;
  const basePayload = {
    title: sanitizeText(item.title, L.title),
    preacher: sanitizeText(item.preacher, L.preacher),
    date: sanitizeText(item.date, L.date),
    bibleReference: sanitizeText(item.bibleReference, L.bibleReference),
    category: item.category,
    description: sanitizeText(item.description, L.description),
    contentText: sanitizeText(item.contentText, L.contentText),
    thumbnailUrl: sanitizeExternalUrl(item.thumbnailUrl, L.thumbnailUrl),
    mediaUrl: sanitizeExternalUrl(item.mediaUrl, L.mediaUrl),
    downloadUrl: sanitizeExternalUrl(item.downloadUrl, L.downloadUrl),
    updatedAt: serverTimestamp(),
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'sermons', id), basePayload);
    } else {
      await setDoc(doc(db, 'sermons', id), {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteSermon(id: string): Promise<void> {
  const path = `sermons/${id}`;
  try {
    await deleteDoc(doc(db, 'sermons', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- DIGITAL LIBRARY ----------
export async function listLibraryDocuments(
  mode: boolean | 'public' | 'members' | 'all' = false
): Promise<LibraryDocument[]> {
  const path = 'library_documents';
  try {
    const resolved = mode === true ? 'all' : mode === false ? 'public' : mode;
    let q;
    if (resolved === 'all') {
      q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(200));
    } else if (resolved === 'members') {
      q = query(collection(db, path), where('visibility', 'in', ['public', 'members']), limit(200));
    } else {
      q = query(collection(db, path), where('visibility', '==', 'public'), limit(200));
    }
    const snap = await getDocs(q);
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
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface UploadedFileResponse<T extends string = LibraryDocument['fileType']> {
  fileId: string;
  fileName: string;
  fileType: T;
  mimeType: string;
  fileSize: number;
  fileUrl: string;
  thumbnailUrl?: string;
  visibility: 'public' | 'members' | 'private';
}

export async function uploadFileWithProgress<T extends string = string>(
  file: File,
  visibility: 'public' | 'members' | 'private' = 'public',
  onProgress?: (percent: number) => void,
  maxSizeBytes: number = VALIDATION_LIMITS.GALLERY.maxFileSizeBytes,
  folder: StorageFolder = 'gallery'
): Promise<UploadedFileResponse<T>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sessão de administrador necessária para carregar ficheiros.');
  }
  if (file.size > maxSizeBytes) {
    const limitMb = Math.round(maxSizeBytes / (1024 * 1024));
    throw new Error(`O ficheiro excede o limite máximo permitido de ${limitMb} MB.`);
  }

  // Try Firebase Storage first on static hosts (e.g. Netlify) or whenever /api/files is unavailable
  const isLocalBackendHost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname.includes('.run.app'));

  if (!isLocalBackendHost) {
    const uploaded = await uploadToFirebaseStorage<T>({
      file,
      folder,
      fileId: generateSafeId(folder === 'library' ? 'doc' : 'media'),
      visibility,
      maxSizeBytes,
      onProgress,
    });
    return {
      fileId: uploaded.fileId,
      fileName: uploaded.fileName,
      fileType: uploaded.fileType,
      mimeType: uploaded.mimeType,
      fileSize: uploaded.fileSize,
      fileUrl: uploaded.fileUrl,
      thumbnailUrl: uploaded.thumbnailUrl,
      visibility: uploaded.visibility,
    };
  }

  // Validate, sanitize SVGs, preserve GIFs, convert HEIC/TIFF/BMP & optimize oversized images before backend upload
  let preparedFile = file;
  let thumbnailBlob: Blob | undefined;
  if (isImageFileCandidate(file)) {
    const prepared = await prepareImageForUpload(file, {
      maxBytes: maxSizeBytes,
      generateThumbnail: folder === 'gallery',
    });
    preparedFile = prepared.file;
    thumbnailBlob = prepared.thumbnailBlob;
  }

  const token = await user.getIdToken();
  const formData = new FormData();
  formData.append('visibility', visibility);
  formData.append('file', preparedFile);

  const uploadViaXhr = async (targetFile: File, trackProgress: boolean): Promise<UploadedFileResponse<T>> => {
    const fd = targetFile === preparedFile ? formData : (() => {
      const next = new FormData();
      next.append('visibility', visibility);
      next.append('file', targetFile);
      return next;
    })();
    return new Promise<UploadedFileResponse<T>>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/files');
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);

      if (trackProgress) {
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable && onProgress) {
            const percent = Math.min(96, Math.round((event.loaded / event.total) * 96));
            onProgress(percent);
          }
        };
      }

      xhr.onload = () => {
        let payload: ({ error?: string } & Partial<UploadedFileResponse<T>>) | null = null;
        try {
          payload = JSON.parse(xhr.responseText || '{}') as { error?: string } & Partial<UploadedFileResponse<T>>;
        } catch {
          payload = null;
        }
        if (xhr.status >= 200 && xhr.status < 300 && payload?.fileId) {
          resolve(payload as UploadedFileResponse<T>);
        } else if (xhr.status === 404) {
          reject(Object.assign(new Error('API_FILES_UNAVAILABLE'), { fallbackToStorage: true }));
        } else {
          reject(new Error(payload?.error || 'Falha ao carregar o ficheiro no servidor.'));
        }
      };

      xhr.onerror = () => {
        reject(new Error('Erro de ligação ao carregar o ficheiro. Verifique a sua internet e tente novamente.'));
      };

      xhr.send(fd);
    });
  };

  try {
    const mainResult = await uploadViaXhr(preparedFile, true);
    let thumbnailUrl: string | undefined;
    if (thumbnailBlob && folder === 'gallery') {
      try {
        const thumbExt = thumbnailBlob.type === 'image/webp' ? 'webp' : 'jpg';
        const thumbFile = new File([thumbnailBlob], `thumb_${mainResult.fileId}.${thumbExt}`, {
          type: thumbnailBlob.type || 'image/jpeg',
        });
        const thumbRes = await uploadViaXhr(thumbFile, false);
        thumbnailUrl = `${thumbRes.fileUrl}?mode=preview`;
      } catch {
        // Best-effort thumbnail upload
      }
    }
    if (onProgress) onProgress(100);
    return { ...mainResult, thumbnailUrl };
  } catch (err) {
    if (typeof err === 'object' && err !== null && 'fallbackToStorage' in err) {
      const uploaded = await uploadToFirebaseStorage<T>({
        file: preparedFile,
        folder,
        fileId: generateSafeId(folder === 'library' ? 'doc' : 'media'),
        visibility,
        maxSizeBytes,
        onProgress,
      });
      return {
        fileId: uploaded.fileId,
        fileName: uploaded.fileName,
        fileType: uploaded.fileType,
        mimeType: uploaded.mimeType,
        fileSize: uploaded.fileSize,
        fileUrl: uploaded.fileUrl,
        thumbnailUrl: uploaded.thumbnailUrl,
        visibility: uploaded.visibility,
      };
    }
    throw err;
  }
}

export async function uploadFileToBackend(
  file: File,
  visibility: 'public' | 'members' | 'private' = 'public'
): Promise<UploadedFileResponse<LibraryDocument['fileType']>> {
  const result = await uploadFileWithProgress<string>(
    file,
    visibility,
    undefined,
    VALIDATION_LIMITS.LIBRARY.maxFileSizeBytes,
    'library'
  );
  const normalizedType = result.fileType === 'JPEG' ? 'JPG' : result.fileType;
  return {
    ...result,
    fileType: normalizedType as LibraryDocument['fileType'],
  };
}

export async function updateBackendFileVisibility(
  fileId: string,
  visibility: 'public' | 'members' | 'private'
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !fileId) return;
  const token = await user.getIdToken();
  const response = await fetch(`/api/files/${encodeURIComponent(fileId)}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ visibility }),
  });
  if (response.status === 404) {
    // File is stored in Firebase Storage or already removed from legacy backend
    return;
  }
  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || 'Erro ao actualizar permissões do ficheiro.');
  }
}

export async function deleteBackendFile(fileIdOrUrl: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !fileIdOrUrl) return;
  if (isFirebaseStorageUrl(fileIdOrUrl)) {
    await deleteFromFirebaseStorage(fileIdOrUrl);
    return;
  }
  const token = await user.getIdToken();
  await fetch(`/api/files/${encodeURIComponent(fileIdOrUrl)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  }).catch(() => undefined);
}

export async function fetchProtectedFileBlobUrl(fileUrl: string, preview = false): Promise<string> {
  // Firebase Storage download URLs carry signed access tokens and can be fetched directly
  if (isFirebaseStorageUrl(fileUrl)) {
    return fileUrl;
  }
  const user = auth.currentUser;
  const headers: Record<string, string> = {};
  if (user) {
    headers.Authorization = `Bearer ${await user.getIdToken()}`;
  }
  const urlWithMode =
    preview && !fileUrl.includes('mode=preview')
      ? `${fileUrl}${fileUrl.includes('?') ? '&' : '?'}mode=preview`
      : fileUrl;
  const response = await fetch(urlWithMode, { headers });
  if (!response.ok) {
    throw new Error('Não foi possível abrir este documento.');
  }
  const blob = await response.blob();
  return URL.createObjectURL(blob);
}

export async function saveLibraryDocument(
  item: Omit<LibraryDocument, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId && VALIDATION_LIMITS.ID_PATTERN.test(existingId) ? existingId : generateSafeId('doc');
  const path = `library_documents/${id}`;
  const L = VALIDATION_LIMITS.LIBRARY;
  const basePayload = {
    title: sanitizeText(item.title, L.title),
    description: sanitizeText(item.description, L.description),
    category: item.category,
    fileId: sanitizeText(item.fileId, 128),
    fileName: sanitizeText(item.fileName, L.fileName),
    fileType: item.fileType,
    mimeType: sanitizeText(item.mimeType, 160),
    fileSize: Math.max(1, Math.round(item.fileSize)),
    fileUrl: sanitizeExternalUrl(item.fileUrl, L.fileUrl),
    visibility:
      item.visibility === 'private' ? 'private' : item.visibility === 'members' ? 'members' : 'public',
    uploadedBy: sanitizeText(auth.currentUser?.email || item.uploadedBy || 'admin', 160),
    updatedAt: serverTimestamp(),
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'library_documents', id), basePayload);
    } else {
      await setDoc(doc(db, 'library_documents', id), {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteLibraryDocument(docItem: LibraryDocument): Promise<void> {
  const path = `library_documents/${docItem.id}`;
  try {
    await deleteDoc(doc(db, 'library_documents', docItem.id));
    await deleteBackendFile(isFirebaseStorageUrl(docItem.fileUrl) ? docItem.fileUrl : docItem.fileId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- GALLERY ----------
export async function listGalleryItems(includeDrafts = false): Promise<GalleryItem[]> {
  const path = 'gallery_items';
  try {
    const q = includeDrafts
      ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(200))
      : query(collection(db, path), where('status', '==', 'published'), limit(200));
    const snap = await getDocs(q);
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
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function backfillLegacyGalleryVisibility(): Promise<number> {
  const snap = await getDocs(query(collection(db, 'gallery_items'), limit(200)));
  let updated = 0;
  for (const d of snap.docs) {
    const data = d.data();
    if (data.visibility !== 'public' && data.visibility !== 'members') {
      await updateDoc(doc(db, 'gallery_items', d.id), {
        visibility: 'public',
        updatedAt: serverTimestamp(),
      });
      updated += 1;
    }
  }
  return updated;
}

export async function saveGalleryItem(
  item: Omit<GalleryItem, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId && VALIDATION_LIMITS.ID_PATTERN.test(existingId) ? existingId : generateSafeId('gal');
  const path = `gallery_items/${id}`;
  const L = VALIDATION_LIMITS.GALLERY;

  const basePayload: Record<string, unknown> = {
    title: sanitizeText(item.title, L.title),
    description: sanitizeText(item.description, L.description),
    category: item.category,
    mediaType: item.mediaType,
    mediaUrl: sanitizeExternalUrl(item.mediaUrl, L.mediaUrl),
    thumbnailUrl: sanitizeExternalUrl(item.thumbnailUrl, L.thumbnailUrl),
    date: sanitizeText(item.date, L.date),
    adminId: sanitizeText(auth.currentUser?.uid || item.adminId || '', 128),
    visibility: item.visibility === 'members' ? 'members' : 'public',
    status: item.status === 'draft' ? 'draft' : 'published',
    updatedAt: serverTimestamp(),
  };

  if (item.fileFormat) {
    basePayload.fileFormat = item.fileFormat;
  }
  if (item.fileId && VALIDATION_LIMITS.ID_PATTERN.test(item.fileId)) {
    basePayload.fileId = item.fileId;
  }
  if (item.albumId && VALIDATION_LIMITS.ID_PATTERN.test(item.albumId)) {
    basePayload.albumId = item.albumId;
  }

  try {
    if (existingId) {
      await updateDoc(doc(db, 'gallery_items', id), basePayload);
    } else {
      await setDoc(doc(db, 'gallery_items', id), {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteGalleryItem(itemOrId: GalleryItem | string): Promise<void> {
  const id = typeof itemOrId === 'string' ? itemOrId : itemOrId.id;
  const fileId = typeof itemOrId === 'string' ? undefined : itemOrId.fileId;
  const mediaUrl = typeof itemOrId === 'string' ? undefined : itemOrId.mediaUrl;
  const path = `gallery_items/${id}`;
  try {
    await deleteDoc(doc(db, 'gallery_items', id));
    if (isFirebaseStorageUrl(mediaUrl)) {
      await deleteBackendFile(mediaUrl as string);
    } else if (fileId) {
      await deleteBackendFile(fileId);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- TESTIMONIALS ----------
export async function listTestimonials(includeAllStatuses = false): Promise<Testimonial[]> {
  const path = 'testimonials';
  try {
    const q = includeAllStatuses
      ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(150))
      : query(
          collection(db, path),
          where('status', '==', 'approved'),
          orderBy('createdAt', 'desc'),
          limit(100)
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as Omit<Testimonial, 'id' | 'createdAt' | 'updatedAt'>),
        id: d.id,
        createdAt: formatTimestamp(data.createdAt),
        updatedAt: formatTimestamp(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitPublicTestimonial(input: {
  authorName: string;
  authorLocation?: string;
  category: Testimonial['category'];
  title: string;
  content: string;
}): Promise<string> {
  const id = generateSafeId('test');
  const path = `testimonials/${id}`;
  const L = VALIDATION_LIMITS.TESTIMONIAL;
  const payload = {
    authorName: sanitizeText(input.authorName, L.authorName),
    authorLocation: sanitizeText(input.authorLocation, L.authorLocation),
    category: input.category,
    title: sanitizeText(input.title, L.title),
    content: sanitizeText(input.content, L.contentMax),
    status: 'pending' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'testimonials', id), payload);
    await createConversationAndAdminNotification({
      senderName: payload.authorName,
      senderPhone: '',
      senderEmail: auth.currentUser?.email || '',
      category: 'Testemunhos',
      assistanceType: input.category,
      subject: payload.title,
      message: payload.content,
      isConfidential: false,
      linkedTestimonialId: id,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveAdminTestimonial(
  item: Omit<Testimonial, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId && VALIDATION_LIMITS.ID_PATTERN.test(existingId) ? existingId : generateSafeId('test');
  const path = `testimonials/${id}`;
  const L = VALIDATION_LIMITS.TESTIMONIAL;
  const basePayload = {
    authorName: sanitizeText(item.authorName, L.authorName),
    authorLocation: sanitizeText(item.authorLocation, L.authorLocation),
    category: item.category,
    title: sanitizeText(item.title, L.title),
    content: sanitizeText(item.content, L.contentMax),
    status: item.status,
    updatedAt: serverTimestamp(),
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'testimonials', id), basePayload);
    } else {
      await setDoc(doc(db, 'testimonials', id), {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteTestimonial(id: string): Promise<void> {
  const path = `testimonials/${id}`;
  try {
    await deleteDoc(doc(db, 'testimonials', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- PRAYER REQUESTS ----------
export async function submitPrayerRequest(input: {
  fullName?: string;
  phone?: string;
  email?: string;
  requestText: string;
  isConfidential: boolean;
}): Promise<string> {
  const id = generateSafeId('oracao');
  const path = `prayer_requests/${id}`;
  const L = VALIDATION_LIMITS.PRAYER;
  const payload = {
    fullName: sanitizeText(input.fullName, L.fullName),
    phone: sanitizeText(input.phone, L.phone),
    email: sanitizeText(input.email, L.email),
    requestText: sanitizeText(input.requestText, L.requestMax),
    isConfidential: Boolean(input.isConfidential),
    status: 'new' as const,
    adminNotes: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'prayer_requests', id), payload);
    await createConversationAndAdminNotification({
      senderName: payload.fullName || 'Anónimo',
      senderPhone: payload.phone,
      senderEmail: payload.email || auth.currentUser?.email || '',
      category: 'Pedidos de Oração',
      assistanceType: payload.isConfidential ? 'Confidencial' : 'Público / Pastoral',
      subject: payload.isConfidential
        ? 'Pedido de Oração Confidencial'
        : 'Pedido de Oração',
      message: payload.requestText,
      isConfidential: payload.isConfidential,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listPrayerRequests(): Promise<PrayerRequest[]> {
  const path = 'prayer_requests';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as Omit<PrayerRequest, 'id' | 'createdAt' | 'updatedAt'>),
        id: d.id,
        createdAt: formatTimestamp(data.createdAt),
        updatedAt: formatTimestamp(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updatePrayerRequest(
  id: string,
  updates: { status: PrayerRequest['status']; adminNotes?: string }
): Promise<void> {
  const path = `prayer_requests/${id}`;
  try {
    await updateDoc(doc(db, 'prayer_requests', id), {
      status: updates.status,
      adminNotes: sanitizeText(updates.adminNotes, VALIDATION_LIMITS.PRAYER.adminNotes),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePrayerRequest(id: string): Promise<void> {
  const path = `prayer_requests/${id}`;
  try {
    await deleteDoc(doc(db, 'prayer_requests', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- CONTACT MESSAGES ----------
export async function submitContactMessage(input: {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
}): Promise<string> {
  const id = generateSafeId('msg');
  const path = `contact_messages/${id}`;
  const L = VALIDATION_LIMITS.CONTACT;
  const payload = {
    name: sanitizeText(input.name, L.name),
    email: sanitizeText(input.email, L.email),
    phone: sanitizeText(input.phone, L.phone),
    subject: sanitizeText(input.subject, L.subject),
    message: sanitizeText(input.message, L.messageMax),
    status: 'unread' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'contact_messages', id), payload);
    await createConversationAndAdminNotification({
      senderName: payload.name,
      senderPhone: payload.phone,
      senderEmail: payload.email,
      category: 'Mensagens Gerais',
      subject: payload.subject,
      message: payload.message,
      isConfidential: false,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listContactMessages(): Promise<ContactMessage[]> {
  const path = 'contact_messages';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as Omit<ContactMessage, 'id' | 'createdAt' | 'updatedAt'>),
        id: d.id,
        createdAt: formatTimestamp(data.createdAt),
        updatedAt: formatTimestamp(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateContactMessageStatus(
  id: string,
  status: ContactMessage['status']
): Promise<void> {
  const path = `contact_messages/${id}`;
  try {
    await updateDoc(doc(db, 'contact_messages', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteContactMessage(id: string): Promise<void> {
  const path = `contact_messages/${id}`;
  try {
    await deleteDoc(doc(db, 'contact_messages', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- UNIFIED CONVERSATIONS, REPLIES & NOTIFICATIONS ----------
async function createConversationAndAdminNotification(input: {
  senderName: string;
  senderPhone?: string;
  senderEmail?: string;
  category: InboxCategory;
  assistanceType?: string;
  subject: string;
  message: string;
  isConfidential: boolean;
  linkedTestimonialId?: string;
}): Promise<string> {
  const threadId = generateSafeId('conv');
  const C = VALIDATION_LIMITS.CONVERSATION;
  const currentUid = auth.currentUser?.uid || '';
  const safeSenderName =
    sanitizeText(input.senderName, C.senderName) ||
    sanitizeText(auth.currentUser?.displayName, C.senderName) ||
    'Visitante / Membro';
  const safeSubject = sanitizeText(input.subject, C.subject) || input.category;
  const safeMessage = sanitizeText(input.message, C.messageMax);

  const threadPayload: Record<string, unknown> = {
    memberUid: currentUid,
    senderName: safeSenderName,
    senderPhone: sanitizeText(input.senderPhone, C.senderPhone),
    senderEmail: sanitizeText(input.senderEmail || auth.currentUser?.email || '', C.senderEmail),
    category: input.category,
    assistanceType: sanitizeText(input.assistanceType, C.assistanceType),
    subject: safeSubject,
    message: safeMessage,
    isConfidential: Boolean(input.isConfidential),
    status: 'nova' as MessageStatus,
    unreadByAdmin: true,
    unreadByMember: false,
    replyCount: 0,
    lastReplyPreview: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastMessageAt: serverTimestamp(),
  };

  if (input.linkedTestimonialId && VALIDATION_LIMITS.ID_PATTERN.test(input.linkedTestimonialId)) {
    threadPayload.linkedTestimonialId = input.linkedTestimonialId;
  }

  await setDoc(doc(db, 'conversations', threadId), threadPayload);

  try {
    const notifId = generateSafeId('notif');
    await setDoc(doc(db, 'notifications', notifId), {
      targetRole: 'admin',
      targetUid: '',
      threadId,
      category: sanitizeText(input.category, VALIDATION_LIMITS.NOTIFICATION.category),
      title: sanitizeText(`${input.category}: ${safeSubject}`, VALIDATION_LIMITS.NOTIFICATION.title),
      preview: sanitizeText(`${safeSenderName} — ${safeMessage}`, VALIDATION_LIMITS.NOTIFICATION.preview),
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Aviso ao criar notificação administrativa:', err);
  }

  return threadId;
}

export async function submitUnifiedMessage(input: {
  senderName?: string;
  senderPhone?: string;
  senderEmail?: string;
  category: InboxCategory;
  assistanceType?: string;
  subject: string;
  message: string;
  isConfidential?: boolean;
  testimonialMeta?: {
    authorLocation?: string;
    testimonialCategory: Testimonial['category'];
  };
}): Promise<string> {
  const path = 'conversations';
  try {
    let linkedTestimonialId = '';
    if (input.category === 'Testemunhos') {
      const testId = generateSafeId('test');
      const TL = VALIDATION_LIMITS.TESTIMONIAL;
      await setDoc(doc(db, 'testimonials', testId), {
        authorName: sanitizeText(input.senderName, TL.authorName) || 'Membro',
        authorLocation: sanitizeText(input.testimonialMeta?.authorLocation, TL.authorLocation),
        category: input.testimonialMeta?.testimonialCategory || 'Transformação Espiritual',
        title: sanitizeText(input.subject, TL.title),
        content: sanitizeText(input.message, TL.contentMax),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      linkedTestimonialId = testId;
    }

    return await createConversationAndAdminNotification({
      senderName: input.senderName || 'Visitante / Membro',
      senderPhone: input.senderPhone,
      senderEmail: input.senderEmail,
      category: input.category,
      assistanceType: input.assistanceType,
      subject: input.subject,
      message: input.message,
      isConfidential: Boolean(input.isConfidential),
      linkedTestimonialId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listConversationsForAdmin(): Promise<ConversationThread[]> {
  const path = 'conversations';
  try {
    const q = query(collection(db, path), limit(250));
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as Omit<ConversationThread, 'id' | 'createdAt' | 'updatedAt' | 'lastMessageAt'>),
        id: d.id,
        createdAt: formatTimestamp(data.createdAt),
        updatedAt: formatTimestamp(data.updatedAt),
        lastMessageAt: formatTimestamp(data.lastMessageAt),
      };
    });
    rows.sort((a, b) => (b.lastMessageAt || b.createdAt || '').localeCompare(a.lastMessageAt || a.createdAt || ''));
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listConversationsForMember(uid: string): Promise<ConversationThread[]> {
  const path = 'conversations';
  try {
    const q = query(collection(db, path), where('memberUid', '==', uid), limit(150));
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as Omit<ConversationThread, 'id' | 'createdAt' | 'updatedAt' | 'lastMessageAt'>),
        id: d.id,
        createdAt: formatTimestamp(data.createdAt),
        updatedAt: formatTimestamp(data.updatedAt),
        lastMessageAt: formatTimestamp(data.lastMessageAt),
      };
    });
    rows.sort((a, b) => (b.lastMessageAt || b.createdAt || '').localeCompare(a.lastMessageAt || a.createdAt || ''));
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listConversationReplies(threadId: string): Promise<ConversationReply[]> {
  const path = `conversations/${threadId}/replies`;
  try {
    const q = query(collection(db, 'conversations', threadId, 'replies'), orderBy('createdAt', 'asc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as Omit<ConversationReply, 'id' | 'createdAt'>),
        id: d.id,
        createdAt: formatTimestamp(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function sendConversationReply(
  thread: ConversationThread,
  message: string,
  senderRole: 'admin' | 'member',
  senderName: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Autenticação necessária para responder.');
  const replyId = generateSafeId('rep');
  const path = `conversations/${thread.id}/replies/${replyId}`;
  const cleanMsg = sanitizeText(message, VALIDATION_LIMITS.CONVERSATION.replyMax);
  const cleanSenderName = sanitizeText(senderName, VALIDATION_LIMITS.CONVERSATION.senderName) || (senderRole === 'admin' ? 'Equipa Pastoral' : 'Membro');

  try {
    await setDoc(doc(db, 'conversations', thread.id, 'replies', replyId), {
      senderRole,
      senderUid: user.uid,
      senderName: cleanSenderName,
      message: cleanMsg,
      createdAt: serverTimestamp(),
    });

    const nextStatus: MessageStatus = senderRole === 'admin' ? 'respondida' : 'pendente';
    await updateDoc(doc(db, 'conversations', thread.id), {
      status: nextStatus,
      unreadByAdmin: senderRole === 'member',
      unreadByMember: senderRole === 'admin' && Boolean(thread.memberUid),
      replyCount: Math.min(1000, (thread.replyCount || 0) + 1),
      lastReplyPreview: sanitizeText(cleanMsg, VALIDATION_LIMITS.CONVERSATION.lastReplyPreview),
      lastMessageAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Notify counterparty if applicable
    if (senderRole === 'admin' && thread.memberUid) {
      const notifId = generateSafeId('notif');
      await setDoc(doc(db, 'notifications', notifId), {
        targetRole: 'member',
        targetUid: thread.memberUid,
        threadId: thread.id,
        category: sanitizeText(thread.category, VALIDATION_LIMITS.NOTIFICATION.category),
        title: sanitizeText(`Resposta pastoral: ${thread.subject}`, VALIDATION_LIMITS.NOTIFICATION.title),
        preview: sanitizeText(cleanMsg, VALIDATION_LIMITS.NOTIFICATION.preview),
        isRead: false,
        createdAt: serverTimestamp(),
      });
    } else if (senderRole === 'member') {
      const notifId = generateSafeId('notif');
      await setDoc(doc(db, 'notifications', notifId), {
        targetRole: 'admin',
        targetUid: '',
        threadId: thread.id,
        category: sanitizeText(thread.category, VALIDATION_LIMITS.NOTIFICATION.category),
        title: sanitizeText(`Nova resposta de ${cleanSenderName}`, VALIDATION_LIMITS.NOTIFICATION.title),
        preview: sanitizeText(cleanMsg, VALIDATION_LIMITS.NOTIFICATION.preview),
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateConversationStatus(
  threadId: string,
  status: MessageStatus,
  extra?: { unreadByAdmin?: boolean; unreadByMember?: boolean }
): Promise<void> {
  const path = `conversations/${threadId}`;
  try {
    await updateDoc(doc(db, 'conversations', threadId), {
      status,
      ...(typeof extra?.unreadByAdmin === 'boolean' ? { unreadByAdmin: extra.unreadByAdmin } : {}),
      ...(typeof extra?.unreadByMember === 'boolean' ? { unreadByMember: extra.unreadByMember } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markConversationRead(
  thread: ConversationThread,
  viewerRole: 'admin' | 'member'
): Promise<void> {
  const path = `conversations/${thread.id}`;
  try {
    if (viewerRole === 'admin' && thread.unreadByAdmin) {
      await updateDoc(doc(db, 'conversations', thread.id), {
        unreadByAdmin: false,
        updatedAt: serverTimestamp(),
      });
    } else if (viewerRole === 'member' && thread.unreadByMember && thread.status !== 'arquivada') {
      await updateDoc(doc(db, 'conversations', thread.id), {
        unreadByMember: false,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteConversationThread(threadId: string): Promise<void> {
  const path = `conversations/${threadId}`;
  try {
    await deleteDoc(doc(db, 'conversations', threadId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateMemberProfileSelf(
  uid: string,
  updates: { displayName: string; phone?: string; preferredLanguage: 'pt' | 'en' }
): Promise<void> {
  const path = `members/${uid}`;
  const cleanName = sanitizeText(updates.displayName, VALIDATION_LIMITS.MEMBER.displayName);
  const cleanPhone = sanitizeText(updates.phone, VALIDATION_LIMITS.MEMBER.phone);
  try {
    const snap = await getDoc(doc(db, 'members', uid));
    if (snap.exists()) {
      await updateDoc(doc(db, 'members', uid), {
        displayName: cleanName,
        phone: cleanPhone,
        preferredLanguage: updates.preferredLanguage,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'members', uid), {
        uid,
        displayName: cleanName || 'Membro',
        email: sanitizeText(auth.currentUser?.email || '', VALIDATION_LIMITS.MEMBER.email),
        phone: cleanPhone,
        preferredLanguage: updates.preferredLanguage,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listNotificationsForAdmin(): Promise<PortalNotification[]> {
  const path = 'notifications';
  try {
    const q = query(collection(db, path), where('targetRole', '==', 'admin'), limit(100));
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as Omit<PortalNotification, 'id' | 'createdAt'>),
        id: d.id,
        createdAt: formatTimestamp(data.createdAt),
      };
    });
    rows.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listNotificationsForMember(uid: string): Promise<PortalNotification[]> {
  const path = 'notifications';
  try {
    const q = query(
      collection(db, path),
      where('targetRole', '==', 'member'),
      where('targetUid', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as Omit<PortalNotification, 'id' | 'createdAt'>),
        id: d.id,
        createdAt: formatTimestamp(data.createdAt),
      };
    });
    rows.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------- ADMINS MANAGEMENT ----------
export async function listAdminUsers(): Promise<AdminUserRecord[]> {
  const path = 'admins';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as Omit<AdminUserRecord, 'createdAt'>),
        uid: d.id,
        createdAt: formatTimestamp(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

const ROOT_ADMIN_EMAIL = 'carthagemauricio@gmail.com';

export async function addAdminUser(record: Omit<AdminUserRecord, 'createdAt' | 'addedBy' | 'updatedAt'>): Promise<void> {
  const uid = sanitizeText(record.uid, 128);
  if (!VALIDATION_LIMITS.ID_PATTERN.test(uid)) {
    throw new Error('UID de utilizador inválido.');
  }
  const cleanEmail = sanitizeText(record.email, 160);
  if (cleanEmail.toLowerCase() === ROOT_ADMIN_EMAIL && record.role !== 'super_admin') {
    throw new Error('O papel do administrador principal (Root Admin) não pode ser alterado.');
  }
  const path = `admins/${uid}`;
  try {
    const existing = await getDoc(doc(db, 'admins', uid));
    if (existing.exists() && String(existing.data()?.email || '').toLowerCase() === ROOT_ADMIN_EMAIL) {
      throw new Error('O registo do administrador principal (Root Admin) está protegido contra substituição.');
    }
    const payload: Record<string, unknown> = {
      uid,
      email: cleanEmail,
      name: sanitizeText(record.name, 120),
      role: record.role,
      isActive: record.isActive !== false,
      addedBy: auth.currentUser?.uid || 'super_admin',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (record.permissions) {
      payload.permissions = record.permissions;
    }
    if (record.permissionGroupId) {
      payload.permissionGroupId = sanitizeText(record.permissionGroupId, 128);
    }
    await setDoc(doc(db, 'admins', uid), payload);
  } catch (error) {
    if (error instanceof Error && error.message.includes('administrador principal')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAdminUserRole(
  uid: string,
  role: AdminUserRecord['role']
): Promise<void> {
  const cleanUid = sanitizeText(uid, 128);
  if (!VALIDATION_LIMITS.ID_PATTERN.test(cleanUid)) {
    throw new Error('UID de utilizador inválido.');
  }
  const path = `admins/${cleanUid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', cleanUid));
    if (!snap.exists()) {
      throw new Error('Administrador não encontrado.');
    }
    if (String(snap.data()?.email || '').toLowerCase() === ROOT_ADMIN_EMAIL) {
      throw new Error('O papel do administrador principal (Root Admin) não pode ser alterado.');
    }
    await updateDoc(doc(db, 'admins', cleanUid), { role, updatedAt: serverTimestamp() });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('administrador principal') ||
        error.message.includes('não encontrado'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateAdminUserAccess(
  uid: string,
  updates: {
    name?: string;
    role?: AdminUserRecord['role'];
    isActive?: boolean;
    permissions?: AdminPermissionMatrix;
    permissionGroupId?: string;
  }
): Promise<void> {
  const cleanUid = sanitizeText(uid, 128);
  if (!VALIDATION_LIMITS.ID_PATTERN.test(cleanUid)) {
    throw new Error('UID de utilizador inválido.');
  }
  const path = `admins/${cleanUid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', cleanUid));
    if (!snap.exists()) {
      throw new Error('Administrador não encontrado.');
    }
    if (String(snap.data()?.email || '').toLowerCase() === ROOT_ADMIN_EMAIL) {
      throw new Error('A conta do administrador principal (Root Admin) está protegida contra modificação.');
    }
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (typeof updates.name === 'string' && updates.name.trim()) {
      payload.name = sanitizeText(updates.name, 120);
    }
    if (updates.role) {
      payload.role = updates.role;
    }
    if (typeof updates.isActive === 'boolean') {
      payload.isActive = updates.isActive;
    }
    if (updates.permissions) {
      payload.permissions = updates.permissions;
    }
    if (typeof updates.permissionGroupId === 'string') {
      payload.permissionGroupId = sanitizeText(updates.permissionGroupId, 128);
    }
    await updateDoc(doc(db, 'admins', cleanUid), payload);
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('administrador principal') ||
        error.message.includes('não encontrado'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateAdminSelfName(uid: string, name: string): Promise<void> {
  const path = `admins/${uid}`;
  const cleanName = sanitizeText(name, 120);
  if (!cleanName) return;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    if (snap.exists()) {
      await updateDoc(doc(db, 'admins', uid), { name: cleanName });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeAdminUser(uid: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    if (snap.exists() && String(snap.data()?.email || '').toLowerCase() === ROOT_ADMIN_EMAIL) {
      throw new Error('O administrador principal (Root Admin) não pode ser removido.');
    }
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    if (error instanceof Error && error.message.includes('administrador principal')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncBackendAdminAllowlist(emails: string[]): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const token = await user.getIdToken();
  await fetch('/api/admin/allowlist', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ emails }),
  });
}

// ---------- PERMISSION GROUPS (SUPER ADMIN ONLY) ----------
export function subscribeToPermissionGroups(
  onNext: (rows: PermissionGroup[]) => void,
  onError?: (error: Error) => void
): () => void {
  const q = query(collection(db, 'permission_groups'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => {
        const data = d.data();
        return {
          ...(data as Omit<PermissionGroup, 'id' | 'createdAt' | 'updatedAt'>),
          id: d.id,
          createdAt: formatTimestamp(data.createdAt),
          updatedAt: formatTimestamp(data.updatedAt),
        };
      });
      rows.sort((a, b) => a.name.localeCompare(b.name));
      onNext(rows);
    },
    (error) => onError?.(error)
  );
}

export async function savePermissionGroup(
  group: Omit<PermissionGroup, 'id' | 'createdAt' | 'updatedAt' | 'createdBy'>,
  existingId?: string
): Promise<string> {
  const id = existingId && VALIDATION_LIMITS.ID_PATTERN.test(existingId) ? existingId : generateSafeId('grp');
  const path = `permission_groups/${id}`;
  const payload = {
    name: sanitizeText(group.name, 100),
    description: sanitizeText(group.description || '', 300),
    baseRole: group.baseRole === 'super_admin' ? 'full_admin' : group.baseRole,
    permissions: group.permissions,
    createdBy: sanitizeText(auth.currentUser?.email || 'super_admin', 160),
    updatedAt: serverTimestamp(),
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'permission_groups', id), payload);
    } else {
      await setDoc(doc(db, 'permission_groups', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deletePermissionGroup(id: string): Promise<void> {
  const path = `permission_groups/${id}`;
  try {
    await deleteDoc(doc(db, 'permission_groups', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- ACTIVITY LOGS ----------
export async function logActivity(input: {
  action: string;
  targetType: string;
  targetId?: string;
  summary: string;
  actorRole?: string;
  actorName?: string;
  module?: string;
  previousValue?: string;
  newValue?: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  try {
    const id = generateSafeId('log');
    const payload: Record<string, unknown> = {
      actorUid: user.uid,
      actorEmail: sanitizeText(user.email || 'staff', 160),
      actorName: sanitizeText(input.actorName || user.displayName || user.email || 'staff', 140),
      actorRole: sanitizeText(input.actorRole || 'admin', 40),
      action: sanitizeText(input.action, 80),
      module: sanitizeText(input.module || input.targetType, 60),
      targetType: sanitizeText(input.targetType, 80),
      targetId: sanitizeText(input.targetId || '', 128),
      summary: sanitizeText(input.summary, 500),
      createdAt: serverTimestamp(),
    };
    if (input.previousValue) {
      payload.previousValue = sanitizeText(input.previousValue, 2000);
    }
    if (input.newValue) {
      payload.newValue = sanitizeText(input.newValue, 2000);
    }
    await setDoc(doc(db, 'activity_logs', id), payload);
  } catch {
    // Audit logging must never crash the primary user action
  }
}

export async function listActivityLogs(maxItems = 100): Promise<ActivityLog[]> {
  const path = 'activity_logs';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as Omit<ActivityLog, 'id' | 'createdAt'>),
        id: d.id,
        createdAt: formatTimestamp(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---------- MEMBERS (ADMIN MANAGEMENT) ----------
export async function listAllMembers(maxItems = 300): Promise<MemberProfile[]> {
  const path = 'members';
  try {
    const q = query(collection(db, path), limit(maxItems));
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        displayName: String(data.displayName || ''),
        email: String(data.email || ''),
        phone: typeof data.phone === 'string' ? data.phone : '',
        photoURL: typeof data.photoURL === 'string' ? data.photoURL : '',
        photoPath: typeof data.photoPath === 'string' ? data.photoPath : '',
        photoUpdatedAt: typeof data.photoUpdatedAt === 'number' ? data.photoUpdatedAt : undefined,
        preferredLanguage: (data.preferredLanguage === 'en' ? 'en' : 'pt') as 'pt' | 'en',
        status: (data.status || 'active') as MemberStatus,
        role: 'member' as const,
        membershipNotes: typeof data.membershipNotes === 'string' ? data.membershipNotes : '',
        joinedAt: typeof data.joinedAt === 'string' ? data.joinedAt : '',
        createdAt: formatTimestamp(data.createdAt),
        updatedAt: formatTimestamp(data.updatedAt),
      };
    });
    rows.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeToAllMembers(
  onNext: (members: MemberProfile[]) => void,
  onError?: (error: Error) => void,
  maxItems = 400
): () => void {
  const q = query(collection(db, 'members'), limit(maxItems));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => {
        const data = d.data();
        return {
          uid: d.id,
          displayName: String(data.displayName || ''),
          email: String(data.email || ''),
          phone: typeof data.phone === 'string' ? data.phone : '',
          photoURL: typeof data.photoURL === 'string' ? data.photoURL : '',
          photoPath: typeof data.photoPath === 'string' ? data.photoPath : '',
          photoUpdatedAt: typeof data.photoUpdatedAt === 'number' ? data.photoUpdatedAt : undefined,
          preferredLanguage: (data.preferredLanguage === 'en' ? 'en' : 'pt') as 'pt' | 'en',
          status: (data.status || 'active') as MemberStatus,
          role: 'member' as const,
          membershipNotes: typeof data.membershipNotes === 'string' ? data.membershipNotes : '',
          joinedAt: typeof data.joinedAt === 'string' ? data.joinedAt : '',
          createdAt: formatTimestamp(data.createdAt),
          updatedAt: formatTimestamp(data.updatedAt),
        };
      });
      rows.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onNext(rows);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export async function updateMemberByAdmin(
  uid: string,
  updates: {
    displayName: string;
    phone?: string;
    status: MemberStatus;
    membershipNotes?: string;
    preferredLanguage?: 'pt' | 'en';
  }
): Promise<void> {
  const path = `members/${uid}`;
  try {
    await updateDoc(doc(db, 'members', uid), {
      displayName: sanitizeText(updates.displayName, VALIDATION_LIMITS.MEMBER.displayName) || 'Membro',
      phone: sanitizeText(updates.phone, VALIDATION_LIMITS.MEMBER.phone),
      status: updates.status,
      membershipNotes: sanitizeText(updates.membershipNotes, 2000),
      ...(updates.preferredLanguage ? { preferredLanguage: updates.preferredLanguage } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMemberByAdmin(uid: string): Promise<void> {
  const path = `members/${uid}`;
  try {
    await deleteDoc(doc(db, 'members', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- ANNOUNCEMENTS ----------
export async function listAnnouncements(mode: 'public' | 'members' | 'all' = 'all'): Promise<Announcement[]> {
  const path = 'announcements';
  try {
    let q;
    if (mode === 'all') {
      q = query(collection(db, path), limit(200));
    } else if (mode === 'members') {
      q = query(collection(db, path), where('status', '==', 'published'), limit(150));
    } else {
      q = query(
        collection(db, path),
        where('status', '==', 'published'),
        where('audience', '==', 'all'),
        limit(100)
      );
    }
    const snap = await getDocs(q);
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
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveAnnouncement(
  item: Omit<Announcement, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId && VALIDATION_LIMITS.ID_PATTERN.test(existingId) ? existingId : generateSafeId('aviso');
  const path = `announcements/${id}`;
  const L = VALIDATION_LIMITS.ANNOUNCEMENT;
  const payload = {
    title: sanitizeText(item.title, L.title),
    body: sanitizeText(item.body, L.body),
    category: item.category,
    audience: item.audience,
    status: item.status,
    publishAt: sanitizeText(item.publishAt, 60),
    isPinned: Boolean(item.isPinned),
    imageUrl: sanitizeExternalUrl(item.imageUrl, L.imageUrl),
    createdBy: sanitizeText(auth.currentUser?.email || item.createdBy || 'admin', 160),
    updatedAt: serverTimestamp(),
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'announcements', id), payload);
    } else {
      await setDoc(doc(db, 'announcements', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteAnnouncement(id: string): Promise<void> {
  const path = `announcements/${id}`;
  try {
    await deleteDoc(doc(db, 'announcements', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function sendDirectMemberNotification(input: {
  targetUid: string;
  category: string;
  title: string;
  preview: string;
  kind?: 'announcement' | 'system';
}): Promise<void> {
  const id = generateSafeId('notif');
  const path = `notifications/${id}`;
  try {
    await setDoc(doc(db, 'notifications', id), {
      targetRole: 'member',
      targetUid: sanitizeText(input.targetUid, 128),
      threadId: '',
      kind: input.kind || 'announcement',
      category: sanitizeText(input.category, VALIDATION_LIMITS.NOTIFICATION.category),
      title: sanitizeText(input.title, VALIDATION_LIMITS.NOTIFICATION.title),
      preview: sanitizeText(input.preview, VALIDATION_LIMITS.NOTIFICATION.preview),
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ---------- GALLERY ALBUMS ----------
export async function listGalleryAlbums(mode: 'public' | 'members' | 'all' = 'public'): Promise<GalleryAlbum[]> {
  const path = 'gallery_albums';
  try {
    let q;
    if (mode === 'all') {
      q = query(collection(db, path), limit(100));
    } else if (mode === 'members') {
      q = query(collection(db, path), where('visibility', 'in', ['public', 'members']), limit(100));
    } else {
      q = query(collection(db, path), where('visibility', '==', 'public'), limit(100));
    }
    const snap = await getDocs(q);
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
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveGalleryAlbum(
  item: Omit<GalleryAlbum, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId && VALIDATION_LIMITS.ID_PATTERN.test(existingId) ? existingId : generateSafeId('album');
  const path = `gallery_albums/${id}`;
  const L = VALIDATION_LIMITS.ALBUM;
  const payload = {
    name: sanitizeText(item.name, L.name),
    description: sanitizeText(item.description, L.description),
    coverUrl: sanitizeExternalUrl(item.coverUrl, L.coverUrl),
    visibility: item.visibility === 'members' ? 'members' : 'public',
    order: Number.isFinite(item.order) ? Math.max(0, Math.min(10000, Math.round(item.order))) : 1,
    updatedAt: serverTimestamp(),
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'gallery_albums', id), payload);
    } else {
      await setDoc(doc(db, 'gallery_albums', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteGalleryAlbum(id: string): Promise<void> {
  const path = `gallery_albums/${id}`;
  try {
    await deleteDoc(doc(db, 'gallery_albums', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- FINANCE TRANSACTIONS (FINANCIAL ADMIN ONLY) ----------
export async function listFinanceTransactions(maxItems = 500): Promise<FinanceTransaction[]> {
  const path = 'finance_transactions';
  try {
    const q = query(collection(db, path), limit(maxItems));
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as Omit<FinanceTransaction, 'id' | 'createdAt' | 'updatedAt'>),
        id: d.id,
        amount: Number(data.amount) || 0,
        createdAt: formatTimestamp(data.createdAt),
        updatedAt: formatTimestamp(data.updatedAt),
      };
    });
    rows.sort((a, b) => (b.date || b.createdAt || '').localeCompare(a.date || a.createdAt || ''));
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveFinanceTransaction(
  item: Omit<FinanceTransaction, 'id' | 'createdAt' | 'updatedAt' | 'recordedBy' | 'monthKey'>,
  existingId?: string
): Promise<string> {
  const id = existingId && VALIDATION_LIMITS.ID_PATTERN.test(existingId) ? existingId : generateSafeId('fin');
  const path = `finance_transactions/${id}`;
  const cleanDate = sanitizeText(item.date, 30) || new Date().toISOString().slice(0, 10);
  const monthMatch = cleanDate.match(/^(\d{4}-\d{2})/);
  const monthKey = monthMatch ? monthMatch[1] : new Date().toISOString().slice(0, 7);
  const cleanAmount = Math.max(0.01, Number(item.amount) || 0);
  const cleanDescription = sanitizeText(item.description, VALIDATION_LIMITS.FINANCE.description);
  const cleanCurrency = item.currency === 'USD' ? 'USD' : 'MZN';
  const cleanCategory = sanitizeText(item.category || (item.type === 'income' ? 'oferta' : 'despesa_operacional'), 80);
  const dedupKey = sanitizeText(
    item.dedupKey ||
      `${item.type}|${cleanDate}|${cleanCurrency}|${cleanAmount.toFixed(2)}|${cleanDescription.toLowerCase().trim()}`,
    260
  );

  const payload: Record<string, unknown> = {
    type: item.type,
    category: cleanCategory,
    amount: cleanAmount,
    currency: cleanCurrency,
    date: cleanDate,
    description: cleanDescription,
    reference: sanitizeText(item.reference, VALIDATION_LIMITS.FINANCE.reference),
    monthKey,
    recordedBy: sanitizeText(auth.currentUser?.email || 'financial_admin', 160),
    recordedByUid: sanitizeText(auth.currentUser?.uid || '', 128),
    recordedByName: sanitizeText(
      auth.currentUser?.displayName || auth.currentUser?.email || 'financial_admin',
      140
    ),
    dedupKey,
    updatedAt: serverTimestamp(),
  };

  if (item.paymentMethod) {
    payload.paymentMethod = item.paymentMethod;
  }
  if (item.attachmentUrl) {
    payload.attachmentUrl = sanitizeText(item.attachmentUrl, 1000);
  }
  if (item.attachmentName) {
    payload.attachmentName = sanitizeText(item.attachmentName, 260);
  }
  if (item.attachmentMime) {
    payload.attachmentMime = sanitizeText(item.attachmentMime, 160);
  }
  if (item.attachmentPath) {
    payload.attachmentPath = sanitizeText(item.attachmentPath, 400);
  }

  try {
    if (existingId) {
      await updateDoc(doc(db, 'finance_transactions', id), payload);
    } else {
      await setDoc(doc(db, 'finance_transactions', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

// ---------- CUSTOM FINANCE CATEGORIES ----------
export function subscribeToFinanceCategories(
  onNext: (rows: FinanceCategoryRecord[]) => void,
  onError?: (error: Error) => void
): () => void {
  const q = query(collection(db, 'finance_categories'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => {
        const data = d.data();
        return {
          ...(data as Omit<FinanceCategoryRecord, 'id' | 'createdAt' | 'updatedAt'>),
          id: d.id,
          createdAt: formatTimestamp(data.createdAt),
          updatedAt: formatTimestamp(data.updatedAt),
        };
      });
      rows.sort((a, b) => a.name.localeCompare(b.name));
      onNext(rows);
    },
    (error) => onError?.(error)
  );
}

export async function saveFinanceCategory(
  cat: Omit<FinanceCategoryRecord, 'id' | 'createdAt' | 'updatedAt' | 'createdBy'>,
  existingId?: string
): Promise<string> {
  const id = existingId && VALIDATION_LIMITS.ID_PATTERN.test(existingId) ? existingId : generateSafeId('cat');
  const path = `finance_categories/${id}`;
  const payload = {
    name: sanitizeText(cat.name, 80),
    type: cat.type === 'expense' ? 'expense' : 'income',
    color: sanitizeText(cat.color || (cat.type === 'expense' ? '#BE123C' : '#047857'), 32),
    isBuiltIn: Boolean(cat.isBuiltIn),
    createdBy: sanitizeText(auth.currentUser?.email || 'financial_admin', 160),
    updatedAt: serverTimestamp(),
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'finance_categories', id), payload);
    } else {
      await setDoc(doc(db, 'finance_categories', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteFinanceCategory(id: string): Promise<void> {
  const path = `finance_categories/${id}`;
  try {
    await deleteDoc(doc(db, 'finance_categories', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- MEMBER FINANCE VISIBILITY CONTROL (SUPER ADMIN ONLY WRITE) ----------
export function subscribeToFinanceVisibilityDoc(
  docId: string,
  onNext: (settings: Partial<FinanceVisibilitySettings> | null) => void,
  onError?: (error: Error) => void
): () => void {
  return onSnapshot(
    doc(db, 'finance_visibility', docId),
    (snap) => {
      if (!snap.exists()) {
        onNext(null);
        return;
      }
      const data = snap.data();
      onNext({
        ...(data as Omit<FinanceVisibilitySettings, 'updatedAt'>),
        updatedAt: formatTimestamp(data.updatedAt),
      });
    },
    (error) => onError?.(error)
  );
}

export function subscribeToAllFinanceVisibilityOverrides(
  onNext: (map: Record<string, Partial<FinanceVisibilitySettings>>) => void,
  onError?: (error: Error) => void
): () => void {
  const q = query(collection(db, 'finance_visibility'), limit(300));
  return onSnapshot(
    q,
    (snap) => {
      const result: Record<string, Partial<FinanceVisibilitySettings>> = {};
      snap.docs.forEach((d) => {
        const data = d.data();
        result[d.id] = {
          ...(data as Omit<FinanceVisibilitySettings, 'updatedAt'>),
          updatedAt: formatTimestamp(data.updatedAt),
        };
      });
      onNext(result);
    },
    (error) => onError?.(error)
  );
}

export async function saveFinanceVisibility(
  docId: string,
  settings: Partial<FinanceVisibilitySettings>
): Promise<void> {
  const cleanId = docId === 'default' ? 'default' : sanitizeText(docId, 128);
  if (!VALIDATION_LIMITS.ID_PATTERN.test(cleanId)) {
    throw new Error('Identificador de visibilidade inválido.');
  }
  const path = `finance_visibility/${cleanId}`;
  const allowedKeys: Array<Exclude<keyof FinanceVisibilitySettings, 'updatedBy' | 'updatedAt'>> = [
    'viewTotalBalance',
    'viewTotalIncome',
    'viewTotalExpenses',
    'viewMonthlyReports',
    'viewAnnualReports',
    'viewCharts',
    'viewExpenseCategories',
    'viewIncomeCategories',
    'viewTransactions',
    'viewSummaries',
    'viewDocuments',
  ];
  const payload: Record<string, unknown> = {
    updatedBy: sanitizeText(auth.currentUser?.email || 'super_admin', 160),
    updatedAt: serverTimestamp(),
  };
  for (const key of allowedKeys) {
    if (typeof settings[key] === 'boolean') {
      payload[key] = settings[key];
    } else if (cleanId === 'default') {
      payload[key] = DEFAULT_FINANCE_VISIBILITY[key];
    }
  }
  try {
    await setDoc(doc(db, 'finance_visibility', cleanId), payload, { merge: cleanId !== 'default' });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteFinanceVisibilityOverride(memberUid: string): Promise<void> {
  if (memberUid === 'default') return;
  const path = `finance_visibility/${memberUid}`;
  try {
    await deleteDoc(doc(db, 'finance_visibility', memberUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteFinanceTransaction(id: string): Promise<void> {
  const path = `finance_transactions/${id}`;
  try {
    await deleteDoc(doc(db, 'finance_transactions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- FINANCE SUMMARIES (APPROVED MEMBER TRANSPARENCY) ----------
export async function listFinanceSummaries(publishedOnly = true): Promise<FinanceSummary[]> {
  const path = 'finance_summaries';
  try {
    const q = publishedOnly
      ? query(collection(db, path), where('isPublished', '==', true), limit(50))
      : query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as Omit<FinanceSummary, 'id' | 'updatedAt'>),
        id: d.id,
        updatedAt: formatTimestamp(data.updatedAt),
      };
    });
    rows.sort((a, b) => (b.monthKey || '').localeCompare(a.monthKey || ''));
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveFinanceSummary(
  summary: Omit<FinanceSummary, 'updatedAt' | 'updatedBy'>
): Promise<void> {
  const id = VALIDATION_LIMITS.ID_PATTERN.test(summary.id) ? summary.id : generateSafeId('sum');
  const path = `finance_summaries/${id}`;
  const payload = {
    periodLabel: sanitizeText(summary.periodLabel, VALIDATION_LIMITS.FINANCE.periodLabel),
    monthKey: sanitizeText(summary.monthKey, 20),
    totalIncome: Math.max(0, Number(summary.totalIncome) || 0),
    totalExpense: Math.max(0, Number(summary.totalExpense) || 0),
    netBalance: Number(summary.netBalance) || 0,
    tithesTotal: Math.max(0, Number(summary.tithesTotal) || 0),
    offeringsTotal: Math.max(0, Number(summary.offeringsTotal) || 0),
    donationsTotal: Math.max(0, Number(summary.donationsTotal) || 0),
    currency: summary.currency === 'USD' ? 'USD' : 'MZN',
    goalAmount: Math.max(0, Number(summary.goalAmount) || 0),
    goalLabel: sanitizeText(summary.goalLabel, VALIDATION_LIMITS.FINANCE.goalLabel),
    notes: sanitizeText(summary.notes, VALIDATION_LIMITS.FINANCE.notes),
    isPublished: Boolean(summary.isPublished),
    updatedBy: sanitizeText(auth.currentUser?.email || 'financial_admin', 160),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'finance_summaries', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteFinanceSummary(id: string): Promise<void> {
  const path = `finance_summaries/${id}`;
  try {
    await deleteDoc(doc(db, 'finance_summaries', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- REAL-TIME SYNCHRONIZATION SUBSCRIPTIONS ----------
// Bounded onSnapshot listeners optimized for Android memory, slow networks, and desktop sync.

export function subscribeToConversationsForAdmin(
  onNext: (rows: ConversationThread[]) => void,
  onError?: (error: Error) => void,
  maxItems = 250
): () => void {
  const q = query(collection(db, 'conversations'), limit(maxItems));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => {
        const data = d.data();
        return {
          ...(data as Omit<ConversationThread, 'id' | 'createdAt' | 'updatedAt' | 'lastMessageAt'>),
          id: d.id,
          createdAt: formatTimestamp(data.createdAt),
          updatedAt: formatTimestamp(data.updatedAt),
          lastMessageAt: formatTimestamp(data.lastMessageAt),
        };
      });
      rows.sort((a, b) => (b.lastMessageAt || b.createdAt || '').localeCompare(a.lastMessageAt || a.createdAt || ''));
      onNext(rows);
    },
    (error) => onError?.(error)
  );
}

export function subscribeToConversationsForMember(
  uid: string,
  onNext: (rows: ConversationThread[]) => void,
  onError?: (error: Error) => void,
  maxItems = 150
): () => void {
  const q = query(collection(db, 'conversations'), where('memberUid', '==', uid), limit(maxItems));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => {
        const data = d.data();
        return {
          ...(data as Omit<ConversationThread, 'id' | 'createdAt' | 'updatedAt' | 'lastMessageAt'>),
          id: d.id,
          createdAt: formatTimestamp(data.createdAt),
          updatedAt: formatTimestamp(data.updatedAt),
          lastMessageAt: formatTimestamp(data.lastMessageAt),
        };
      });
      rows.sort((a, b) => (b.lastMessageAt || b.createdAt || '').localeCompare(a.lastMessageAt || a.createdAt || ''));
      onNext(rows);
    },
    (error) => onError?.(error)
  );
}

export function subscribeToConversationReplies(
  threadId: string,
  onNext: (rows: ConversationReply[]) => void,
  onError?: (error: Error) => void,
  maxItems = 200
): () => void {
  const q = query(
    collection(db, 'conversations', threadId, 'replies'),
    orderBy('createdAt', 'asc'),
    limit(maxItems)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => {
        const data = d.data();
        return {
          ...(data as Omit<ConversationReply, 'id' | 'createdAt'>),
          id: d.id,
          createdAt: formatTimestamp(data.createdAt),
        };
      });
      onNext(rows);
    },
    (error) => onError?.(error)
  );
}

export function subscribeToNotificationsForAdmin(
  onNext: (rows: PortalNotification[]) => void,
  onError?: (error: Error) => void,
  maxItems = 100
): () => void {
  const q = query(collection(db, 'notifications'), where('targetRole', '==', 'admin'), limit(maxItems));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => {
        const data = d.data();
        return {
          ...(data as Omit<PortalNotification, 'id' | 'createdAt'>),
          id: d.id,
          createdAt: formatTimestamp(data.createdAt),
        };
      });
      rows.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onNext(rows);
    },
    (error) => onError?.(error)
  );
}

export function subscribeToNotificationsForMember(
  uid: string,
  onNext: (rows: PortalNotification[]) => void,
  onError?: (error: Error) => void,
  maxItems = 100
): () => void {
  const q = query(
    collection(db, 'notifications'),
    where('targetRole', '==', 'member'),
    where('targetUid', '==', uid),
    limit(maxItems)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => {
        const data = d.data();
        return {
          ...(data as Omit<PortalNotification, 'id' | 'createdAt'>),
          id: d.id,
          createdAt: formatTimestamp(data.createdAt),
        };
      });
      rows.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onNext(rows);
    },
    (error) => onError?.(error)
  );
}

export function subscribeToPrayerRequests(
  onNext: (rows: PrayerRequest[]) => void,
  onError?: (error: Error) => void,
  maxItems = 200
): () => void {
  const q = query(collection(db, 'prayer_requests'), orderBy('createdAt', 'desc'), limit(maxItems));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => {
        const data = d.data();
        return {
          ...(data as Omit<PrayerRequest, 'id' | 'createdAt' | 'updatedAt'>),
          id: d.id,
          createdAt: formatTimestamp(data.createdAt),
          updatedAt: formatTimestamp(data.updatedAt),
        };
      });
      onNext(rows);
    },
    (error) => onError?.(error)
  );
}

export function subscribeToContactMessages(
  onNext: (rows: ContactMessage[]) => void,
  onError?: (error: Error) => void,
  maxItems = 200
): () => void {
  const q = query(collection(db, 'contact_messages'), orderBy('createdAt', 'desc'), limit(maxItems));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => {
        const data = d.data();
        return {
          ...(data as Omit<ContactMessage, 'id' | 'createdAt' | 'updatedAt'>),
          id: d.id,
          createdAt: formatTimestamp(data.createdAt),
          updatedAt: formatTimestamp(data.updatedAt),
        };
      });
      onNext(rows);
    },
    (error) => onError?.(error)
  );
}

export function subscribeToAdminAnnouncements(
  onNext: (rows: Announcement[]) => void,
  onError?: (error: Error) => void,
  maxItems = 200
): () => void {
  const q = query(collection(db, 'announcements'), limit(maxItems));
  return onSnapshot(
    q,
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
      onNext(rows);
    },
    (error) => onError?.(error)
  );
}

export function subscribeToAdminLibraryDocuments(
  onNext: (rows: LibraryDocument[]) => void,
  onError?: (error: Error) => void,
  maxItems = 200
): () => void {
  const q = query(collection(db, 'library_documents'), limit(maxItems));
  return onSnapshot(
    q,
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
      onNext(rows);
    },
    (error) => onError?.(error)
  );
}

export function subscribeToAdminGalleryItems(
  onNext: (rows: GalleryItem[]) => void,
  onError?: (error: Error) => void,
  maxItems = 200
): () => void {
  const q = query(collection(db, 'gallery_items'), limit(maxItems));
  return onSnapshot(
    q,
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
      onNext(rows);
    },
    (error) => onError?.(error)
  );
}

export function subscribeToAdminTestimonials(
  onNext: (rows: Testimonial[]) => void,
  onError?: (error: Error) => void,
  maxItems = 200
): () => void {
  const q = query(collection(db, 'testimonials'), limit(maxItems));
  return onSnapshot(
    q,
    (snap) => {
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
      onNext(rows);
    },
    (error) => onError?.(error)
  );
}

export function subscribeToAdminUsers(
  onNext: (rows: AdminUserRecord[]) => void,
  onError?: (error: Error) => void,
  maxItems = 50
): () => void {
  const q = query(collection(db, 'admins'), limit(maxItems));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => {
        const data = d.data();
        return {
          ...(data as Omit<AdminUserRecord, 'createdAt'>),
          uid: d.id,
          createdAt: formatTimestamp(data.createdAt),
        };
      });
      onNext(rows);
    },
    (error) => onError?.(error)
  );
}

export function subscribeToFinanceTransactions(
  onNext: (rows: FinanceTransaction[]) => void,
  onError?: (error: Error) => void,
  maxItems = 500
): () => void {
  const q = query(collection(db, 'finance_transactions'), limit(maxItems));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => {
        const data = d.data();
        return {
          ...(data as Omit<FinanceTransaction, 'id' | 'createdAt' | 'updatedAt'>),
          id: d.id,
          amount: Number(data.amount) || 0,
          createdAt: formatTimestamp(data.createdAt),
          updatedAt: formatTimestamp(data.updatedAt),
        };
      });
      rows.sort((a, b) => (b.date || b.createdAt || '').localeCompare(a.date || a.createdAt || ''));
      onNext(rows);
    },
    (error) => onError?.(error)
  );
}

export function subscribeToFinanceSummaries(
  publishedOnly: boolean,
  onNext: (rows: FinanceSummary[]) => void,
  onError?: (error: Error) => void,
  maxItems = 50
): () => void {
  const q = publishedOnly
    ? query(collection(db, 'finance_summaries'), where('isPublished', '==', true), limit(maxItems))
    : query(collection(db, 'finance_summaries'), limit(maxItems));
  return onSnapshot(
    q,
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
      onNext(rows);
    },
    (error) => onError?.(error)
  );
}

export function subscribeToActivityLogs(
  onNext: (rows: ActivityLog[]) => void,
  onError?: (error: Error) => void,
  maxItems = 25
): () => void {
  const q = query(collection(db, 'activity_logs'), orderBy('createdAt', 'desc'), limit(maxItems));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => {
        const data = d.data();
        return {
          ...(data as Omit<ActivityLog, 'id' | 'createdAt'>),
          id: d.id,
          createdAt: formatTimestamp(data.createdAt),
        };
      });
      onNext(rows);
    },
    (error) => onError?.(error)
  );
}

