import React from 'react';

interface WaveformBarProps {
  peaks: number[];
  active?: boolean;
  accent?: 'indigo' | 'emerald' | 'rose' | 'amber';
  heightClass?: string;
}

export const WaveformBar: React.FC<WaveformBarProps> = ({
  peaks,
  active = false,
  accent = 'indigo',
  heightClass = 'h-12',
}) => {
  const colorMap = {
    indigo: active ? 'bg-indigo-500' : 'bg-indigo-400/60 dark:bg-indigo-400/50',
    emerald: active ? 'bg-emerald-500' : 'bg-emerald-400/65 dark:bg-emerald-400/55',
    rose: active ? 'bg-rose-500' : 'bg-rose-400/65 dark:bg-rose-400/55',
    amber: active ? 'bg-amber-500' : 'bg-amber-400/65 dark:bg-amber-400/55',
  }[accent];

  return (
    <div
      className={`flex items-center justify-between gap-[2px] w-full ${heightClass} px-1`}
      aria-hidden="true"
    >
      {peaks.map((peak, idx) => {
        const pct = Math.max(10, Math.min(100, Math.round(peak * 100)));
        return (
          <div
            key={idx}
            className={`flex-1 rounded-full transition-all duration-100 ${colorMap}`}
            style={{ height: `${pct}%` }}
          />
        );
      })}
    </div>
  );
};
