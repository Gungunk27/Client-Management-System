import { useState } from 'react';
import type { Person } from '../types/workos';

interface AvatarProps {
  person?: Person;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-7 h-7 text-xs',
  md: 'w-9 h-9 text-xs',
  lg: 'w-11 h-11 text-sm',
};

export function Avatar({ person, size = 'sm' }: AvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const initials = (person?.name || 'WO')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (person?.avatarUrl && !imgFailed) {
    return (
      <img
        src={person.avatarUrl}
        alt={person.name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${SIZE_CLASSES[size]} rounded-full object-cover border border-slate-200 shrink-0 bg-slate-100`}
      />
    );
  }

  return (
    <div
      aria-label={person?.name || 'User'}
      className={`${SIZE_CLASSES[size]} rounded-full bg-slate-800 text-white font-medium flex items-center justify-center shrink-0 select-none`}
    >
      {initials}
    </div>
  );
}
