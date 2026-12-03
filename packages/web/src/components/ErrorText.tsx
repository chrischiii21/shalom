export function ErrorText({ error }: { error: string | null }) {
  return error ? (
    <p role="alert" className="rounded-xl border border-live/25 bg-live-soft px-3.5 py-2.5 text-sm font-medium text-live">
      {error}
    </p>
  ) : null;
}
