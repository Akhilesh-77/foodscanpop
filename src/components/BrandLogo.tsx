import React from 'react';
import {Apple, Leaf, ShieldCheck, Sparkles} from 'lucide-react';
import {UserPreferences} from '../types';

export const BrandLogo: React.FC<{compact?: boolean}> = ({compact = false}) => (
  <div className="flex items-center gap-2.5 shrink-0 whitespace-nowrap">
    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white shadow-xs dark:bg-teal-600 shrink-0">
      <svg viewBox="0 0 28 28" className="h-5 w-5" fill="none" aria-hidden="true">
        <path
          d="M5 9V6.5C5 5.67 5.67 5 6.5 5H9M19 5H21.5C22.33 5 23 5.67 23 6.5V9M23 19V21.5C23 22.33 22.33 23 21.5 23H19M9 23H6.5C5.67 23 5 22.33 5 21.5V19"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <rect x="8.5" y="9" width="2" height="10" rx="0.8" fill="currentColor" />
        <rect x="12.5" y="9" width="1.6" height="10" rx="0.8" fill="currentColor" />
        <rect x="16" y="9" width="2.4" height="10" rx="0.8" fill="currentColor" />
        <line x1="6" y1="14" x2="22" y2="14" stroke="#5EEAD4" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </div>
    {!compact && (
      <div className="flex flex-col leading-none">
        <span className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
          FoodScan
        </span>
        <span className="text-[10px] font-medium tracking-wide text-slate-500 dark:text-slate-400">
          Health Analyzer
        </span>
      </div>
    )}
  </div>
);

export const UserAvatar: React.FC<{
  avatarId: UserPreferences['avatarId'];
  size?: 'sm' | 'md' | 'lg';
}> = ({avatarId, size = 'md'}) => {
  const dims =
    size === 'sm' ? 'h-9 w-9' : size === 'lg' ? 'h-14 w-14' : 'h-11 w-11';
  const iconDims =
    size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-5 w-5';

  const styleMap: Record<UserPreferences['avatarId'], string> = {
    zap: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800',
    berry: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
    avocado: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    bolt: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
  };

  return (
    <div
      className={`${dims} ${styleMap[avatarId]} flex items-center justify-center rounded-xl border shrink-0`}
      aria-hidden="true"
    >
      {avatarId === 'zap' && <ShieldCheck className={iconDims} />}
      {avatarId === 'berry' && <Apple className={iconDims} />}
      {avatarId === 'avocado' && <Leaf className={iconDims} />}
      {avatarId === 'bolt' && <Sparkles className={iconDims} />}
    </div>
  );
};
