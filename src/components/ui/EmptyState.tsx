import React from 'react';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-4 bg-[#FAF6F0] border border-dashed border-[#E8DDD0] rounded-xl">
      <div className="w-11 h-11 rounded-full bg-white border border-[#E8DDD0] flex items-center justify-center text-[#6E5D50] mb-3">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-[#2B1D14]">{title}</h3>
      <p className="text-xs sm:text-sm text-[#6E5D50] mt-1 max-w-sm">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
