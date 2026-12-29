import React from 'react';

interface CardProps {
  children: React.ReactNode;
  headerTitle?: string;
  headerRight?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}

export function Card({
  children,
  headerTitle,
  headerRight,
  className = '',
  bodyClassName = 'p-4 sm:p-5',
}: CardProps) {
  return (
    <section
      className={[
        'bg-white border border-[#E8DDD0] rounded-2xl overflow-hidden',
        className,
      ].join(' ')}
    >
      {headerTitle && (
        <div className="bg-[#4A2C17] text-white px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
          <h2 className="text-sm sm:text-base font-semibold tracking-tight">{headerTitle}</h2>
          {headerRight}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}
