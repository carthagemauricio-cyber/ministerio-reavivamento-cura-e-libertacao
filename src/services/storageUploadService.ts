import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
  type UploadTask,
} from 'firebase/storage';
import { auth, FIREBASE_PROJECT_ID, FIREBASE_STORAGE_BUCKET, storage } from '../firebase';

export type StorageFolder = 'gallery' | 'library' | 'site-assets' | 'member-attachments';

export const STORAGE_EXT_MIME_MAP: Record<string, { type: string; mime: string }> = {
  pdf: { type: 'PDF', mime: 'application/pdf' },
  doc: { type: 'DOC', mime: 'application/msword' },
  docx: {
    type: 'DOCX',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
  ppt: { type: 'PPT', mime: 'application/vnd.ms-powerpoint' },
  pptx: {
    type: 'PPTX',
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  },
  xls: { type: 'XLS', mime: 'application/vnd.ms-excel' },
  xlsx: {
    type: 'XLSX',
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  },
  mp3: { type: 'MP3', mime: 'audio/mpeg' },
  mp4: { type: 'MP4', mime: 'video/mp4' },
  webm: { type: 'WEBM', mime: 'video/webm' },
  jpg: { type: 'JPG', mime: 'image/jpeg' },
  jpeg: { type: 'JPEG', mime: 'image/jpeg' },
  png: { type: 'PNG', mime: 'image/png' },
  webp: { type: 'WEBP', mime: 'image/webp' },
};

export interface FirebaseUploadResult<T extends string = string> {
  fileId: string;
  fileName: string;
  fileType: T;
  mimeType: string;
  fileSize: number;
  fileUrl: string;
  storagePath: string;
  visibility: 'public' | 'members' | 'private';
}

export function isFirebaseStorageUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  return (
    url.includes('firebasestorage.googleapis.com') ||
    url.includes('.firebasestorage.app') ||
    url.startsWith('gs://')
  );
}

