import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatTanggalID, getTodayWIB } from '../../lib/format';

interface DatePickerProps {
  id?: string;
  value: string; // YYYY-MM-DD
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
}

const BULAN_INDO = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const HARI_PENDEK = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function parseISO(iso: string): { year: number; month: number; day: number } {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    const today = getTodayWIB().split('-').map(Number);
    return { year: today[0], month: today[1] - 1, day: today[2] };
  }
  return { year: parts[0], month: parts[1] - 1, day: parts[2] };
}

function toISO(year: number, monthIndex: number, day: number): string {
  const y = String(year);
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function DatePicker({
  id,
  value,
  onChange,
  placeholder = 'Pilih tanggal',
  disabled = false,
  compact = false,
  className = '',
}: DatePickerProps) {
  const todayISO = getTodayWIB();
  const [open, setOpen] = useState(false);
  const parsed = useMemo(() => parseISO(value || todayISO), [value, todayISO]);
  const [viewYear, setViewYear] = useState(parsed.year);
  const [viewMonth, setViewMonth] = useState(parsed.month);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      const p = parseISO(value || todayISO);
      setViewYear(p.year);
      setViewMonth(p.month);
    }
  }, [open, value, todayISO]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const daysInPrevMonth = new Date(Date.UTC(viewYear, viewMonth, 0)).getUTCDate();

    const cells: Array<{ iso: string; day: number; currentMonth: boolean }> = [];

    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      const prevMonth = viewMonth === 0 ? 11 : viewMonth - 1;
      const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear;
      const d = daysInPrevMonth - i;
      cells.push({ iso: toISO(prevYear, prevMonth, d), day: d, currentMonth: false });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ iso: toISO(viewYear, viewMonth, d), day: d, currentMonth: true });
    }

    const remaining = 42 - cells.length;
    for (let d = 1; d <= remaining; d++) {
      const nextMonth = viewMonth === 11 ? 0 : viewMonth + 1;
      const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear;
      cells.push({ iso: toISO(nextYear, nextMonth, d), day: d, currentMonth: false });
    }

    return cells;
  }, [viewYear, viewMonth]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div ref={containerRef} className={['relative w-full', className].join(' ')}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((v) => !v)}
        className={[
          'w-full flex items-center justify-between gap-2 text-left rounded-[10px] border bg-white transition-all cursor-pointer tabular-nums',
          compact
            ? 'min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-xs sm:text-sm'
            : 'min-h-[44px] px-3.5 py-2 text-sm',
          open
            ? 'border-[#96591F] ring-2 ring-[#96591F]/25'
            : 'border-[#E8DDD0] hover:border-[#96591F]/60',
          disabled ? 'opacity-50 cursor-not-allowed' : '',
        ].join(' ')}
      >
        <span className={value ? 'text-[#2B1D14] font-medium' : 'text-[#6E5D50]'}>
          {value ? formatTanggalID(value) : placeholder}
        </span>
        <CalendarIcon
          className={[
            'w-4 h-4 shrink-0 transition-colors',
            open ? 'text-[#96591F]' : 'text-[#6E5D50]',
          ].join(' ')}
        />
      </button>

      {open && (
        <div className="absolute z-50 left-0 mt-1.5 w-[290px] bg-white border border-[#E8DDD0] rounded-2xl shadow-[0_14px_34px_rgba(43,29,20,0.16)] overflow-hidden">
          {/* Header Bulan Tahun */}
          <div className="bg-[#4A2C17] text-white px-3.5 py-2.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Bulan sebelumnya"
              className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-semibold tracking-tight">
              {BULAN_INDO[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Bulan berikutnya"
              className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Nama Hari */}
          <div className="grid grid-cols-7 gap-0.5 px-2.5 pt-2.5 pb-1">
            {HARI_PENDEK.map((h) => (
              <div
                key={h}
                className="text-center text-[11px] font-semibold text-[#6E5D50] py-1"
              >
                {h}
              </div>
            ))}
          </div>

          {/* Grid Tanggal */}
          <div className="grid grid-cols-7 gap-0.5 px-2.5 pb-2.5">
            {calendarCells.map((cell) => {
              const isSelected = cell.iso === value;
              const isToday = cell.iso === todayISO;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => {
                    onChange(cell.iso);
                    setOpen(false);
                  }}
                  className={[
                    'h-9 w-full rounded-lg text-xs tabular-nums transition-colors cursor-pointer flex items-center justify-center',
                    isSelected
                      ? 'bg-[#96591F] text-white font-bold shadow-sm'
                      : isToday
                      ? 'border border-[#4A2C17] text-[#4A2C17] font-bold bg-[#FAF6F0]'
                      : cell.currentMonth
                      ? 'text-[#2B1D14] font-medium hover:bg-[#FAF6F0]'
                      : 'text-[#6E5D50]/45 hover:bg-[#FAF6F0]',
                  ].join(' ')}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          {/* Footer Quick Action */}
          <div className="px-3 py-2 border-t border-[#E8DDD0] bg-[#FAF6F0]/60 flex items-center justify-between">
            <span className="text-[11px] text-[#6E5D50]">
              Terpilih: <strong className="text-[#2B1D14]">{formatTanggalID(value)}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                onChange(todayISO);
                setOpen(false);
              }}
              className="text-xs font-semibold text-[#96591F] hover:text-[#4A2C17] cursor-pointer px-2 py-1 rounded-md hover:bg-[#E8DDD0]/50 transition-colors"
            >
              Hari Ini
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
