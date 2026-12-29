export type SupportedImageFormat =
  | 'JPG'
  | 'JPEG'
  | 'PNG'
  | 'WEBP'
  | 'GIF'
  | 'SVG'
  | 'BMP'
  | 'ICO'
  | 'AVIF'
  | 'HEIC'
  | 'HEIF'
  | 'TIFF'
  | 'TIF';

export interface ImageFormatSpec {
  format: SupportedImageFormat;
  mime: string;
  acceptedMimes: string[];
  extensions: string[];
  preserveOriginalBytes?: boolean; // GIF animation, SVG vector, ICO icon
  convertForBrowserCompat?: boolean; // BMP, TIFF, HEIC, HEIF
}

export const SUPPORTED_IMAGE_FORMATS: Record<SupportedImageFormat, ImageFormatSpec> = {
  JPG: {
    format: 'JPG',
    mime: 'image/jpeg',
    acceptedMimes: ['image/jpeg', 'image/jpg', 'image/pjpeg'],
    extensions: ['jpg'],
  },
  JPEG: {
    format: 'JPEG',
    mime: 'image/jpeg',
    acceptedMimes: ['image/jpeg', 'image/jpg', 'image/pjpeg'],
    extensions: ['jpeg'],
  },
  PNG: {
    format: 'PNG',
    mime: 'image/png',
    acceptedMimes: ['image/png', 'image/x-png'],
    extensions: ['png'],
  },
  WEBP: {
    format: 'WEBP',
    mime: 'image/webp',
    acceptedMimes: ['image/webp'],
    extensions: ['webp'],
  },
  GIF: {
    format: 'GIF',
    mime: 'image/gif',
    acceptedMimes: ['image/gif'],
    extensions: ['gif'],
    preserveOriginalBytes: true,
  },
  SVG: {
    format: 'SVG',
    mime: 'image/svg+xml',
    acceptedMimes: ['image/svg+xml'],
    extensions: ['svg'],
    preserveOriginalBytes: true,
  },
  BMP: {
    format: 'BMP',
    mime: 'image/bmp',
    acceptedMimes: ['image/bmp', 'image/x-ms-bmp', 'image/x-bmp'],
    extensions: ['bmp'],
    convertForBrowserCompat: true,
  },
  ICO: {
    format: 'ICO',
    mime: 'image/x-icon',
    acceptedMimes: ['image/x-icon', 'image/vnd.microsoft.icon'],
    extensions: ['ico'],
    preserveOriginalBytes: true,
  },
  AVIF: {
    format: 'AVIF',
    mime: 'image/avif',
    acceptedMimes: ['image/avif'],
    extensions: ['avif'],
  },
  HEIC: {
    format: 'HEIC',
    mime: 'image/heic',
    acceptedMimes: ['image/heic', 'image/heic-sequence'],
    extensions: ['heic'],
    convertForBrowserCompat: true,
  },
  HEIF: {
    format: 'HEIF',
    mime: 'image/heif',
    acceptedMimes: ['image/heif', 'image/heif-sequence'],
    extensions: ['heif'],
    convertForBrowserCompat: true,
  },
  TIFF: {
    format: 'TIFF',
    mime: 'image/tiff',
    acceptedMimes: ['image/tiff', 'image/x-tiff'],
    extensions: ['tiff'],
    convertForBrowserCompat: true,
  },
  TIF: {
    format: 'TIF',
    mime: 'image/tiff',
    acceptedMimes: ['image/tiff', 'image/x-tiff'],
    extensions: ['tif'],
    convertForBrowserCompat: true,
  },
};

export const IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'svg',
  'bmp',
  'ico',
  'avif',
  'heic',
  'heif',
  'tiff',
  'tif',
]);

export const IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  'image/bmp',
  'image/x-ms-bmp',
  'image/x-icon',
  'image/vnd.microsoft.icon',
  'image/avif',
  'image/heic',
  'image/heif',
  'image/tiff',
] as const;

export const IMAGE_ACCEPT_ATTR =
  '.jpg,.jpeg,.png,.webp,.gif,.svg,.bmp,.ico,.avif,.heic,.heif,.tiff,.tif,image/jpeg,image/png,image/webp,image/gif,image/svg+xml,image/bmp,image/x-ms-bmp,image/x-icon,image/vnd.microsoft.icon,image/avif,image/heic,image/heif,image/tiff';

