import React from 'react';

type BadgeTone = 'safe' | 'warning' | 'critical' | 'neutral' | 'coffee';

interface BadgeProps {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  safe: 'bg-[#2E7D32] text-white',
  warning: 'bg-[#F2B632] text-[#2B1D14]',
  critical: 'bg-[#B3261E] text-white',
  neutral: 'bg-[#E8DDD0] text-[#2B1D14]',
  coffee: 'bg-[#4A2C17] text-white',
};

export function Badge({ tone = 'neutral', children, className = '' }: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold leading-5 whitespace-nowrap',
        TONE_CLASSES[tone],
        className,
      ].join(' ')}
    >
      {children}
    </span>
  );
}

export function getHealthBadge(health: string, daysLeft: number): { tone: BadgeTone; label: string } {
  if (health === 'expired' || daysLeft < 0) {
    return { tone: 'critical', label: 'KEDALUWARSA' };
  }
  if (health === 'critical') {
    return { tone: 'critical', label: daysLeft === 0 ? 'Kritis Hari Ini' : `Kritis H-${daysLeft}` };
  }
  if (daysLeft <= 20) {
    return { tone: 'safe', label: `Aman H-${daysLeft}` };
  }
  return { tone: 'safe', label: 'Aman' };
}
