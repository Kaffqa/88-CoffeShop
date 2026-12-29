import React from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'coffee';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#96591F] text-white hover:bg-[#7E4918] active:bg-[#6A3C13] border border-transparent',
  coffee:
    'bg-[#4A2C17] text-white hover:bg-[#3A2211] active:bg-[#2B180C] border border-transparent',
  secondary:
    'bg-white text-[#2B1D14] hover:bg-[#FAF6F0] active:bg-[#F1E8DC] border border-[#E8DDD0]',
  danger:
    'bg-[#B3261E] text-white hover:bg-[#931E18] active:bg-[#7A1813] border border-transparent',
  ghost:
    'bg-transparent text-[#6E5D50] hover:bg-[#FAF6F0] hover:text-[#2B1D14] border border-transparent',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs rounded-[4px] gap-1.5',
  md: 'min-h-[44px] px-4 py-2 text-sm rounded-[4px] gap-2',
  lg: 'min-h-[46px] px-5 py-2.5 text-sm sm:text-base rounded-[4px] gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={[
        'inline-flex items-center justify-center font-semibold transition-colors cursor-pointer whitespace-nowrap',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#96591F]',
        'disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth ? 'w-full' : '',
        className,
      ].join(' ')}
      {...props}
    />
  );
}
