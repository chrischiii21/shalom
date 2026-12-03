import { useId, useRef, type ReactNode } from 'react';

/** A button that asks before doing something destructive, using a native modal <dialog>. */
export function ConfirmButton({
  children,
  title,
  confirmLabel,
  onConfirm,
  className = 'btn-ghost text-live',
}: {
  children: ReactNode;
  title: string;
  confirmLabel: string;
  onConfirm: () => void;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  return (
    <>
      <button type="button" className={className} onClick={() => ref.current?.showModal()}>
        {children}
      </button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        className="glass-strong m-auto w-[min(24rem,90vw)] rounded-2xl p-6 text-ink"
        onClose={(e) => {
          const dialog = e.currentTarget;
          if (dialog.returnValue === 'confirm') onConfirm();
          dialog.returnValue = '';
        }}
      >
        <h1 id={titleId} className="mb-5 text-base font-semibold text-ink">
          {title}
        </h1>
        <form method="dialog" className="flex justify-end gap-2">
          <button value="cancel" className="btn-ghost" autoFocus>
            Cancel
          </button>
          <button value="confirm" className="btn bg-live hover:opacity-90">
            {confirmLabel}
          </button>
        </form>
      </dialog>
    </>
  );
}
