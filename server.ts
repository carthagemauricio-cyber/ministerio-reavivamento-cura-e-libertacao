import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { cert, getApp, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import multer from 'multer';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Match Firebase Admin projectId to the connected client Firebase project for ID token verification
const DEFAULT_FIREBASE_PROJECT_ID = 'reavivamento-cura-e-libertacao';
const firebaseProjectId = process.env.FIREBASE_PROJECT_ID?.trim() || DEFAULT_FIREBASE_PROJECT_ID;

function buildAdminInitOptions() {
  const inlineJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (inlineJson) {
    try {
      const parsed = JSON.parse(inlineJson) as ServiceAccount;
      return { credential: cert(parsed), projectId: firebaseProjectId };
    } catch {
      console.warn('Invalid FIREBASE_SERVICE_ACCOUNT_JSON; falling back to default project config.');
    }
  }
  const credPath = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
  if (credPath && fs.existsSync(credPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(credPath, 'utf-8')) as ServiceAccount;
      return { credential: cert(parsed), projectId: firebaseProjectId };
    } catch {
      console.warn('Could not read GOOGLE_APPLICATION_CREDENTIALS; falling back to default project config.');
    }
  }
  return { projectId: firebaseProjectId };
}

const adminApp = getApps().length
  ? getApp()
  : initializeApp(buildAdminInitOptions());
const adminAuth = getAuth(adminApp);

// Storage paths with strict directory confinement
const STORAGE_ROOT = path.resolve(process.cwd(), 'storage');
const FILES_DIR = path.resolve(STORAGE_ROOT, 'uploads');
const META_DIR = path.resolve(STORAGE_ROOT, 'meta');
const ALLOWLIST_FILE = path.resolve(STORAGE_ROOT, 'admins-allowlist.json');
const TX_CACHE_FILE = path.resolve(STORAGE_ROOT, 'translation-cache.json');
const TX_CACHE_MAX = 5000;

fs.mkdirSync(FILES_DIR, { recursive: true });
fs.mkdirSync(META_DIR, { recursive: true });

// Translation cache (persisted on disk)
const txCache = new Map<string, string>();
function loadTxCache(): void {
  if (!fs.existsSync(TX_CACHE_FILE)) return;
  try {
    const raw = JSON.parse(fs.readFileSync(TX_CACHE_FILE, 'utf-8')) as Record<string, string>;
    if (raw && typeof raw === 'object') {
      for (const [k, v] of Object.entries(raw)) {
        if (typeof v === 'string') txCache.set(k, v);
      }
    }
  } catch {
    // Ignore corrupt cache file
  }
}
loadTxCache();

