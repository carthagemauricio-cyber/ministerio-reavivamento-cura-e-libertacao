import { updateProfile } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
  type UploadTask,
} from 'firebase/storage';
import { auth, db, FIREBASE_PROJECT_ID, FIREBASE_STORAGE_BUCKET, storage } from '../firebase';
import {
  decodeImageFile,
  DEFAULT_MAX_PROFILE_INPUT_BYTES,
  getFileExtension,
  IMAGE_EXTENSIONS,
  IMAGE_MIME_TYPES,
  sanitizeSvgFile,
  sniffImageFormat,
  SUPPORTED_IMAGE_FORMATS_LABEL,
} from '../utils/imageProcessing';

export const MAX_PROFILE_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB final uploaded profile.jpg (matches storage.rules)
export const MAX_PROFILE_INPUT_BYTES = DEFAULT_MAX_PROFILE_INPUT_BYTES; // 15 MB source photo before resizing
export const ALLOWED_PHOTO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const PROFILE_PHOTO_OUTPUT_SIZE = 640;
export const PROFILE_PHOTO_JPEG_QUALITY = 0.88;

export type UploadStage = 'preparing' | 'uploading' | 'saving_profile';

export interface PhotoCropState {
  zoom: number; // 1 to 3
  offsetX: number; // -1 to 1 (fraction of half-overflow)
  offsetY: number; // -1 to 1
}

export interface ProfilePhotoMetadata {
  photoURL: string;
  photoPath: string;
  photoUpdatedAt: number;
}

interface TaggedPhotoError extends Error {
  code?: string;
  stage?: 'storage' | 'firestore' | 'auth' | 'validation';
  customData?: { serverResponse?: string };
}

function createTaggedError(
  message: string,
  code: string,
  stage: 'storage' | 'firestore' | 'auth' | 'validation'
): TaggedPhotoError {
  return Object.assign(new Error(message), { code, stage });
}

function wrapFirestoreError(err: unknown): TaggedPhotoError {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const msg = err instanceof Error ? err.message : String(err || 'Firestore error');
  return Object.assign(new Error(msg), { code, stage: 'firestore' as const });
}

export function getMemberPhotoPath(uid: string): string {
  return `profile-photos/${uid}/profile.jpg`;
}