export function extractStoragePathFromUrl(url: string): string | null {
  try {
    if (url.startsWith('gs://')) {
      const idx = url.indexOf('/', 5);
      return idx > -1 ? url.slice(idx + 1) : null;
    }
    const parsed = new URL(url);
    const match = parsed.pathname.match(/\/o\/(.+)$/);
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

export function mapStorageServiceError(err: unknown, lang: 'pt' | 'en' = 'pt'): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const serverResponse =
    typeof err === 'object' && err !== null && 'customData' in err
      ? String((err as { customData?: { serverResponse?: unknown } }).customData?.serverResponse || '').toLowerCase()
      : '';
  const message = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  const combined = `${message} ${serverResponse}`;

  if (code === 'storage/canceled') {
    return lang === 'en' ? 'Upload cancelled.' : 'Carregamento cancelado.';
  }
  if (code === 'storage/unauthenticated') {
    return lang === 'en'
      ? 'Please sign in again before uploading files.'
      : 'A sua sessão expirou. Inicie sessão novamente antes de carregar ficheiros.';
  }
  if (code === 'storage/unauthorized') {
    return lang === 'en'
      ? 'Permission denied by Firebase Storage rules. Confirm your account role and published storage.rules.'
      : 'Permissão negada pelas regras do Firebase Storage. Confirme o seu perfil e se as regras (storage.rules) estão publicadas.';
  }
  if (
    code === 'storage/no-default-bucket' ||
    code === 'storage/bucket-not-found' ||
    code === 'storage/project-not-found' ||
    code === 'storage/object-not-found' ||
    (code === 'storage/unknown' &&
      (combined.includes('404') ||
        combined.includes('not found') ||
        combined.includes('bucket') ||
        combined.includes('does not exist')))
  ) {
    return lang === 'en'
      ? `Firebase Storage bucket "${FIREBASE_STORAGE_BUCKET}" has not been created yet in project "${FIREBASE_PROJECT_ID}". Open Firebase Console → Build → Storage → Get Started and publish storage.rules.`
      : `O bucket do Firebase Storage ("${FIREBASE_STORAGE_BUCKET}") ainda não existe no projecto "${FIREBASE_PROJECT_ID}". Abra a Consola Firebase → Build → Storage → Get Started e publique o ficheiro storage.rules.`;
  }
  if (code === 'storage/retry-limit-exceeded' || combined.includes('network') || combined.includes('offline')) {
    return lang === 'en'
      ? 'Network error during upload. Check your internet connection and retry.'
      : 'Erro de rede durante o carregamento. Verifique a ligação à internet e tente novamente.';
  }
  if (code === 'storage/quota-exceeded') {
    return lang === 'en'
      ? 'Storage quota exceeded. Contact the ministry administrator.'
      : 'Limite de armazenamento atingido. Contacte a administração do ministério.';
  }
  if (code === 'storage/unknown') {
    return lang === 'en'
      ? `Firebase Storage could not complete the upload to "${FIREBASE_STORAGE_BUCKET}". Confirm the bucket is created (Build → Storage → Get Started) and storage.rules are published.`
      : `O Firebase Storage não conseguiu concluir o envio para "${FIREBASE_STORAGE_BUCKET}". Confirme que o bucket foi criado (Build → Storage → Get Started) e que as regras (storage.rules) estão publicadas.`;
  }
  return lang === 'en'
    ? 'Could not upload the file to Firebase Storage. Please try again.'
    : 'Não foi possível carregar o ficheiro no Firebase Storage. Tente novamente.';
}

export async function uploadToFirebaseStorage<T extends string = string>(params: {
  file: File;
  folder: StorageFolder;
  fileId: string;
  visibility?: 'public' | 'members' | 'private';
  maxSizeBytes?: number;
  onProgress?: (percent: number) => void;
  onTaskCreated?: (task: UploadTask) => void;
}): Promise<FirebaseUploadResult<T>> {
  const user = auth.currentUser;
  if (!user) {
    throw Object.assign(new Error('Autenticação necessária para carregar ficheiros.'), {
      code: 'storage/unauthenticated',
    });
  }
  if (!FIREBASE_STORAGE_BUCKET) {
    throw Object.assign(new Error('Bucket do Firebase Storage não configurado.'), {
      code: 'storage/no-default-bucket',
    });
  }

  const maxBytes = params.maxSizeBytes ?? 50 * 1024 * 1024;
  if (params.file.size === 0) {
    throw new Error('O ficheiro seleccionado está vazio.');
  }
  if (params.file.size > maxBytes) {
    const limitMb = Math.round(maxBytes / (1024 * 1024));
    throw new Error(`O ficheiro excede o limite máximo permitido de ${limitMb} MB.`);
  }

  const rawExt = (params.file.name.split('.').pop() || '').toLowerCase();
  const spec = STORAGE_EXT_MIME_MAP[rawExt];
  if (!spec) {
    throw new Error(
      'Formato de ficheiro não suportado. Formatos aceites: JPG, JPEG, PNG, WEBP, MP4, WEBM, PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, MP3.'
    );
  }

  const safeExt = rawExt === 'jpeg' ? 'jpg' : rawExt;
  const safeId = params.fileId.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
  const storagePath =
    params.folder === 'member-attachments'
      ? `${params.folder}/${user.uid}/${safeId}.${safeExt}`
      : `${params.folder}/${safeId}.${safeExt}`;

  const storageRef = ref(storage, storagePath);
  const contentType = spec.mime;
  const task = uploadBytesResumable(storageRef, params.file, {
    contentType,
    cacheControl: params.visibility === 'public' ? 'public, max-age=3600' : 'private, max-age=300',
    customMetadata: {
      ownerUid: user.uid,
      visibility: params.visibility || 'public',
      updatedAt: String(Date.now()),
    },
  });

  params.onTaskCreated?.(task);

  const downloadURL = await new Promise<string>((resolve, reject) => {
    let settled = false;
    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0 && params.onProgress) {
          const pct = Math.min(98, Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 98));
          params.onProgress(pct);
        }
      },
      (err) => {
        if (settled) return;
        settled = true;
        reject(new Error(mapStorageServiceError(err)));
      },
      async () => {
        if (settled) return;
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          settled = true;
          params.onProgress?.(100);
          resolve(url);
        } catch (err) {
          settled = true;
          reject(new Error(mapStorageServiceError(err)));
        }
      }
    );
  });

  return {
    fileId: safeId,
    fileName: params.file.name.slice(0, 200),
    fileType: spec.type as T,
    mimeType: contentType,
    fileSize: params.file.size,
    fileUrl: downloadURL,
    storagePath,
    visibility: params.visibility || 'public',
  };
}

export async function deleteFromFirebaseStorage(pathOrUrl: string): Promise<void> {
  if (!pathOrUrl || !FIREBASE_STORAGE_BUCKET) return;
  const storagePath = isFirebaseStorageUrl(pathOrUrl)
    ? extractStoragePathFromUrl(pathOrUrl)
    : pathOrUrl;
  if (!storagePath) return;

  try {
    await deleteObject(ref(storage, storagePath));
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (code !== 'storage/object-not-found') {
      throw err;
    }
  }
}
