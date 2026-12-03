import { MAJOR_KEYS, MINOR_KEYS } from '@setflow/shared';
import { useEffect, useId, useRef, useState } from 'react';

export function KeySelect({
  value,
  onChange,
  id,
  compact = false,
  buttonClassName = '',
}: {
  value: string;
  onChange: (key: string) => void;
  id?: string;
  compact?: boolean;
  buttonClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = () => {
    if (!open && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      setOpenUp(window.innerHeight - rect.bottom < 300 && rect.top > 300);
    }
    setOpen((v) => !v);
  };

  return (
    <div ref={ref} className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
        className={`field flex items-center gap-1.5 font-mono font-semibold text-ink ${
          compact ? 'min-h-9 justify-center px-3 py-1.5' : 'justify-between'
        } ${buttonClassName}`}
      >
        <span className="leading-none">{value}</span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`size-4 shrink-0 text-muted transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div
          id={panelId}
          role="listbox"
          aria-label="Musical key"
          className={`glass-strong absolute z-50 w-64 max-w-[calc(100vw-2rem)] space-y-3 rounded-2xl p-3 shadow-2xl ${
            compact ? 'left-1/2 -translate-x-1/2' : 'left-0'
          } ${
            openUp ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          }`}
        >
          <div>
            <p className="mb-1.5 px-0.5 font-mono text-[10px] font-semibold tracking-wider text-muted uppercase">Major</p>
            <div className="grid grid-cols-4 gap-1">
              {MAJOR_KEYS.map((key) => {
                const active = value === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => {
                      onChange(key);
                      setOpen(false);
                    }}
                    className={`rounded-xl py-1.5 font-mono text-xs font-semibold transition ${
                      active ? 'bg-accent text-white shadow-xs' : 'bg-subtle/60 text-ink hover:bg-subtle'
                    }`}
                  >
                    {key}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-1.5 px-0.5 font-mono text-[10px] font-semibold tracking-wider text-muted uppercase">Minor</p>
            <div className="grid grid-cols-4 gap-1">
              {MINOR_KEYS.map((key) => {
                const active = value === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => {
                      onChange(key);
                      setOpen(false);
                    }}
                    className={`rounded-xl py-1.5 font-mono text-xs font-semibold transition ${
                      active ? 'bg-accent text-white shadow-xs' : 'bg-subtle/60 text-ink hover:bg-subtle'
                    }`}
                  >
                    {key}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
