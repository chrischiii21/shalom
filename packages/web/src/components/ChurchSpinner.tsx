import { useContext } from 'react';
import { AuthContext } from '../auth';
import { assetUrl } from '../api';

const LOGO_CACHE_KEY = 'shalom.churchLogo';
const NAME_CACHE_KEY = 'shalom.churchName';

/** Animated loading spinner featuring the church's uploaded logo inside a smooth spinning ring. */
export function ChurchSpinner({
  logo,
  name,
  label = 'Loading…',
  size = 'lg',
  inline = false,
}: {
  logo?: string | null;
  name?: string;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  inline?: boolean;
}) {
  const auth = useContext(AuthContext);
  const resolvedLogo = logo ?? auth?.current?.church.logoSquareUrl ?? (typeof localStorage !== 'undefined' ? localStorage.getItem(LOGO_CACHE_KEY) : null);
  const resolvedName = name ?? auth?.current?.church.name ?? (typeof localStorage !== 'undefined' ? localStorage.getItem(NAME_CACHE_KEY) : null) ?? 'Shalom';

  const dims =
    size === 'sm'
      ? { ring: 'size-8', inner: 'size-6 text-[10px]' }
      : size === 'md'
        ? { ring: 'size-12', inner: 'size-9 text-xs' }
        : { ring: 'size-16', inner: 'size-12 text-sm' };

  const spinner = (
    <div className="flex flex-col items-center justify-center gap-3">
      <div className={`relative flex items-center justify-center ${dims.ring}`}>
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-spin rounded-full border-2 border-line-strong border-t-accent"
        />
        {resolvedLogo ? (
          <img src={assetUrl(resolvedLogo)} alt="" className={`${dims.inner} rounded-full object-cover shadow-xs`} />
        ) : (
          <span
            aria-hidden="true"
            className={`${dims.inner} flex items-center justify-center rounded-full font-bold text-white shadow-xs`}
            style={{ background: 'var(--church)' }}
          >
            {resolvedName.trim().charAt(0).toUpperCase()}
          </span>
        )}
      </div>
      {label && <p className="font-mono text-xs font-medium text-muted">{label}</p>}
    </div>
  );

  if (inline) return <div className="flex items-center justify-center py-12">{spinner}</div>;
  return <div className="flex min-h-dvh items-center justify-center">{spinner}</div>;
}
