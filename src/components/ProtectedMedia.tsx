import React, { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { fetchProtectedFileBlobUrl, sanitizeExternalUrl } from '../services/firestoreService';

function resolvePublicPreviewUrl(url: string): string {
  const safe = sanitizeExternalUrl(url);
  if (!safe) return '';
  if (safe.startsWith('/api/files/') && !safe.includes('mode=preview')) {
    return `${safe}${safe.includes('?') ? '&' : '?'}mode=preview`;
  }
  return safe;
}

function useResolvedMediaSrc(url: string, protectedMedia: boolean): string {
  const safe = sanitizeExternalUrl(url);
  const needsAuthFetch = protectedMedia && safe.startsWith('/api/files/');
  const [blobSrc, setBlobSrc] = useState<string>('');

  useEffect(() => {
    if (!needsAuthFetch) {
      setBlobSrc('');
      return;
    }
    let active = true;
    let objectUrl = '';
    fetchProtectedFileBlobUrl(safe, true)
      .then((nextUrl) => {
        if (active) {
          objectUrl = nextUrl;
          setBlobSrc(nextUrl);
        } else {
          URL.revokeObjectURL(nextUrl);
        }
      })
      .catch(() => {
        if (active) setBlobSrc('');
      });
    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [safe, needsAuthFetch]);

  if (!safe) return '';
  return needsAuthFetch ? blobSrc : resolvePublicPreviewUrl(safe);
}

export function ProtectedImage({
  src,
  alt,
  visibility,
  className,
  loading = 'lazy',
}: {
  src: string;
  alt: string;
  visibility?: 'public' | 'members' | 'private';
  className?: string;
  loading?: 'lazy' | 'eager';
}) {
  const resolved = useResolvedMediaSrc(src, visibility === 'members' || visibility === 'private');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [resolved]);

  if (!resolved || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#FAF8F4] text-[#9A6F18]/75 p-4 text-center ${className || ''}`}
        role="img"
        aria-label={alt}
      >
        <ImageOff className="w-6 h-6 opacity-70" />
      </div>
    );
  }
  return (
    <img
      src={resolved}
      alt={alt}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function ProtectedVideo({
  src,
  visibility,
  className,
  controls,
  autoPlay,
  muted,
  playsInline,
  preload,
  appendTimeFragment,
}: {
  src: string;
  visibility?: 'public' | 'members' | 'private';
  className?: string;
  controls?: boolean;
  autoPlay?: boolean;
  muted?: boolean;
  playsInline?: boolean;
  preload?: 'none' | 'metadata' | 'auto';
  appendTimeFragment?: string;
}) {
  const resolved = useResolvedMediaSrc(src, visibility === 'members' || visibility === 'private');
  if (!resolved) {
    return <div className={className} />;
  }
  const finalSrc =
    appendTimeFragment && !resolved.startsWith('blob:') ? `${resolved}${appendTimeFragment}` : resolved;
  return (
    <video
      src={finalSrc}
      controls={controls}
      autoPlay={autoPlay}
      muted={muted}
      playsInline={playsInline}
      preload={preload}
      className={className}
    />
  );
}
