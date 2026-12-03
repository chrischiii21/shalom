import { useState } from 'react';

type Note = { id: string; text: string };

const SEEN_KEY = 'shalom.whatsNew.seen';

/**
 * "What's new" banner, shown once after a deploy that changed this app.
 * Notes are the app's own commits, baked in at build time (scripts/build-info.mjs).
 * A first-time visitor sees nothing: we only remember where they are.
 */
export function WhatsNew() {
  const notes: Note[] = JSON.parse(import.meta.env.VITE_RELEASE_NOTES || '[]');
  const latest = notes[0]?.id;
  const [seen, setSeen] = useState(() => {
    const saved = localStorage.getItem(SEEN_KEY);
    if (!saved && latest) localStorage.setItem(SEEN_KEY, latest);
    return saved ?? latest;
  });
  if (!latest || seen === latest) return null;

  const at = notes.findIndex((n) => n.id === seen);
  const fresh = at === -1 ? notes : notes.slice(0, at);
  const dismiss = () => {
    localStorage.setItem(SEEN_KEY, latest);
    setSeen(latest);
  };

  return (
    <section role="status" className="mb-6 rounded-2xl border border-accent/25 bg-accent-soft px-5 py-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-ink">This app was updated. What's new:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
            {fresh.map((n) => (
              <li key={n.id}>{n.text}</li>
            ))}
          </ul>
        </div>
        <button type="button" onClick={dismiss} className="btn-ghost h-8 shrink-0 px-3 text-xs">
          Got it
        </button>
      </div>
    </section>
  );
}
