import React from 'react';
import {UserPreferences} from '../types';

export const BrandLogo: React.FC<{compact?: boolean}> = ({compact = false}) => (
  <div className="flex items-center gap-2.5 shrink-0 whitespace-nowrap">
    <div className="flex h-10 w-10 items-center justify-center rounded-[12px_6px_12px_8px] border-[2.5px] border-[#141414] bg-[#FFE600] shadow-[3px_3px_0px_#141414] shrink-0">
      <svg viewBox="0 0 36 36" className="h-6 w-6" aria-hidden="true">
        <rect x="4" y="6" width="4" height="24" rx="1" fill="#141414" />
        <rect x="10" y="6" width="2.5" height="24" rx="1" fill="#141414" />
        <rect x="15" y="6" width="5" height="24" rx="1" fill="#8B5CF6" />
        <rect x="22" y="6" width="3" height="24" rx="1" fill="#141414" />
        <rect x="27" y="6" width="5" height="24" rx="1" fill="#38E59D" stroke="#141414" strokeWidth="1.5" />
        <rect x="2" y="16" width="32" height="4.5" rx="2" fill="#FF4D94" stroke="#141414" strokeWidth="1.5" />
      </svg>
    </div>
    {!compact && (
      <span className="font-display text-xl font-extrabold tracking-tight text-[#141414] dark:text-[#FAF7F0]">
        FoodScan <span className="text-[#FF4D94]">POP</span>
      </span>
    )}
  </div>
);

export const UserAvatar: React.FC<{
  avatarId: UserPreferences['avatarId'];
  size?: 'sm' | 'md' | 'lg';
}> = ({avatarId, size = 'md'}) => {
  const dims =
    size === 'sm' ? 'h-9 w-9' : size === 'lg' ? 'h-16 w-16' : 'h-11 w-11';

  const bgMap: Record<UserPreferences['avatarId'], string> = {
    zap: 'bg-[#FFE600]',
    berry: 'bg-[#FF4D94]',
    avocado: 'bg-[#38E59D]',
    bolt: 'bg-[#8B5CF6]',
  };

  return (
    <div
      className={`${dims} ${bgMap[avatarId]} flex items-center justify-center rounded-[14px_8px_14px_10px] border-[2.5px] border-[#141414] shadow-[3px_3px_0px_#141414] shrink-0`}
      aria-hidden="true"
    >
      {avatarId === 'zap' && (
        <svg viewBox="0 0 32 32" className="h-3/5 w-3/5">
          <path
            d="M18 3L7 18h8l-1 11 11-15h-8l1-11z"
            fill="#141414"
            stroke="#FAF7F0"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      )}
      {avatarId === 'berry' && (
        <svg viewBox="0 0 32 32" className="h-3/5 w-3/5">
          <circle cx="16" cy="18" r="9" fill="#FAF7F0" stroke="#141414" strokeWidth="2.5" />
          <path d="M12 9 L16 5 L20 9" stroke="#141414" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <circle cx="13" cy="17" r="1.5" fill="#141414" />
          <circle cx="19" cy="17" r="1.5" fill="#141414" />
          <path d="M13 21 Q16 23.5 19 21" stroke="#141414" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
      )}
      {avatarId === 'avocado' && (
        <svg viewBox="0 0 32 32" className="h-3/5 w-3/5">
          <path
            d="M16 4 C10 4 7 12 7 19 C7 25 11 28 16 28 C21 28 25 25 25 19 C25 12 22 4 16 4 Z"
            fill="#FFE600"
            stroke="#141414"
            strokeWidth="2.5"
          />
          <circle cx="16" cy="20" r="5" fill="#141414" />
        </svg>
      )}
      {avatarId === 'bolt' && (
        <svg viewBox="0 0 32 32" className="h-3/5 w-3/5">
          <path
            d="M16 4 L19.5 12.5 L28 16 L19.5 19.5 L16 28 L12.5 19.5 L4 16 L12.5 12.5 Z"
            fill="#FFE600"
            stroke="#141414"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </div>
  );
};