let txSaveTimer: NodeJS.Timeout | null = null;
function scheduleTxCacheSave(): void {
  if (txSaveTimer) return;
  txSaveTimer = setTimeout(() => {
    txSaveTimer = null;
    try {
      while (txCache.size > TX_CACHE_MAX) {
        const oldestKey = txCache.keys().next().value;
        if (!oldestKey) break;
        txCache.delete(oldestKey);
      }
      const obj = Object.fromEntries(txCache.entries());
      const tmp = `${TX_CACHE_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(obj), 'utf-8');
      fs.renameSync(tmp, TX_CACHE_FILE);
    } catch {
      // Non-fatal cache persistence failure
    }
  }, 1500);
}

function getTxCacheKey(targetLang: 'en' | 'pt', text: string): string {
  return crypto.createHash('sha256').update(`${targetLang}:${text}`).digest('hex').slice(0, 32);
}

// Lightweight per-IP rate limiter for translation endpoint
const txRateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkTxRateLimit(ip: string): boolean {
  const now = Date.now();
  const bucket = txRateBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    txRateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (bucket.count >= 60) return false;
  bucket.count += 1;
  return true;
}

function getGeminiClient(): GoogleGenAI | null {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const BOOTSTRAPPED_ADMIN_EMAIL = 'carthagemauricio@gmail.com';

function loadExtraAdminEmails(): string[] {
  const envEmails = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  let persistedEmails: string[] = [];
  if (fs.existsSync(ALLOWLIST_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(ALLOWLIST_FILE, 'utf-8')) as unknown;
      if (Array.isArray(parsed)) {
        persistedEmails = parsed
          .filter((item): item is string => typeof item === 'string')
          .map((e) => e.trim().toLowerCase());
      }
    } catch {
      persistedEmails = [];
    }
  }

  return Array.from(new Set([BOOTSTRAPPED_ADMIN_EMAIL, ...envEmails, ...persistedEmails]));
}

function saveExtraAdminEmails(emails: string[]): void {
  const sanitized = Array.from(
    new Set(
      emails
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e.includes('@') && e.length <= 160)
    )
  );
  if (!sanitized.includes(BOOTSTRAPPED_ADMIN_EMAIL)) {
    sanitized.unshift(BOOTSTRAPPED_ADMIN_EMAIL);
  }
  fs.writeFileSync(ALLOWLIST_FILE, JSON.stringify(sanitized, null, 2), 'utf-8');
}

interface VerifiedAdmin {
  uid: string;
  email: string;
}

const VALID_STAFF_ROLES = new Set(['super_admin', 'admin', 'content_manager', 'financial_admin', 'editor']);

function resolveRoleFromToken(decoded: {
  email?: string;
  email_verified?: boolean;
  rootAdmin?: unknown;
  superAdmin?: unknown;
  role?: unknown;
}): string {
  // Cryptographically signed custom claims do not depend on email verification
  if (
    decoded.rootAdmin === true ||
    decoded.superAdmin === true ||
    decoded.role === 'super_admin' ||
    decoded.role === 'superadmin'
  ) {
    return 'super_admin';
  }
  if (typeof decoded.role === 'string' && VALID_STAFF_ROLES.has(decoded.role)) {
    return decoded.role;
  }
  // Never grant administrator access from an unverified email address
  if (!decoded.email || decoded.email_verified !== true) {
    return 'member';
  }
  const email = decoded.email.toLowerCase();
  if (email === BOOTSTRAPPED_ADMIN_EMAIL) {
    return 'super_admin';
  }
  const allowlist = loadExtraAdminEmails();
  if (allowlist.includes(email)) {
    return 'admin';
  }
  return 'member';
}

async function verifyAdminFromHeader(req: Request): Promise<VerifiedAdmin | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return null;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const role = resolveRoleFromToken(decoded);
    if (!VALID_STAFF_ROLES.has(role)) {
      return null;
    }
    return { uid: decoded.uid, email: (decoded.email || '').toLowerCase() };
  } catch {
    return null;
  }
}

async function verifyAnySignedInUser(req: Request): Promise<{ uid: string; email?: string } | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    return { uid: decoded.uid, email: decoded.email };
  } catch {
    return null;
  }
}

async function requireAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  const admin = await verifyAdminFromHeader(req);
  if (!admin) {
    res.status(403).json({ error: 'Acesso reservado a administradores autorizados.' });
    return;
  }
  (req as Request & { adminUser?: VerifiedAdmin }).adminUser = admin;
  next();
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

function resolveConfinedPath(baseDir: string, fileName: string): string | null {
  const resolved = path.resolve(baseDir, fileName);
  if (!resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolved;
}

const ALLOWED_EXTENSION_MAP: Record<string, { type: string; mimes: string[] }> = {
  '.pdf': { type: 'PDF', mimes: ['application/pdf'] },
  '.doc': { type: 'DOC', mimes: ['application/msword'] },
  '.docx': {
    type: 'DOCX',
    mimes: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  },
  '.ppt': { type: 'PPT', mimes: ['application/vnd.ms-powerpoint'] },
  '.pptx': {
    type: 'PPTX',
    mimes: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  },
  '.xls': { type: 'XLS', mimes: ['application/vnd.ms-excel'] },
  '.xlsx': {
    type: 'XLSX',
    mimes: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  },
  '.mp3': { type: 'MP3', mimes: ['audio/mpeg', 'audio/mp3'] },
  '.mp4': { type: 'MP4', mimes: ['video/mp4'] },
  '.webm': { type: 'WEBM', mimes: ['video/webm'] },
  '.jpg': { type: 'JPG', mimes: ['image/jpeg', 'image/jpg', 'image/pjpeg'] },
  '.jpeg': { type: 'JPEG', mimes: ['image/jpeg', 'image/jpg', 'image/pjpeg'] },
  '.png': { type: 'PNG', mimes: ['image/png', 'image/x-png'] },
  '.webp': { type: 'WEBP', mimes: ['image/webp'] },
  '.gif': { type: 'GIF', mimes: ['image/gif'] },
  '.svg': { type: 'SVG', mimes: ['image/svg+xml'] },
  '.bmp': { type: 'BMP', mimes: ['image/bmp', 'image/x-ms-bmp', 'image/x-bmp'] },
  '.ico': { type: 'ICO', mimes: ['image/x-icon', 'image/vnd.microsoft.icon'] },
  '.avif': { type: 'AVIF', mimes: ['image/avif'] },
  '.heic': { type: 'HEIC', mimes: ['image/heic', 'image/heic-sequence'] },
  '.heif': { type: 'HEIF', mimes: ['image/heif', 'image/heif-sequence'] },
  '.tiff': { type: 'TIFF', mimes: ['image/tiff', 'image/x-tiff'] },
  '.tif': { type: 'TIF', mimes: ['image/tiff', 'image/x-tiff'] },
};

const IMAGE_EXT_SET = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.svg',
  '.bmp',
  '.ico',
  '.avif',
  '.heic',
  '.heif',
  '.tiff',
  '.tif',
]);

function detectImageTypeFromBuffer(buf: Buffer, ext: string): string | null {
  if (buf.length < 4) return null;
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  // PNG
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  // GIF
  if (buf.length >= 6) {
    const gifSig = buf.subarray(0, 6).toString('ascii');
    if (gifSig === 'GIF87a' || gifSig === 'GIF89a') return 'image/gif';
  }
  // WEBP
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  // BMP
  if (buf[0] === 0x42 && buf[1] === 0x4d && buf.length >= 14) return 'image/bmp';
  // ICO
  if (buf[0] === 0x00 && buf[1] === 0x00 && buf[2] === 0x01 && buf[3] === 0x00 && buf.length >= 6) {
    return 'image/x-icon';
  }
  // TIFF
  if (
    (buf[0] === 0x49 && buf[1] === 0x49 && buf[2] === 0x2a && buf[3] === 0x00) ||
    (buf[0] === 0x4d && buf[1] === 0x4d && buf[2] === 0x00 && buf[3] === 0x2a)
  ) {
    return 'image/tiff';
  }
  // ISO BMFF (AVIF / HEIC / HEIF)
  if (buf.length >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brands = buf.subarray(8, Math.min(48, buf.length)).toString('ascii').toLowerCase();
    if (brands.includes('avif') || brands.includes('avis')) return 'image/avif';
    if (brands.includes('heic') || brands.includes('heix') || brands.includes('hevc') || brands.includes('hevx')) {
      return 'image/heic';
    }
    if (
      brands.includes('heif') ||
      brands.includes('heim') ||
      brands.includes('heis') ||
      brands.includes('mif1') ||
      brands.includes('msf1')
    ) {
      return ext === '.heic' ? 'image/heic' : 'image/heif';
    }
  }
  // SVG XML
  const head = buf.subarray(0, Math.min(4096, buf.length)).toString('utf-8').replace(/^\uFEFF/, '').trimStart();
  if (/^<svg[\s>]/i.test(head) || (/^<\?xml[\s\S]*?\?>/i.test(head) && /<svg[\s>]/i.test(head))) {
    return 'image/svg+xml';
  }
  return null;
}

function sanitizeServerSvg(buf: Buffer): Buffer | null {
  let xml = buf.toString('utf-8');
  if (/<!\s*(doctype|entity)/i.test(xml)) {
    return null;
  }
  // Remove high-risk executable / embedded elements
  const forbiddenTags = [
    'script',
    'foreignobject',
    'iframe',
    'object',
    'embed',
    'applet',
    'link',
    'meta',
    'base',
    'animate',
    'set',
    'animatetransform',
    'animatemotion',
  ];
  for (const tag of forbiddenTags) {
    xml = xml.replace(new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, 'gi'), '');
    xml = xml.replace(new RegExp(`<${tag}\\b[^>]*\\/?>`, 'gi'), '');
  }
  // Strip inline event handlers (on*=...)
  xml = xml.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // Strip javascript:/vbscript:/data: URIs and non-local hrefs
  xml = xml.replace(/\s+(?:xlink:)?href\s*=\s*(?:"(?!#)[^"]*"|'(?!#)[^']*'|[^\s>]+)/gi, '');
  xml = xml.replace(/(?:javascript|vbscript|data)\s*:/gi, '');
  // Strip dangerous CSS imports / external URLs
  xml = xml.replace(/@import[^;]*;?/gi, '');
  xml = xml.replace(/expression\s*\([^)]*\)/gi, '');
  xml = xml.replace(/url\s*\(\s*['"]?(?!#)[^)]*\)/gi, 'none');

  if (!/<svg[\s>]/i.test(xml)) return null;
  return Buffer.from(xml, 'utf-8');
}

const MAX_FILE_SIZE_BYTES = 100 * 1024 * 1024; // 100 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const spec = ALLOWED_EXTENSION_MAP[ext];
    if (!spec) {
      cb(
        new Error(
          'Formato de ficheiro não suportado. Imagens: JPG, JPEG, PNG, WEBP, GIF, SVG, BMP, ICO, AVIF, HEIC/HEIF, TIFF. Outros: MP4, WEBM, PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, MP3.'
        )
      );
      return;
    }
    const normalizedMime = (file.mimetype || '').toLowerCase();
    if (
      normalizedMime &&
      !spec.mimes.includes(normalizedMime) &&
      normalizedMime !== 'application/octet-stream' &&
      !(IMAGE_EXT_SET.has(ext) && normalizedMime.startsWith('image/'))
    ) {
      cb(new Error('Tipo MIME inválido para a extensão do ficheiro.'));
      return;
    }
    cb(null, true);
  },
});

interface StoredFileMeta {
  fileId: string;
  storedName: string;
  originalName: string;
  fileType: string;
  mimeType: string;
  fileSize: number;
  visibility: 'public' | 'members' | 'private';
  uploadedBy: string;
  createdAt: string;
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Trusted server-side authentication verification & Super Admin custom-claim provisioning
  app.post('/api/auth/sync-role', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Token de autenticação em falta.' });
      return;
    }
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      res.status(401).json({ error: 'Token de autenticação inválido.' });
      return;
    }

    try {
      const decoded = await adminAuth.verifyIdToken(token);
      const email = (decoded.email || '').toLowerCase();
      const emailVerified = decoded.email_verified === true;
      const role = resolveRoleFromToken(decoded);
      const isPrimarySuperAdmin = emailVerified && email === BOOTSTRAPPED_ADMIN_EMAIL;
      const isSuperAdmin = role === 'super_admin';

      let claimsProvisioned = false;
      let claimsRequireIam = false;

      if (isPrimarySuperAdmin) {
        const alreadyHasClaim =
          decoded.rootAdmin === true &&
          decoded.superAdmin === true &&
          decoded.role === 'super_admin';
        if (alreadyHasClaim) {
          claimsProvisioned = true;
        } else {
          try {
            await adminAuth.setCustomUserClaims(decoded.uid, {
              role: 'super_admin',
              superAdmin: true,
              rootAdmin: true,
            });
            claimsProvisioned = true;
          } catch (claimErr) {
            const errMsg = claimErr instanceof Error ? claimErr.message : String(claimErr);
            if (
              errMsg.includes('PERMISSION_DENIED') ||
              errMsg.includes('insufficient') ||
              errMsg.includes('permission') ||
              errMsg.includes('credential')
            ) {
              claimsRequireIam = true;
            }
          }
        }
      }

      res.json({
        ok: true,
        uid: decoded.uid,
        email,
        emailVerified,
        role,
        isSuperAdmin,
        isPrimarySuperAdmin,
        claimsProvisioned,
        claimsRequireIam,
      });
    } catch {
      res.status(401).json({ error: 'Sessão inválida ou expirada. Inicie sessão novamente.' });
    }
  });

  // Upload file (Admin only)
  app.post('/api/files', requireAdmin, (req, res) => {
    upload.single('file')(req, res, (err: unknown) => {
      if (err) {
        const message = err instanceof Error ? err.message : 'Erro ao processar o ficheiro.';
        res.status(400).json({ error: message });
        return;
      }

      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Nenhum ficheiro foi enviado.' });
        return;
      }

      const ext = path.extname(file.originalname).toLowerCase();
      const spec = ALLOWED_EXTENSION_MAP[ext];
      if (!spec) {
        res.status(400).json({ error: 'Extensão de ficheiro inválida.' });
        return;
      }

      let payloadBuffer = file.buffer;
      let resolvedMime = spec.mimes[0];

      if (IMAGE_EXT_SET.has(ext)) {
        const detectedMime = detectImageTypeFromBuffer(file.buffer, ext);
        if (!detectedMime) {
          res.status(400).json({
            error: 'O conteúdo do ficheiro não corresponde a uma imagem válida suportada.',
          });
          return;
        }
        resolvedMime = detectedMime;
        if (detectedMime === 'image/svg+xml') {
          const sanitizedSvg = sanitizeServerSvg(file.buffer);
          if (!sanitizedSvg) {
            res.status(400).json({
              error: 'O ficheiro SVG contém conteúdo não seguro ou inválido e foi rejeitado.',
            });
            return;
          }
          payloadBuffer = sanitizedSvg;
        }
      }

      const rawVisibility = typeof req.body?.visibility === 'string' ? req.body.visibility : 'public';
      const visibility: 'public' | 'members' | 'private' =
        rawVisibility === 'private' ? 'private' : rawVisibility === 'members' ? 'members' : 'public';

      const fileId = crypto.randomUUID().replace(/-/g, '_');
      const storedExt = ext === '.jpeg' ? '.jpg' : ext;
      const storedName = `${fileId}${storedExt}`;
      const filePath = resolveConfinedPath(FILES_DIR, storedName);
      const metaPath = resolveConfinedPath(META_DIR, `${fileId}.json`);

      if (!filePath || !metaPath) {
        res.status(400).json({ error: 'Caminho de ficheiro inválido.' });
        return;
      }

      const adminUser = (req as Request & { adminUser?: VerifiedAdmin }).adminUser;
      const safeOriginalName = path.basename(file.originalname).replace(/[^\w.\-\s()]/g, '_').slice(0, 200) || storedName;

      const meta: StoredFileMeta = {
        fileId,
        storedName,
        originalName: safeOriginalName,
        fileType: spec.type,
        mimeType: resolvedMime,
        fileSize: payloadBuffer.length,
        visibility,
        uploadedBy: adminUser?.email || 'admin',
        createdAt: new Date().toISOString(),
      };

      try {
        fs.writeFileSync(filePath, payloadBuffer);
        fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf-8');
        res.status(201).json({
          fileId: meta.fileId,
          fileName: meta.originalName,
          fileType: meta.fileType,
          mimeType: meta.mimeType,
          fileSize: meta.fileSize,
          fileUrl: `/api/files/${meta.fileId}`,
          visibility: meta.visibility,
        });
      } catch (writeErr) {
        console.error('Erro ao gravar ficheiro:', writeErr);
        res.status(500).json({ error: 'Falha ao guardar o ficheiro no servidor.' });
      }
    });
  });

  // Download or preview stored file
  app.get('/api/files/:fileId', async (req, res) => {
    const fileId = String(req.params.fileId || '');
    if (!VALID_ID_REGEX.test(fileId) || fileId.length > 128) {
      res.status(400).json({ error: 'Identificador de ficheiro inválido.' });
      return;
    }

    const metaPath = resolveConfinedPath(META_DIR, `${fileId}.json`);
    if (!metaPath || !fs.existsSync(metaPath)) {
      res.status(404).json({ error: 'Documento não encontrado.' });
      return;
    }

    let meta: StoredFileMeta;
    try {
      meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8')) as StoredFileMeta;
    } catch {
      res.status(500).json({ error: 'Erro ao ler metadados do documento.' });
      return;
    }

    if (meta.visibility === 'private') {
      const admin = await verifyAdminFromHeader(req);
      if (!admin) {
        res.status(403).json({ error: 'Este documento é privado e requer sessão de administrador.' });
        return;
      }
    } else if (meta.visibility === 'members') {
      const member = await verifyAnySignedInUser(req);
      if (!member) {
        res.status(403).json({ error: 'Este documento está disponível apenas para membros autenticados.' });
        return;
      }
    }

    const filePath = resolveConfinedPath(FILES_DIR, meta.storedName);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Ficheiro físico não encontrado no servidor.' });
      return;
    }

    const mode = req.query.mode === 'preview' ? 'inline' : 'attachment';
    const encodedFilename = encodeURIComponent(meta.originalName);

    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (meta.mimeType === 'image/svg+xml') {
      res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'; style-src 'unsafe-inline'");
    }
    res.setHeader('Content-Type', meta.mimeType);
    res.setHeader('Content-Disposition', `${mode}; filename="${meta.originalName}"; filename*=UTF-8''${encodedFilename}`);
    res.setHeader('Cache-Control', meta.visibility === 'public' ? 'public, max-age=3600' : 'private, no-store');

    res.sendFile(filePath);
  });

  // Update file visibility (Admin only)
  app.patch('/api/files/:fileId', requireAdmin, (req, res) => {
    const fileId = String(req.params.fileId || '');
    if (!VALID_ID_REGEX.test(fileId) || fileId.length > 128) {
      res.status(400).json({ error: 'Identificador inválido.' });
      return;
    }

    const metaPath = resolveConfinedPath(META_DIR, `${fileId}.json`);
    if (!metaPath || !fs.existsSync(metaPath)) {
      res.status(404).json({ error: 'Ficheiro não encontrado.' });
      return;
    }

    const rawVis = req.body?.visibility;
    const visibility: 'public' | 'members' | 'private' =
      rawVis === 'private' ? 'private' : rawVis === 'members' ? 'members' : 'public';
    try {
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8')) as StoredFileMeta;
      meta.visibility = visibility;
      fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf-8');
      res.json({ ok: true, visibility });
    } catch {
      res.status(500).json({ error: 'Erro ao actualizar visibilidade do ficheiro.' });
    }
  });

  // Delete file (Admin only)
  app.delete('/api/files/:fileId', requireAdmin, (req, res) => {
    const fileId = String(req.params.fileId || '');
    if (!VALID_ID_REGEX.test(fileId) || fileId.length > 128) {
      res.status(400).json({ error: 'Identificador inválido.' });
      return;
    }

    const metaPath = resolveConfinedPath(META_DIR, `${fileId}.json`);
    if (!metaPath || !fs.existsSync(metaPath)) {
      res.status(204).end();
      return;
    }

    try {
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8')) as StoredFileMeta;
      const filePath = resolveConfinedPath(FILES_DIR, meta.storedName);
      if (filePath && fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      fs.unlinkSync(metaPath);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Erro ao eliminar ficheiro.' });
    }
  });

  // Sync extra admin email allowlist for server-side file operations
  app.post('/api/admin/allowlist', requireAdmin, (req, res) => {
    const adminUser = (req as Request & { adminUser?: VerifiedAdmin }).adminUser;
    if (!adminUser || adminUser.email !== BOOTSTRAPPED_ADMIN_EMAIL) {
      res.status(403).json({ error: 'Apenas o administrador principal pode gerir a lista de administradores.' });
      return;
    }
    const emails = req.body?.emails;
    if (!Array.isArray(emails)) {
      res.status(400).json({ error: 'Formato inválido.' });
      return;
    }
    saveExtraAdminEmails(emails.filter((e): e is string => typeof e === 'string'));
    res.json({ ok: true, emails: loadExtraAdminEmails() });
  });

  // Server-side dynamic translation endpoint (Gemini + disk cache)
  app.post('/api/translate', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkTxRateLimit(clientIp)) {
      res.status(429).json({ translations: {}, fallback: true, error: 'Demasiados pedidos de tradução.' });
      return;
    }

    const targetLang = req.body?.targetLang === 'en' ? 'en' : req.body?.targetLang === 'pt' ? 'pt' : null;
    const rawTexts = req.body?.texts;
    if (!targetLang || !Array.isArray(rawTexts)) {
      res.status(400).json({ error: 'Parâmetros inválidos.' });
      return;
    }

    const uniqueTexts = Array.from(
      new Set(
        rawTexts
          .filter((t): t is string => typeof t === 'string')
          .map((t) => t.trim())
          .filter((t) => t.length >= 2 && t.length <= 3500)
      )
    ).slice(0, 40);

    if (uniqueTexts.length === 0) {
      res.json({ translations: {}, fallback: false });
      return;
    }

    const resultMap: Record<string, string> = {};
    const uncached: string[] = [];

    for (const text of uniqueTexts) {
      const key = getTxCacheKey(targetLang, text);
      const hit = txCache.get(key);
      if (hit) {
        resultMap[text] = hit;
      } else {
        uncached.push(text);
      }
    }

    if (uncached.length === 0) {
      res.json({ translations: resultMap, cached: true, fallback: false });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.json({ translations: resultMap, fallback: true, error: 'Tradução automática indisponível.' });
      return;
    }

    try {
      const langLabel = targetLang === 'en' ? 'English' : 'Mozambican Portuguese (PT-MZ)';
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: [
          `You are a professional translator for a Christian church called "Ministério Reavivamento, Cura e Libertação".`,
          `Translate every string in the provided JSON array into natural, respectful, accurate ${langLabel}.`,
          `Preserve exact church proper names (e.g., Ministério Reavivamento, Cura e Libertação), personal names, Bible book/chapter/verse references (translate book names naturally), numbers, currencies (MZN, USD), URLs, and placeholders like [Data a definir].`,
          `Maintain Christian theological accuracy and warm pastoral tone.`,
          `Return ONLY valid JSON with a "translations" array of the exact same length and order as the input array.`,
        ].join(' '),
        input: JSON.stringify({ texts: uncached }),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              translations: {
                type: 'array',
                items: { type: 'string' },
              },
            },
            required: ['translations'],
          },
        },
        store: false,
      });

      const outputText = interaction.output_text || '';
      const parsed = JSON.parse(outputText) as { translations?: unknown };
      if (Array.isArray(parsed.translations) && parsed.translations.length === uncached.length) {
        let added = false;
        for (let i = 0; i < uncached.length; i++) {
          const original = uncached[i];
          const translated = parsed.translations[i];
          if (typeof translated === 'string' && translated.trim().length > 0) {
            const clean = translated.trim();
            resultMap[original] = clean;
            txCache.set(getTxCacheKey(targetLang, original), clean);
            added = true;
          }
        }
        if (added) scheduleTxCacheSave();
        res.json({ translations: resultMap, cached: false, fallback: false });
        return;
      }

      res.json({ translations: resultMap, fallback: true });
    } catch (err) {
      console.warn('Aviso no serviço de tradução:', err instanceof Error ? err.message : String(err));
      res.json({ translations: resultMap, fallback: true });
    }
  });

  // Dynamic XML Sitemap for SEO
  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
      ? process.env.APP_URL.replace(/\/$/, '')
      : `${req.protocol}://${req.get('host')}`;
    const routes = [
      '/',
      '/sobre-nos',
      '/nossa-historia',
      '/ministerio',
      '/cultos-e-eventos',
      '/pregacoes',
      '/biblioteca-digital',
      '/galeria',
      '/testemunhos',
      '/pedido-de-oracao',
      '/contactos',
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${routes
      .map((r) => `  <url><loc>${baseUrl}${r}</loc><changefreq>weekly</changefreq></url>`)
      .join('\n')}\n</urlset>`;
    res.type('application/xml').send(xml);
  });

  // Mount Vite dev middleware or serve static production build
  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor em execução na porta ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Erro fatal ao iniciar o servidor:', err);
  process.exit(1);
});
