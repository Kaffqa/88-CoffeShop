import { useEffect, useState } from 'react';
import { CheckCircle2, RotateCcw, X } from 'lucide-react';

export interface ToastState {
  id: number;
  message: string;
  tone?: 'success' | 'error' | 'info';
  onUndo?: () => Promise<void> | void;
  durationMs?: number;
}

interface ToastUndoProps {
  toast: ToastState | null;
  onDismiss: () => void;
}

export function ToastUndo({ toast, onDismiss }: ToastUndoProps) {
  const [secondsLeft, setSecondsLeft] = useState(5);

  useEffect(() => {
    if (!toast) return;
    const duration = toast.durationMs ?? (toast.onUndo ? 5000 : 3500);
    setSecondsLeft(Math.ceil(duration / 1000));

    const timer = setTimeout(onDismiss, duration);
    const interval = toast.onUndo
      ? setInterval(() => {
          setSecondsLeft((s) => Math.max(0, s - 1));
        }, 1000)
      : undefined;

    return () => {
      clearTimeout(timer);
      if (interval) clearInterval(interval);
    };
  }, [toast, onDismiss]);

  if (!toast) return null;

  const bgClass =
    toast.tone === 'error'
      ? 'bg-[#B3261E] text-white'
      : 'bg-[#2B1D14] text-white';

  return (
    <div className="fixed bottom-20 md:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-[60] flex justify-center sm:justify-end pointer-events-none">
      <div
        className={[
          'pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border border-white/10 max-w-md w-full sm:w-auto',
          bgClass,
        ].join(' ')}
      >
        <CheckCircle2 className="w-4 h-4 shrink-0 text-[#F2B632]" />
        <p className="text-sm font-medium flex-1">{toast.message}</p>
        {toast.onUndo && (
          <button
            type="button"
            onClick={async () => {
              await toast.onUndo?.();
              onDismiss();
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#96591F] hover:bg-[#7E4918] text-xs font-semibold text-white cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Batal ({secondsLeft}d)
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup notifikasi"
          className="p-1 text-white/70 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
