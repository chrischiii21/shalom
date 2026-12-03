import type { SectionSummary } from '@setflow/web';

/** Build a song flow: tap a section to add it, tap a chip to remove it. */
export function FlowEditor({
  sections,
  flow,
  onChange,
  defaultFlow,
}: {
  sections: SectionSummary[];
  flow: string[];
  onChange: (flow: string[]) => void;
  defaultFlow?: string[];
}) {
  const label = (id: string) => sections.find((s) => s.id === id)?.label ?? id;
  return (
    <div className="space-y-2.5">
      <ol className="flex flex-wrap gap-1.5" aria-label="Flow">
        {flow.length === 0 && <li className="text-sm text-muted">No sections yet. Tap one below.</li>}
        {flow.map((id, i) => (
          <li key={i}>
            <button
              type="button"
              className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-white transition hover:bg-accent-hover"
              onClick={() => onChange(flow.filter((_, j) => j !== i))}
              aria-label={`Remove ${label(id)} (position ${i + 1})`}
            >
              {label(id)} ×
            </button>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-muted">Add:</span>
        {sections.map((section) => (
          <button
            key={section.id}
            type="button"
            className="rounded-full border border-line-strong bg-surface px-3 py-1 text-xs font-medium text-ink transition hover:bg-subtle"
            onClick={() => onChange([...flow, section.id])}
          >
            + {section.label}
          </button>
        ))}
        {defaultFlow && (
          <button type="button" className="ml-auto text-xs font-medium text-accent-ink hover:underline" onClick={() => onChange(defaultFlow)}>
            Reset
          </button>
        )}
      </div>
    </div>
  );
}
