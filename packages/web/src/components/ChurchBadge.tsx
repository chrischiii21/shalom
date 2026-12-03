import { assetUrl } from '../api';

/** The church's square logo, or its first letter on the brand colour when there's no logo. */
export function ChurchBadge({ name, logo, className = 'size-9' }: { name: string; logo?: string | null; className?: string }) {
  return logo ? (
    <img src={assetUrl(logo)} alt="" className={`${className} rounded-xl border border-line object-cover`} />
  ) : (
    <span
      className={`${className} flex shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white shadow-xs`}
      style={{ background: 'var(--church)' }}
      aria-hidden="true"
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