export const GALLERY_MEDIA_ACCEPT_ATTR = `${IMAGE_ACCEPT_ATTR},.mp4,.webm,video/mp4,video/webm`;

export const SUPPORTED_IMAGE_FORMATS_LABEL =
  'JPG, JPEG, PNG, WEBP, GIF, SVG, BMP, ICO, AVIF, HEIC/HEIF, TIFF';

export const DEFAULT_MAX_GALLERY_IMAGE_BYTES = 50 * 1024 * 1024; // 50 MB (matches storage.rules)
export const DEFAULT_MAX_SITE_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB
export const DEFAULT_MAX_PROFILE_INPUT_BYTES = 15 * 1024 * 1024; // 15 MB before square avatar crop
export const DEFAULT_MAX_OPTIMIZE_DIMENSION = 2560;
export const DEFAULT_OPTIMIZE_THRESHOLD_BYTES = 4 * 1024 * 1024; // 4 MB
export const DEFAULT_THUMBNAIL_MAX_DIMENSION = 640;

export function getFileExtension(fileName: string): string {
  const parts = fileName.split('.');
  return parts.length > 1 ? parts.pop()!.toLowerCase() : '';
}

export function isImageExtension(ext: string): boolean {
  return IMAGE_EXTENSIONS.has(ext.toLowerCase());
}

