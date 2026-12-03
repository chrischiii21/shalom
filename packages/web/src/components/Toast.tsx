import { useEffect } from 'react';

/** Floating corner confirmation toast that auto-dismisses instead of staying pinned inline. */
export function Toast({
  message,
  onClose,
  duration = 4000,
}: {
  message: string | null;
  onClose: () => void;
  duration?: number;
}) {
  useEffect(() => {
    if (!message || duration <= 0) return;
    const timer = setTimeout(onClose, duration);
    return () => clearTimeout(timer);
  }, [message, duration, onClose]);

  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed right-4 bottom-24 z-50 max-w-sm lg:right-6 lg:bottom-6"
    >
      <div className="glass-strong flex items-center gap-3 rounded-2xl border border-ready/30 px-4 py-3 text-sm text-ink shadow-xl">
        <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-ready text-xs font-bold text-white">
          ✓
        </span>
        <p className="min-w-0 flex-1 font-medium">{message}</p>
        <button
          type="button"
          aria-label="Dismiss"
          onClick={onClose}
          className="rounded-lg p-1 text-faint transition hover:bg-subtle hover:text-ink"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
