import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
  badgeText?: string;
  badgeTone?: 'critical' | 'warning' | 'safe' | 'neutral';
}

interface SelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  compact?: boolean;
}

const BADGE_CLASSES: Record<NonNullable<SelectOption['badgeTone']>, string> = {
  critical: 'bg-[#B3261E] text-white',
  warning: 'bg-[#F2B632] text-[#2B1D14]',
  safe: 'bg-[#2E7D32] text-white',
  neutral: 'bg-[#E8DDD0] text-[#2B1D14]',
};

export function Select({
  id,
  value,
  onChange,
  options,
  placeholder = 'Pilih opsi...',
  disabled = false,
  className = '',
  compact = false,
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selected = options.find((o) => o.value === value) ?? null;

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightIndex((i) => Math.min(options.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && highlightIndex >= 0 && options[highlightIndex]) {
        e.preventDefault();
        onChange(options[highlightIndex].value);
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open, highlightIndex, options, onChange]);

  const toggleOpen = () => {
    if (disabled) return;
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        const idx = options.findIndex((o) => o.value === value);
        setHighlightIndex(idx >= 0 ? idx : 0);
      }
      return next;
    });
  };

  return (
    <div ref={containerRef} className={['relative w-full', className].join(' ')}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={toggleOpen}
        className={[
          'w-full flex items-center justify-between gap-2 text-left rounded-[10px] border bg-white transition-all cursor-pointer',
          compact
            ? 'min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-xs sm:text-sm'
            : 'min-h-[44px] px-3.5 py-2 text-sm',
          open
            ? 'border-[#96591F] ring-2 ring-[#96591F]/25'
            : 'border-[#E8DDD0] hover:border-[#96591F]/60',
          disabled ? 'opacity-50 cursor-not-allowed' : '',
        ].join(' ')}
      >
        <span className={['truncate', selected ? 'text-[#2B1D14] font-medium' : 'text-[#6E5D50]'].join(' ')}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={[
            'w-4 h-4 text-[#6E5D50] shrink-0 transition-transform duration-150',
            open ? 'rotate-180 text-[#96591F]' : '',
          ].join(' ')}
        />
      </button>

      {open && (
        <ul
          id={listboxId}
          role="listbox"
          className="absolute z-50 left-0 right-0 mt-1.5 max-h-64 overflow-y-auto bg-white border border-[#E8DDD0] rounded-xl shadow-[0_12px_32px_rgba(43,29,20,0.14)] p-1.5 space-y-0.5"
        >
          {options.length === 0 ? (
            <li className="px-3 py-2.5 text-xs text-[#6E5D50] text-center">Tidak ada pilihan</li>
          ) : (
            options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === highlightIndex;
              return (
                <li
                  key={opt.value}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightIndex(idx)}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={[
                    'flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm cursor-pointer transition-colors',
                    isSelected
                      ? 'bg-[#FAF6F0] text-[#4A2C17] font-semibold'
                      : isHighlighted
                      ? 'bg-[#FAF6F0]/70 text-[#2B1D14]'
                      : 'text-[#2B1D14] hover:bg-[#FAF6F0]',
                  ].join(' ')}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="truncate">{opt.label}</span>
                      {opt.badgeText && (
                        <span
                          className={[
                            'px-1.5 py-0.5 rounded text-[10px] font-bold leading-none shrink-0',
                            BADGE_CLASSES[opt.badgeTone ?? 'neutral'],
                          ].join(' ')}
                        >
                          {opt.badgeText}
                        </span>
                      )}
                    </div>
                    {opt.sublabel && (
                      <p className="text-xs text-[#6E5D50] font-normal mt-0.5 truncate">
                        {opt.sublabel}
                      </p>
                    )}
                  </div>
                  {isSelected && <Check className="w-4 h-4 text-[#96591F] shrink-0" />}
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
