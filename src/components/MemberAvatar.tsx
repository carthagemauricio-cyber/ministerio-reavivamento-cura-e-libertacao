import React, { useEffect, useState } from 'react';
import { appendPhotoCacheBust } from '../services/profilePhotoService';

export type MemberAvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

interface MemberAvatarProps {
  src?: string;
  updatedAt?: number;
  name?: string;
  email?: string;
  size?: MemberAvatarSize;
  className?: string;
}

const SIZE_CLASSES: Record<MemberAvatarSize, string> = {
  xs: 'w-7 h-7 text-[10px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-16 h-16 text-lg',
  xl: 'w-20 h-20 text-xl',
  '2xl': 'w-24 h-24 text-2xl',
};

function computeInitials(name?: string, email?: string): string {
  const cleanName = (name || '').trim();
  if (cleanName && !cleanName.includes('@')) {
    const parts = cleanName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return cleanName.slice(0, 2).toUpperCase();
  }
  const cleanEmail = (email || cleanName).trim();
  if (cleanEmail) {
    const local = cleanEmail.split('@')[0];
    const parts = local.split(/[._-]+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return local.slice(0, 2).toUpperCase();
  }
  return 'MB';
}

export function MemberAvatar({
  src,
  updatedAt,
  name,
  email,
  size = 'md',
  className = '',
}: MemberAvatarProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src, updatedAt]);

  const finalSrc = src && !failed ? appendPhotoCacheBust(src, updatedAt) : '';
  const initials = computeInitials(name, email);
  const altLabel = (name || email || 'Member').trim();

  if (finalSrc) {
    return (
      <div
        className={`relative rounded-full overflow-hidden shrink-0 aspect-square border-2 border-[#E5D4AC] bg-[#FBF7EE] shadow-xs ${SIZE_CLASSES[size]} ${className}`}
      >
        <img
          src={finalSrc}
          alt={altLabel}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover object-center block"
        />
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={altLabel}
      className={`rounded-full shrink-0 aspect-square border border-[#E5D4AC] bg-[#FBF7EE] text-[#9A6F18] font-semibold flex items-center justify-center select-none shadow-xs ${SIZE_CLASSES[size]} ${className}`}
    >
      {initials}
    </div>
  );
}