export function isImageFileCandidate(file: File): boolean {
  const ext = getFileExtension(file.name);
  const mime = (file.type || '').toLowerCase();
  return IMAGE_EXTENSIONS.has(ext) || mime.startsWith('image/');
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(bytes >= 10 * 1024 * 1024 ? 1 : 2)} MB`;
}

export interface DetectedImageSignature {
  format: SupportedImageFormat;
  mime: string;
  extension: string;
}

function asciiAt(bytes: Uint8Array, offset: number, length: number): string {
  let out = '';
  for (let i = offset; i < offset + length && i < bytes.length; i += 1) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

/**
 * Inspects actual file header bytes (magic numbers) to validate true image content
 * instead of trusting filename extension or browser-reported MIME type alone.
 */
export function detectImageSignatureFromBytes(
  bytes: Uint8Array,
  originalName?: string
): DetectedImageSignature | null {
  if (bytes.length < 4) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    const ext = originalName ? getFileExtension(originalName) : '';
    const isJpeg = ext === 'jpeg';
    return { format: isJpeg ? 'JPEG' : 'JPG', mime: 'image/jpeg', extension: isJpeg ? 'jpeg' : 'jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { format: 'PNG', mime: 'image/png', extension: 'png' };
  }

  // GIF: GIF87a or GIF89a
  if (bytes.length >= 6) {
    const sig = asciiAt(bytes, 0, 6);
    if (sig === 'GIF87a' || sig === 'GIF89a') {
      return { format: 'GIF', mime: 'image/gif', extension: 'gif' };
    }
  }

  // WEBP: RIFF????WEBP
  if (bytes.length >= 12 && asciiAt(bytes, 0, 4) === 'RIFF' && asciiAt(bytes, 8, 4) === 'WEBP') {
    return { format: 'WEBP', mime: 'image/webp', extension: 'webp' };
  }

  // BMP: BM
  if (bytes[0] === 0x42 && bytes[1] === 0x4d && bytes.length >= 14) {
    return { format: 'BMP', mime: 'image/bmp', extension: 'bmp' };
  }

  // ICO: 00 00 01 00
  if (bytes[0] === 0x00 && bytes[1] === 0x00 && bytes[2] === 0x01 && bytes[3] === 0x00 && bytes.length >= 6) {
    return { format: 'ICO', mime: 'image/x-icon', extension: 'ico' };
  }

  // TIFF: II*\0 (little-endian) or MM\0* (big-endian)
  if (
    (bytes[0] === 0x49 && bytes[1] === 0x49 && bytes[2] === 0x2a && bytes[3] === 0x00) ||
    (bytes[0] === 0x4d && bytes[1] === 0x4d && bytes[2] === 0x00 && bytes[3] === 0x2a)
  ) {
    const ext = originalName ? getFileExtension(originalName) : '';
    const isTif = ext === 'tif';
    return { format: isTif ? 'TIF' : 'TIFF', mime: 'image/tiff', extension: isTif ? 'tif' : 'tiff' };
  }

  // ISO BMFF (AVIF / HEIC / HEIF): offset 4..8 == 'ftyp'
  if (bytes.length >= 12 && asciiAt(bytes, 4, 4) === 'ftyp') {
    const brand = asciiAt(bytes, 8, 4).toLowerCase();
    const compatibleBrands = asciiAt(bytes, 16, Math.min(32, bytes.length - 16)).toLowerCase();
    const allBrands = `${brand} ${compatibleBrands}`;

    if (brand === 'avif' || brand === 'avis' || allBrands.includes('avif') || allBrands.includes('avis')) {
      return { format: 'AVIF', mime: 'image/avif', extension: 'avif' };
    }
    if (
      brand === 'heic' ||
      brand === 'heix' ||
      brand === 'hevc' ||
      brand === 'hevx' ||
      allBrands.includes('heic') ||
      allBrands.includes('heix')
    ) {
      return { format: 'HEIC', mime: 'image/heic', extension: 'heic' };
    }
    if (
      brand === 'heif' ||
      brand === 'heim' ||
      brand === 'heis' ||
      brand === 'hevm' ||
      brand === 'hevs' ||
      brand === 'mif1' ||
      brand === 'msf1'
    ) {
      const ext = originalName ? getFileExtension(originalName) : '';
      return {
        format: ext === 'heic' ? 'HEIC' : 'HEIF',
        mime: ext === 'heic' ? 'image/heic' : 'image/heif',
        extension: ext === 'heic' ? 'heic' : 'heif',
      };
    }
  }

  // SVG: XML text header containing <svg
  try {
    const sample = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, 2048));
    const trimmed = sample.replace(/^\uFEFF/, '').trimStart();
    if (
      /^<svg[\s>]/i.test(trimmed) ||
      (/^<\?xml[\s\S]*?\?>/i.test(trimmed) && /<svg[\s>]/i.test(trimmed)) ||
      (/^<!--[\s\S]*?-->\s*<svg[\s>]/i.test(trimmed))
    ) {
      return { format: 'SVG', mime: 'image/svg+xml', extension: 'svg' };
    }
  } catch {
    // Ignore decode failure
  }

  return null;
}

export async function sniffImageFormat(file: File): Promise<DetectedImageSignature | null> {
  if (!file || file.size === 0) return null;
  const headerSlice = file.slice(0, Math.min(file.size, 4096));
  const buffer = await headerSlice.arrayBuffer();
  return detectImageSignatureFromBytes(new Uint8Array(buffer), file.name);
}

// Strict allowlists for safe SVG sanitization (XSS prevention)
const ALLOWED_SVG_TAGS = new Set([
  'svg',
  'g',
  'defs',
  'title',
  'desc',
  'metadata',
  'symbol',
  'use',
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
  'text',
  'tspan',
  'lineargradient',
  'radialgradient',
  'stop',
  'clippath',
  'mask',
  'pattern',
  'filter',
  'fegaussianblur',
  'feoffset',
  'feblend',
  'fecolormatrix',
  'fecomponenttransfer',
  'fefuncr',
  'fefuncg',
  'fefuncb',
  'fefunca',
  'femerge',
  'femergenode',
  'feflood',
  'fecomposite',
  'marker',
  'style',
]);

const FORBIDDEN_SVG_ATTR_REGEX = /^(on|formaction|xlink:actuate|xlink:arcrole|xlink:role)/i;
const DANGEROUS_CSS_REGEX = /(expression\s*\(|javascript:|vbscript:|@import|url\s*\(\s*['"]?(?!#))/i;

function sanitizeSvgStyleContent(css: string): string {
  return css
    .replace(/@import[^;]*;?/gi, '')
    .replace(/expression\s*\([^)]*\)/gi, '')
    .replace(/javascript\s*:[^;"]*/gi, '')
    .replace(/vbscript\s*:[^;"]*/gi, '')
    .replace(/url\s*\(\s*['"]?(?!#)[^)]*\)/gi, 'none');
}

export function sanitizeSvgText(rawSvg: string, lang: 'pt' | 'en' = 'pt'): string {
  // Block DOCTYPE / ENTITY declarations (XXE / entity expansion protection)
  if (/<!\s*(doctype|entity)/i.test(rawSvg)) {
    throw new Error(
      lang === 'en'
        ? 'SVG contains unsupported XML declarations (DOCTYPE/ENTITY) and was rejected for security.'
        : 'O ficheiro SVG contém declarações XML não permitidas (DOCTYPE/ENTITY) e foi rejeitado por segurança.'
    );
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(rawSvg, 'image/svg+xml');
  const parseError = doc.querySelector('parsererror');
  if (parseError) {
    throw new Error(
      lang === 'en'
        ? 'Invalid or corrupted SVG file.'
        : 'Ficheiro SVG inválido ou corrompido.'
    );
  }

  const root = doc.documentElement;
  if (!root || root.tagName.toLowerCase() !== 'svg') {
    throw new Error(
      lang === 'en'
        ? 'File does not contain a valid root SVG element.'
        : 'O ficheiro não contém um elemento SVG válido.'
    );
  }

  const walkAndClean = (node: Element) => {
    const children = Array.from(node.children);
    for (const child of children) {
      const tag = child.localName.toLowerCase();
      if (!ALLOWED_SVG_TAGS.has(tag)) {
        child.remove();
        continue;
      }

      if (tag === 'style') {
        child.textContent = sanitizeSvgStyleContent(child.textContent || '');
      }

      const attrs = Array.from(child.attributes);
      for (const attr of attrs) {
        const name = attr.name.toLowerCase();
        const val = attr.value.trim();

        if (FORBIDDEN_SVG_ATTR_REGEX.test(name)) {
          child.removeAttribute(attr.name);
          continue;
        }

        if (name === 'href' || name === 'xlink:href') {
          // Only allow internal fragment references (#id) inside sanitized SVGs
          if (!val.startsWith('#')) {
            child.removeAttribute(attr.name);
            continue;
          }
        }

        if (name === 'style' && DANGEROUS_CSS_REGEX.test(val)) {
          child.setAttribute('style', sanitizeSvgStyleContent(val));
          continue;
        }

        if (/^(javascript|vbscript|data):/i.test(val)) {
          child.removeAttribute(attr.name);
          continue;
        }

        // Prevent external url(...) references in fill/stroke/clip-path/mask/filter attributes
        if (/url\s*\(/i.test(val) && !/^url\s*\(\s*['"]?#[a-zA-Z0-9_\-:]+['"]?\s*\)$/i.test(val)) {
          child.removeAttribute(attr.name);
        }
      }

      walkAndClean(child);
    }
  };

  // Clean root attributes too
  const rootAttrs = Array.from(root.attributes);
  for (const attr of rootAttrs) {
    const name = attr.name.toLowerCase();
    const val = attr.value.trim();
    if (
      FORBIDDEN_SVG_ATTR_REGEX.test(name) ||
      ((name === 'href' || name === 'xlink:href') && !val.startsWith('#')) ||
      /^(javascript|vbscript|data):/i.test(val)
    ) {
      root.removeAttribute(attr.name);
    } else if (name === 'style' && DANGEROUS_CSS_REGEX.test(val)) {
      root.setAttribute('style', sanitizeSvgStyleContent(val));
    }
  }
  if (!root.getAttribute('xmlns')) {
    root.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }

  walkAndClean(root);

  return new XMLSerializer().serializeToString(root);
}

export async function sanitizeSvgFile(file: File, lang: 'pt' | 'en' = 'pt'): Promise<File> {
  const raw = await file.text();
  const clean = sanitizeSvgText(raw, lang);
  const safeName = file.name.toLowerCase().endsWith('.svg') ? file.name : `${file.name}.svg`;
  return new File([clean], safeName, {
    type: 'image/svg+xml',
    lastModified: file.lastModified || Date.now(),
  });
}

export interface DecodedImageSource {
  width: number;
  height: number;
  draw: (
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    dx: number,
    dy: number,
    dw: number,
    dh: number
  ) => void;
  cleanup: () => void;
}

/**
 * Decodes an image file via createImageBitmap (respecting EXIF orientation) or HTMLImageElement fallback.
 */
export async function decodeImageFile(file: File): Promise<DecodedImageSource> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      if (bitmap.width > 0 && bitmap.height > 0) {
        return {
          width: bitmap.width,
          height: bitmap.height,
          draw: (ctx, sx, sy, sw, sh, dx, dy, dw, dh) =>
            ctx.drawImage(bitmap, sx, sy, sw, sh, dx, dy, dw, dh),
          cleanup: () => bitmap.close(),
        };
      }
      bitmap.close();
    } catch {
      // Fall back to HTMLImageElement below
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.decoding = 'async';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('IMAGE_DECODE_UNSUPPORTED'));
      el.src = objectUrl;
    });
    if (!img.naturalWidth || !img.naturalHeight) {
      URL.revokeObjectURL(objectUrl);
      throw new Error('IMAGE_DECODE_UNSUPPORTED');
    }
    return {
      width: img.naturalWidth,
      height: img.naturalHeight,
      draw: (ctx, sx, sy, sw, sh, dx, dy, dw, dh) =>
        ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

export interface PreparedImageResult {
  file: File;
  format: SupportedImageFormat;
  mimeType: string;
  width?: number;
  height?: number;
  originalBytes: number;
  finalBytes: number;
  wasConverted: boolean;
  wasOptimized: boolean;
  wasSanitized: boolean;
  thumbnailBlob?: Blob;
}

export interface PrepareImageOptions {
  lang?: 'pt' | 'en';
  maxBytes?: number;
  maxDimension?: number;
  optimizeThresholdBytes?: number;
  quality?: number;
  generateThumbnail?: boolean;
  thumbnailMaxDimension?: number;
}

function replaceExtension(fileName: string, nextExt: string): string {
  const base = fileName.replace(/\.[^/.]+$/, '').trim() || 'image';
  return `${base}.${nextExt}`;
}

function buildUnsupportedDecodeMessage(format: SupportedImageFormat, lang: 'pt' | 'en'): string {
  if (format === 'HEIC' || format === 'HEIF') {
    return lang === 'en'
      ? `This browser cannot natively decode ${format} files. Export or save the photo as JPG, PNG or WebP (or enable "Most Compatible" in your phone camera settings) and try again.`
      : `Este navegador não consegue descodificar ficheiros ${format} nativamente. Exporte ou guarde a fotografia como JPG, PNG ou WebP (ou active o modo "Mais Compatível" na câmara) e tente novamente.`;
  }
  if (format === 'TIFF' || format === 'TIF') {
    return lang === 'en'
      ? `This browser cannot natively decode ${format} files. Please convert the image to JPG, PNG or WebP and upload again.`
      : `Este navegador não consegue descodificar ficheiros ${format} nativamente. Converta a imagem para JPG, PNG ou WebP e carregue novamente.`;
  }
  return lang === 'en'
    ? `Could not decode this ${format} image in the current browser. Please try exporting it as JPG, PNG or WebP.`
    : `Não foi possível descodificar esta imagem ${format} neste navegador. Tente exportá-la como JPG, PNG ou WebP.`;
}

async function canvasToBlobAsync(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), mimeType, quality));
}

function renderResizedCanvas(
  source: DecodedImageSource,
  maxDimension: number,
  fillBackground?: string
): HTMLCanvasElement {
  const longest = Math.max(source.width, source.height);
  const scale = longest > maxDimension ? maxDimension / longest : 1;
  const targetW = Math.max(1, Math.round(source.width * scale));
  const targetH = Math.max(1, Math.round(source.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('CANVAS_UNAVAILABLE');
  }
  if (fillBackground) {
    ctx.fillStyle = fillBackground;
    ctx.fillRect(0, 0, targetW, targetH);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  source.draw(ctx, 0, 0, source.width, source.height, 0, 0, targetW, targetH);
  return canvas;
}

/**
 * Validates actual file content (magic bytes), sanitizes SVGs, preserves GIF animation,
 * converts BMP/TIFF/HEIC/HEIF when decodable, optimizes oversized photos without visible loss,
 * and optionally generates a lightweight thumbnail for responsive galleries.
 */
export async function prepareImageForUpload(
  file: File,
  options: PrepareImageOptions = {}
): Promise<PreparedImageResult> {
  const lang = options.lang ?? 'pt';
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_GALLERY_IMAGE_BYTES;
  const maxDimension = options.maxDimension ?? DEFAULT_MAX_OPTIMIZE_DIMENSION;
  const optimizeThresholdBytes = options.optimizeThresholdBytes ?? DEFAULT_OPTIMIZE_THRESHOLD_BYTES;
  const quality = options.quality ?? 0.9;
  const thumbnailMaxDimension = options.thumbnailMaxDimension ?? DEFAULT_THUMBNAIL_MAX_DIMENSION;

  if (!file || file.size === 0) {
    throw new Error(
      lang === 'en'
        ? 'The selected file is empty. Please choose another image.'
        : 'O ficheiro seleccionado está vazio. Escolha outra imagem.'
    );
  }

  if (file.size > maxBytes) {
    const limitMb = Math.round(maxBytes / (1024 * 1024));
    throw new Error(
      lang === 'en'
        ? `File "${file.name}" exceeds the ${limitMb} MB maximum limit.`
        : `O ficheiro "${file.name}" excede o limite máximo permitido de ${limitMb} MB.`
    );
  }

  const signature = await sniffImageFormat(file);
  if (!signature) {
    throw new Error(
      lang === 'en'
        ? `"${file.name}" is not a valid supported image file. Accepted formats: ${SUPPORTED_IMAGE_FORMATS_LABEL}.`
        : `"${file.name}" não é uma imagem válida suportada. Formatos aceites: ${SUPPORTED_IMAGE_FORMATS_LABEL}.`
    );
  }

  const spec = SUPPORTED_IMAGE_FORMATS[signature.format];

  // 1. SVG: strictly sanitize XML and preserve vector scalability
  if (signature.format === 'SVG') {
    const sanitized = await sanitizeSvgFile(file, lang);
    return {
      file: sanitized,
      format: 'SVG',
      mimeType: 'image/svg+xml',
      originalBytes: file.size,
      finalBytes: sanitized.size,
      wasConverted: false,
      wasOptimized: false,
      wasSanitized: true,
    };
  }

  // 2. GIF & ICO: preserve exact original bytes (never flatten animated GIFs onto canvas)
  if (spec.preserveOriginalBytes) {
    let width: number | undefined;
    let height: number | undefined;
    if (signature.format === 'GIF') {
      try {
        const decoded = await decodeImageFile(file);
        width = decoded.width;
        height = decoded.height;
        decoded.cleanup();
      } catch {
        // GIF still valid by magic bytes
      }
    }
    const normalizedFile =
      file.type === signature.mime
        ? file
        : new File([file], replaceExtension(file.name, signature.extension), {
            type: signature.mime,
            lastModified: file.lastModified || Date.now(),
          });
    return {
      file: normalizedFile,
      format: signature.format,
      mimeType: signature.mime,
      width,
      height,
      originalBytes: file.size,
      finalBytes: normalizedFile.size,
      wasConverted: false,
      wasOptimized: false,
      wasSanitized: false,
    };
  }

  // 3. Raster formats: inspect dimensions, decode, convert BMP/TIFF/HEIC/HEIF, optimize oversized
  let decoded: DecodedImageSource | null = null;
  try {
    decoded = await decodeImageFile(file);
  } catch {
    throw new Error(buildUnsupportedDecodeMessage(signature.format, lang));
  }

  try {
    const origW = decoded.width;
    const origH = decoded.height;
    const longest = Math.max(origW, origH);
    const needsConversion = Boolean(spec.convertForBrowserCompat);
    const needsOptimization = longest > maxDimension || file.size > optimizeThresholdBytes;

    // Optional lightweight thumbnail for fast mobile gallery rendering
    let thumbnailBlob: Blob | undefined;
    if (options.generateThumbnail && (longest > thumbnailMaxDimension || file.size > 350 * 1024)) {
      try {
        const thumbCanvas = renderResizedCanvas(
          decoded,
          thumbnailMaxDimension,
          signature.format === 'BMP' || signature.format === 'TIFF' || signature.format === 'TIF'
            ? '#FFFFFF'
            : undefined
        );
        const preferredThumbMime = signature.format === 'PNG' ? 'image/webp' : 'image/jpeg';
        const thumb =
          (await canvasToBlobAsync(thumbCanvas, preferredThumbMime, 0.8)) ||
          (await canvasToBlobAsync(thumbCanvas, 'image/jpeg', 0.8));
        if (thumb && thumb.size > 0 && thumb.size < file.size) {
          thumbnailBlob = thumb;
        }
      } catch {
        // Thumbnail generation is strictly best-effort
      }
    }

    if (!needsConversion && !needsOptimization) {
      const normalizedFile =
        file.type === signature.mime
          ? file
          : new File([file], replaceExtension(file.name, signature.extension), {
              type: signature.mime,
              lastModified: file.lastModified || Date.now(),
            });
      return {
        file: normalizedFile,
        format: signature.format,
        mimeType: signature.mime,
        width: origW,
        height: origH,
        originalBytes: file.size,
        finalBytes: normalizedFile.size,
        wasConverted: false,
        wasOptimized: false,
        wasSanitized: false,
        thumbnailBlob,
      };
    }

    // Re-encode keeping aspect ratio cleanly
    const preserveAlpha = signature.format === 'PNG' || signature.format === 'WEBP';
    const targetMime = preserveAlpha ? 'image/webp' : 'image/jpeg';
    const targetExt = preserveAlpha ? 'webp' : 'jpg';
    const targetFormat: SupportedImageFormat = preserveAlpha ? 'WEBP' : 'JPG';

    const resizedCanvas = renderResizedCanvas(
      decoded,
      maxDimension,
      preserveAlpha ? undefined : '#FFFFFF'
    );
    const reencoded =
      (await canvasToBlobAsync(resizedCanvas, targetMime, quality)) ||
      (await canvasToBlobAsync(resizedCanvas, 'image/jpeg', quality));

    if (!reencoded || reencoded.size === 0) {
      if (needsConversion) {
        throw new Error(buildUnsupportedDecodeMessage(signature.format, lang));
      }
      // Fall back to original untouched file if canvas encoding returned empty
      return {
        file,
        format: signature.format,
        mimeType: signature.mime,
        width: origW,
        height: origH,
        originalBytes: file.size,
        finalBytes: file.size,
        wasConverted: false,
        wasOptimized: false,
        wasSanitized: false,
        thumbnailBlob,
      };
    }

    // For non-conversion optimization, only adopt re-encoded file if it's genuinely smaller or resized
    const shouldKeepOriginal = !needsConversion && longest <= maxDimension && reencoded.size >= file.size;
    if (shouldKeepOriginal) {
      return {
        file,
        format: signature.format,
        mimeType: signature.mime,
        width: origW,
        height: origH,
        originalBytes: file.size,
        finalBytes: file.size,
        wasConverted: false,
        wasOptimized: false,
        wasSanitized: false,
        thumbnailBlob,
      };
    }

    const finalMime = reencoded.type || targetMime;
    const finalExt = finalMime === 'image/webp' ? 'webp' : 'jpg';
    const finalFormat: SupportedImageFormat = finalMime === 'image/webp' ? 'WEBP' : targetFormat;
    const processedFile = new File([reencoded], replaceExtension(file.name, finalExt), {
      type: finalMime,
      lastModified: file.lastModified || Date.now(),
    });

    return {
      file: processedFile,
      format: finalFormat,
      mimeType: finalMime,
      width: resizedCanvas.width,
      height: resizedCanvas.height,
      originalBytes: file.size,
      finalBytes: processedFile.size,
      wasConverted: needsConversion,
      wasOptimized: longest > maxDimension || reencoded.size < file.size,
      wasSanitized: false,
      thumbnailBlob,
    };
  } finally {
    decoded.cleanup();
  }
}

export async function inspectImageDimensions(
  file: File
): Promise<{ width: number; height: number } | null> {
  try {
    const decoded = await decodeImageFile(file);
    const dims = { width: decoded.width, height: decoded.height };
    decoded.cleanup();
    return dims;
  } catch {
    return null;
  }
}
