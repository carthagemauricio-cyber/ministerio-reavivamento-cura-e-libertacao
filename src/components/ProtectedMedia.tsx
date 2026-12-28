import React, { useEffect, useState } from 'react';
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
  loading,
}: {
  src: string;
  alt: string;
  visibility?: 'public' | 'members' | 'private';
  className?: string;
  loading?: 'lazy' | 'eager';
}) {
  const resolved = useResolvedMediaSrc(src, visibility === 'members' || visibility === 'private');
  if (!resolved) {
    return <div className={className} aria-label={alt} />;
  }
  return (
    <img
      src={resolved}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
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