export function appendPhotoCacheBust(url: string | undefined, updatedAt?: number): string {
  if (!url) return '';
  if (!updatedAt) return url;
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}v=${updatedAt}`;
}

export function validateProfilePhotoFile(
  file: File,
  lang: 'pt' | 'en' = 'pt'
): string | null {
  const mime = (file.type || '').toLowerCase();
  const ext = getFileExtension(file.name);
  const allowedByExt = IMAGE_EXTENSIONS.has(ext);
  const allowedByMime = (IMAGE_MIME_TYPES as readonly string[]).includes(mime) || mime.startsWith('image/');

  if (!allowedByMime && !allowedByExt) {
    return lang === 'en'
      ? `Unsupported image format. Accepted: ${SUPPORTED_IMAGE_FORMATS_LABEL}.`
      : `Formato de imagem não suportado. Formatos aceites: ${SUPPORTED_IMAGE_FORMATS_LABEL}.`;
  }

  if (file.size === 0) {
    return lang === 'en'
      ? 'The selected file is empty. Please choose another image.'
      : 'O ficheiro seleccionado está vazio. Escolha outra imagem.';
  }

  if (file.size > MAX_PROFILE_INPUT_BYTES) {
    const mb = Math.round(MAX_PROFILE_INPUT_BYTES / (1024 * 1024));
    return lang === 'en'
      ? `Image exceeds the ${mb} MB limit. Please choose a smaller photograph.`
      : `A imagem excede o limite de ${mb} MB. Escolha uma fotografia mais pequena.`;
  }

  return null;
}

export async function validateAndSanitizeProfilePhoto(
  file: File,
  lang: 'pt' | 'en' = 'pt'
): Promise<{ file: File; format: string }> {
  const quickErr = validateProfilePhotoFile(file, lang);
  if (quickErr) {
    throw createTaggedError(quickErr, 'validation/unsupported-format', 'validation');
  }

  const signature = await sniffImageFormat(file);
  if (!signature) {
    throw createTaggedError(
      lang === 'en'
        ? `Invalid or corrupted image file. Accepted: ${SUPPORTED_IMAGE_FORMATS_LABEL}.`
        : `O ficheiro seleccionado não é uma imagem válida. Formatos aceites: ${SUPPORTED_IMAGE_FORMATS_LABEL}.`,
      'validation/unsupported-format',
      'validation'
    );
  }

  if (signature.format === 'SVG') {
    const sanitized = await sanitizeSvgFile(file, lang);
    return { file: sanitized, format: 'SVG' };
  }

  return { file, format: signature.format };
}

/**
 * Computes source draw rect for a square crop with zoom & normalized offset [-1, 1].
 * Preserves aspect ratio cleanly with zero stretching or distortion.
 */
export function computeSquareCropRect(
  naturalWidth: number,
  naturalHeight: number,
  targetSize: number,
  crop: PhotoCropState
): { sx: number; sy: number; sw: number; sh: number; dx: number; dy: number; dw: number; dh: number } {
  const zoom = Math.min(3, Math.max(1, crop.zoom || 1));
  const baseScale = Math.max(targetSize / naturalWidth, targetSize / naturalHeight);
  const scale = baseScale * zoom;

  const renderedW = naturalWidth * scale;
  const renderedH = naturalHeight * scale;

  const maxOffsetX = Math.max(0, (renderedW - targetSize) / 2);
  const maxOffsetY = Math.max(0, (renderedH - targetSize) / 2);

  const clampedX = Math.max(-1, Math.min(1, crop.offsetX || 0));
  const clampedY = Math.max(-1, Math.min(1, crop.offsetY || 0));

  const dx = (targetSize - renderedW) / 2 + clampedX * maxOffsetX;
  const dy = (targetSize - renderedH) / 2 + clampedY * maxOffsetY;

  return {
    sx: 0,
    sy: 0,
    sw: naturalWidth,
    sh: naturalHeight,
    dx,
    dy,
    dw: renderedW,
    dh: renderedH,
  };
}

export async function cropAndCompressProfileImage(
  file: File,
  crop: PhotoCropState,
  outputSize = PROFILE_PHOTO_OUTPUT_SIZE,
  quality = PROFILE_PHOTO_JPEG_QUALITY
): Promise<Blob> {
  let decoded;
  try {
    decoded = await decodeImageFile(file);
  } catch {
    throw createTaggedError('IMAGE_LOAD_FAILED', 'validation/image-load-failed', 'validation');
  }

  try {
    if (!decoded.width || !decoded.height) {
      throw createTaggedError('IMAGE_LOAD_FAILED', 'validation/image-load-failed', 'validation');
    }

    const canvas = document.createElement('canvas');
    canvas.width = outputSize;
    canvas.height = outputSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw createTaggedError('CANVAS_UNAVAILABLE', 'validation/canvas-unavailable', 'validation');
    }

    // Fill with crisp white backdrop in case a transparent PNG/WebP/SVG is uploaded
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, outputSize, outputSize);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const rect = computeSquareCropRect(decoded.width, decoded.height, outputSize, crop);
    decoded.draw(ctx, rect.sx, rect.sy, rect.sw, rect.sh, rect.dx, rect.dy, rect.dw, rect.dh);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((result) => resolve(result), 'image/jpeg', quality)
    );
    if (!blob || blob.size === 0) {
      throw createTaggedError('COMPRESSION_FAILED', 'validation/compression-failed', 'validation');
    }
    return blob;
  } finally {
    decoded.cleanup();
  }
}

export function mapStorageError(error: unknown, lang: 'pt' | 'en' = 'pt'): string {
  const errObj = typeof error === 'object' && error !== null ? (error as TaggedPhotoError) : null;
  const code = String(errObj?.code || '');
  const stage = errObj?.stage;
  const serverResponse = String(errObj?.customData?.serverResponse || '').toLowerCase();
  const message = (error instanceof Error ? error.message : String(error || '')).toLowerCase();
  const combined = `${message} ${serverResponse}`;

  // 1. User cancellation / upload interrupted
  if (code === 'storage/canceled') {
    return lang === 'en'
      ? 'Upload was cancelled before completion.'
      : 'O carregamento foi cancelado antes de terminar.';
  }
  if (code === 'storage/invalid-checksum' || code === 'storage/server-file-wrong-size') {
    return lang === 'en'
      ? 'The upload was interrupted. Please try sending the photograph again.'
      : 'O envio foi interrompido. Tente carregar a fotografia novamente.';
  }

  // 2. Authentication errors
  if (
    code === 'storage/unauthenticated' ||
    code === 'unauthenticated' ||
    code === 'auth/user-token-expired' ||
    code === 'auth/requires-recent-login'
  ) {
    return lang === 'en'
      ? 'Your session has expired. Please sign in again to save your photo.'
      : 'A sua sessão expirou ou não está autenticado. Inicie sessão novamente para guardar a fotografia.';
  }

  // 3. Firestore profile update errors
  if (stage === 'firestore') {
    if (code === 'permission-denied') {
      return lang === 'en'
        ? 'Your photo was uploaded, but permission was denied when updating your profile in Firestore.'
        : 'A foto foi enviada, mas não foi possível actualizar o perfil por falta de permissão na base de dados (Firestore).';
    }
    if (code === 'not-found' || combined.includes('database (default) does not exist')) {
      return lang === 'en'
        ? `Your photo was uploaded, but the Firestore database does not exist yet in project "${FIREBASE_PROJECT_ID}".`
        : `A foto foi enviada, mas a base de dados Cloud Firestore ainda não foi criada no projecto "${FIREBASE_PROJECT_ID}".`;
    }
    if (code === 'unavailable' || combined.includes('offline') || combined.includes('network')) {
      return lang === 'en'
        ? 'Your photo was uploaded, but updating your profile failed due to a connection error. Please try again.'
        : 'A foto foi enviada, mas falhou a actualização do perfil por erro de ligação. Tente novamente.';
    }
    return lang === 'en'
      ? 'Failed to save the photo link to your profile in Firestore. Please try again.'
      : 'Falha ao guardar a ligação da fotografia no seu perfil (Firestore). Tente novamente.';
  }

  // 4. Permission denied in Storage
  if (code === 'storage/unauthorized') {
    return lang === 'en'
      ? 'Permission denied by Firebase Storage. Confirm you are signed in as the account owner and that Storage rules are published.'
      : 'Permissão negada pelo Firebase Storage. Confirme que iniciou sessão na sua própria conta e que as regras de segurança do Storage estão publicadas.';
  }

  // 5. Storage bucket not configured / not activated yet (Firebase SDK returns storage/unknown with HTTP 404)
  if (code === 'storage/no-default-bucket') {
    return lang === 'en'
      ? 'The Firebase Storage bucket is not configured in the application.'
      : 'O bucket do Firebase Storage não está configurado na aplicação.';
  }
  if (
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
      ? `Firebase Storage bucket "${FIREBASE_STORAGE_BUCKET || FIREBASE_PROJECT_ID}" was not found. Activate Firebase Storage in the Firebase Console for project "${FIREBASE_PROJECT_ID}".`
      : `O serviço Firebase Storage ("${FIREBASE_STORAGE_BUCKET || FIREBASE_PROJECT_ID}") ainda não está activado. Active o Storage na Consola Firebase do projecto "${FIREBASE_PROJECT_ID}" e publique as regras de segurança.`;
  }

  // 6. Network / offline errors
  if (
    code === 'storage/retry-limit-exceeded' ||
    code === 'network-offline' ||
    (typeof navigator !== 'undefined' && navigator.onLine === false) ||
    combined.includes('network') ||
    combined.includes('offline') ||
    combined.includes('failed to fetch')
  ) {
    return lang === 'en'
      ? 'Network connection failed during upload. Check your internet connection and try again.'
      : 'Falha na ligação à internet durante o carregamento. Verifique a sua rede e tente novamente.';
  }

  // 7. File size / quota errors
  if (code === 'validation/file-too-large') {
    return lang === 'en'
      ? 'The image exceeds the 5 MB limit. Please choose a smaller photograph.'
      : 'A imagem excede o limite de 5 MB. Escolha uma fotografia mais pequena.';
  }
  if (code === 'storage/quota-exceeded') {
    return lang === 'en'
      ? 'Storage quota exceeded. Please contact the ministry administrator.'
      : 'Limite de armazenamento atingido. Contacte a administração do ministério.';
  }

  // 8. Unsupported / corrupted image format
  if (
    code === 'storage/invalid-format' ||
    code === 'storage/invalid-argument' ||
    code === 'validation/image-load-failed' ||
    code === 'validation/unsupported-format' ||
    combined.includes('image_load_failed')
  ) {
    if (error instanceof Error && error.message && error.message !== 'IMAGE_LOAD_FAILED' && error.message !== 'Unsupported MIME type') {
      return error.message;
    }
    return lang === 'en'
      ? `Unsupported or unreadable image on this browser. Accepted: ${SUPPORTED_IMAGE_FORMATS_LABEL} (if HEIC/TIFF fails, export as JPG, PNG or WebP).`
      : `Formato não suportado ou ilegível neste navegador. Formatos aceites: ${SUPPORTED_IMAGE_FORMATS_LABEL} (se HEIC/TIFF falhar, exporte como JPG, PNG ou WebP).`;
  }

  if (code === 'validation/canvas-unavailable' || code === 'validation/compression-failed') {
    return lang === 'en'
      ? 'Could not process the selected image on this device. Please try another photograph.'
      : 'Não foi possível preparar esta imagem neste dispositivo. Tente outra fotografia.';
  }

  // 9. Unknown Storage error (commonly thrown by SDK when the bucket returns HTTP 404 before activation)
  if (code === 'storage/unknown') {
    return lang === 'en'
      ? `Firebase Storage could not complete the upload to "${FIREBASE_STORAGE_BUCKET}". Open Firebase Console → Build → Storage → Get Started to create the bucket and publish storage.rules.`
      : `O Firebase Storage não conseguiu concluir o envio para "${FIREBASE_STORAGE_BUCKET}". Abra a Consola Firebase → Build → Storage → Get Started para criar o bucket e publique as regras (storage.rules).`;
  }

  return lang === 'en'
    ? 'Could not upload your profile photo. Please verify your connection and try again.'
    : 'Não foi possível concluir o envio da fotografia de perfil. Verifique a ligação e tente novamente.';
}

async function persistMemberPhotoMetadata(params: {
  uid: string;
  displayName?: string;
  email?: string;
  preferredLanguage?: 'pt' | 'en';
  photoURL: string;
  photoPath: string;
  photoUpdatedAt: number;
}): Promise<void> {
  try {
    const memberRef = doc(db, 'members', params.uid);
    const existing = await getDoc(memberRef);

    if (existing.exists()) {
      await updateDoc(memberRef, {
        photoURL: params.photoURL,
        photoPath: params.photoPath,
        photoUpdatedAt: params.photoUpdatedAt,
        updatedAt: serverTimestamp(),
      });
    } else {
      const cleanEmail = (params.email || auth.currentUser?.email || '').trim().slice(0, 160);
      const cleanName = (
        params.displayName ||
        auth.currentUser?.displayName ||
        cleanEmail.split('@')[0] ||
        'Membro'
      )
        .trim()
        .slice(0, 120);

      await setDoc(memberRef, {
        uid: params.uid,
        displayName: cleanName,
        email: cleanEmail,
        phone: '',
        photoURL: params.photoURL,
        photoPath: params.photoPath,
        photoUpdatedAt: params.photoUpdatedAt,
        preferredLanguage: params.preferredLanguage === 'en' ? 'en' : 'pt',
        status: 'active',
        role: 'member',
        joinedAt: new Date().toISOString().slice(0, 10),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    throw wrapFirestoreError(err);
  }
}

export function uploadMemberProfilePhoto(params: {
  uid: string;
  blob: Blob;
  displayName?: string;
  email?: string;
  preferredLanguage?: 'pt' | 'en';
  onProgress?: (percent: number) => void;
  onStageChange?: (stage: UploadStage) => void;
  onTaskCreated?: (task: UploadTask) => void;
}): Promise<ProfilePhotoMetadata> {
  if (!FIREBASE_STORAGE_BUCKET) {
    return Promise.reject(
      createTaggedError('Storage bucket not configured', 'storage/no-default-bucket', 'storage')
    );
  }

  const currentUser = auth.currentUser;
  if (!currentUser) {
    return Promise.reject(
      createTaggedError('User not authenticated', 'storage/unauthenticated', 'auth')
    );
  }
  if (currentUser.uid !== params.uid) {
    return Promise.reject(
      createTaggedError('UID mismatch', 'storage/unauthorized', 'auth')
    );
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return Promise.reject(
      createTaggedError('Device is offline', 'network-offline', 'storage')
    );
  }

  if (!params.blob || params.blob.size === 0) {
    return Promise.reject(
      createTaggedError('Empty image blob', 'validation/image-load-failed', 'validation')
    );
  }
  if (params.blob.size > MAX_PROFILE_PHOTO_BYTES) {
    return Promise.reject(
      createTaggedError('File exceeds 5 MB limit', 'validation/file-too-large', 'validation')
    );
  }
  const normalizedType = (params.blob.type || 'image/jpeg').toLowerCase();
  if (!(ALLOWED_PHOTO_MIME_TYPES as readonly string[]).includes(normalizedType)) {
    return Promise.reject(
      createTaggedError('Unsupported MIME type', 'validation/unsupported-format', 'validation')
    );
  }

  const photoPath = getMemberPhotoPath(params.uid);
  const storageRef = ref(storage, photoPath);

  params.onStageChange?.('uploading');

  const task = uploadBytesResumable(storageRef, params.blob, {
    contentType: normalizedType,
    cacheControl: 'public, max-age=300',
    customMetadata: {
      ownerUid: params.uid,
      updatedAt: String(Date.now()),
    },
  });

  params.onTaskCreated?.(task);

  return new Promise<ProfilePhotoMetadata>((resolve, reject) => {
    let settled = false;

    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          const pct = Math.min(95, Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 95));
          params.onProgress?.(pct);
        }
      },
      (err) => {
        if (settled) return;
        settled = true;
        reject(err);
      },
      async () => {
        if (settled) return;
        try {
          params.onStageChange?.('saving_profile');
          params.onProgress?.(96);

          const downloadURL = await getDownloadURL(task.snapshot.ref);
          const photoUpdatedAt = Date.now();

          await persistMemberPhotoMetadata({
            uid: params.uid,
            displayName: params.displayName,
            email: params.email,
            preferredLanguage: params.preferredLanguage,
            photoURL: downloadURL,
            photoPath,
            photoUpdatedAt,
          });

          // Mirror URL onto Firebase Auth profile cleanly (non-fatal if restricted)
          try {
            if (auth.currentUser && auth.currentUser.uid === params.uid) {
              await updateProfile(auth.currentUser, { photoURL: downloadURL });
            }
          } catch {
            // Firestore remains the single source of truth
          }

          settled = true;
          params.onProgress?.(100);
          resolve({ photoURL: downloadURL, photoPath, photoUpdatedAt });
        } catch (err) {
          settled = true;
          reject(err);
        }
      }
    );
  });
}

export async function removeMemberProfilePhoto(params: {
  uid: string;
  displayName?: string;
  email?: string;
  preferredLanguage?: 'pt' | 'en';
}): Promise<ProfilePhotoMetadata> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw createTaggedError('User not authenticated', 'storage/unauthenticated', 'auth');
  }
  if (currentUser.uid !== params.uid) {
    throw createTaggedError('UID mismatch', 'storage/unauthorized', 'auth');
  }

  if (FIREBASE_STORAGE_BUCKET) {
    const photoPath = getMemberPhotoPath(params.uid);
    const storageRef = ref(storage, photoPath);

    try {
      await deleteObject(storageRef);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      // Ignore missing object so Firestore metadata still clears cleanly
      if (code !== 'storage/object-not-found') {
        throw err;
      }
    }
  }

  const photoUpdatedAt = Date.now();
  await persistMemberPhotoMetadata({
    uid: params.uid,
    displayName: params.displayName,
    email: params.email,
    preferredLanguage: params.preferredLanguage,
    photoURL: '',
    photoPath: '',
    photoUpdatedAt,
  });

  try {
    if (auth.currentUser && auth.currentUser.uid === params.uid) {
      await updateProfile(auth.currentUser, { photoURL: '' });
    }
  } catch {
    // Non-fatal
  }

  return { photoURL: '', photoPath: '', photoUpdatedAt };
}
