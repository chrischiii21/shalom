import { ROLE_LABELS, ROLES, type Role } from '@shalom/shared';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { api, ApiError, applyChurchTheme, ConfirmButton, ErrorText, extractLogoColors, formatDate, Toast, tokenStore, useAuth, useChurchPath, useLoad, type Church, type User } from '@shalom/web';

interface MemberRow {
  user: User;
  roles: Role[];
  joinedAt?: string;
  viaInvite?: boolean;
}

interface InviteMember {
  id: string;
  name: string;
  email: string;
  lastLoginAt: string | null;
  joinedAt: string;
}

interface Invite {
  id: string;
  roles: Role[];
  url: string;
  uses: number;
  maxUses: number;
  expiresAt: string;
  acceptedBy?: InviteMember[];
}

const API_BASE = import.meta.env.VITE_API_URL ?? '';

function formatLastLogin(iso?: string | null): string {
  if (!iso) return 'Not logged in yet';
  const d = new Date(iso);
  return `Logged in ${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;
}

function RoleChecks({
  name,
  defaultValue = [],
  onChangeRoles,
}: {
  name: string;
  defaultValue?: Role[];
  onChangeRoles?: (roles: Role[]) => void;
}) {
  const [selected, setSelected] = useState<Role[]>(defaultValue);

  const toggle = (role: Role) => {
    const next = selected.includes(role) ? selected.filter((r) => r !== role) : [...selected, role];
    if (onChangeRoles && next.length === 0) return;
    setSelected(next);
    onChangeRoles?.(next);
  };

  return (
    <fieldset className="flex flex-wrap gap-1.5">
      <legend className="sr-only">Roles</legend>
      {ROLES.map((role) => {
        const active = selected.includes(role);
        return (
          <label
            key={role}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-semibold transition select-none ${
              active ? 'border-accent/45 bg-accent-soft text-accent-ink shadow-2xs' : 'glass-strong text-muted hover:text-ink'
            }`}
          >
            <input type="checkbox" name={name} value={role} checked={active} onChange={() => toggle(role)} className="sr-only" />
            <span
              aria-hidden="true"
              className={`flex size-3.5 items-center justify-center rounded border transition ${
                active ? 'border-accent bg-accent text-white' : 'border-line-strong bg-subtle'
              }`}
            >
              {active && (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className="size-2.5">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              )}
            </span>
            {ROLE_LABELS[role]}
          </label>
        );
      })}
    </fieldset>
  );
}

function LogoUploader({
  kind,
  label,
  hint,
  value,
  busy,
  onUpload,
  onChangeUrl,
}: {
  kind: 'square' | 'wide';
  label: string;
  hint: string;
  value: string;
  busy: boolean;
  onUpload: (file: File) => void;
  onChangeUrl: (url: string) => void;
}) {
  const [showUrl, setShowUrl] = useState(false);
  const previewSrc = value.startsWith('/') ? `${API_BASE}${value}` : value;
  const inputId = `logo-file-${kind}`;

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) onUpload(file);
  };

  return (
    <div className="glass-strong space-y-2.5 rounded-2xl p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-ink">{label}</p>
          <p className="text-[11px] text-muted">{hint}</p>
        </div>
        {value && (
          <button type="button" onClick={() => onChangeUrl('')} className="shrink-0 text-[11px] font-medium text-live hover:underline">
            Remove
          </button>
        )}
      </div>

      <div className="flex items-center gap-3">
        <div
          className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-subtle/70 ${
            kind === 'wide' ? 'h-12 w-20' : 'size-12'
          }`}
        >
          {previewSrc ? (
            <img src={previewSrc} alt={label} className="size-full object-contain p-1" />
          ) : (
            <span className="font-mono text-[9px] text-faint uppercase">Empty</span>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
          <label htmlFor={inputId} className="btn-ghost min-h-8 cursor-pointer whitespace-nowrap px-3 py-1 text-xs">
            {busy ? 'Uploading…' : value ? 'Replace image' : 'Upload logo'}
          </label>
          <input
            id={inputId}
            type="file"
            accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={onFile}
            disabled={busy}
            className="sr-only"
          />
          <button
            type="button"
            onClick={() => setShowUrl((v) => !v)}
            className="whitespace-nowrap text-[11px] text-faint hover:text-accent-ink"
          >
            {showUrl ? 'Hide URL' : 'Or use image URL'}
          </button>
        </div>
      </div>

      {showUrl && (
        <input
          type="text"
          placeholder="https://example.com/logo.png"
          value={value}
          onChange={(e) => onChangeUrl(e.target.value)}
          className="field min-h-8 py-1 text-xs"
        />
      )}
    </div>
  );
}

export function AdminPage() {
  const base = useChurchPath();
  const { refresh, user: me } = useAuth();
  const church = useLoad(() => api<{ church: Church }>(base), [base]);
  const members = useLoad(() => api<{ members: MemberRow[] }>(`${base}/members`), [base]);
  const invites = useLoad(() => api<{ invites: Invite[] }>(`${base}/invites`), [base]);
  const [error, setError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [uploading, setUploading] = useState<'square' | 'wide' | null>(null);
  const [logoSquareUrl, setLogoSquareUrl] = useState<string | null>(null);
  const [logoWideUrl, setLogoWideUrl] = useState<string | null>(null);
  const [brandColor, setBrandColor] = useState<string | null>(null);
  const [logoPalette, setLogoPalette] = useState<string[]>([]);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const fail = (e: Error) => setError(e.message);

  const c = church.data?.church;
  const squareVal = logoSquareUrl ?? c?.logoSquareUrl ?? '';
  const wideVal = logoWideUrl ?? c?.logoWideUrl ?? '';
  const colorVal = brandColor ?? c?.brandColor ?? '#ff7324';

  const pickColor = (hex: string) => {
    setBrandColor(hex);
    applyChurchTheme(hex);
  };

  // Extract palette quietly from an already-uploaded logo so swatches are ready to pick from.
  useEffect(() => {
    const src = squareVal || wideVal;
    if (!src) return;
    let active = true;
    const url = src.startsWith('/') ? `${API_BASE}${src}` : src;
    void extractLogoColors(url).then((extracted) => {
      if (active && extracted) setLogoPalette(extracted.palette);
    });
    return () => {
      active = false;
    };
  }, [squareVal, wideVal]);

  const fetchFromLogo = async () => {
    const src = squareVal || wideVal;
    if (!src) return;
    const url = src.startsWith('/') ? `${API_BASE}${src}` : src;
    const extracted = await extractLogoColors(url);
    if (!extracted) {
      setError("Couldn't read colors from that image URL. Pick a custom color instead.");
      return;
    }
    setLogoPalette(extracted.palette);
    pickColor(extracted.primary);
    setToastMsg('Fetched color from your logo — click Save changes or pick another swatch.');
  };

  const uploadLogo = async (kind: 'square' | 'wide', file: File) => {
    setUploading(kind);
    setError(null);
    setToastMsg(null);
    try {
      const [res, extracted] = await Promise.all([
        fetch(`${API_BASE}/api${base}/logo?kind=${kind}&name=${encodeURIComponent(file.name)}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${tokenStore.get()}`, 'Content-Type': file.type || 'application/octet-stream' },
          body: file,
        }),
        extractLogoColors(file),
      ]);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new ApiError(res.status, data.error ?? 'Could not upload the logo');
      if (kind === 'square') setLogoSquareUrl(data.church.logoSquareUrl ?? '');
      else setLogoWideUrl(data.church.logoWideUrl ?? '');

      if (extracted) {
        setLogoPalette(extracted.palette);
        pickColor(extracted.primary);
        await api(base, { method: 'PATCH', body: { brandColor: extracted.primary } });
        setToastMsg('Logo uploaded & theme color matched automatically.');
      } else {
        setToastMsg('Logo uploaded.');
      }
      await refresh();
      church.reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Can't reach Shalom. Check your internet connection.");
    } finally {
      setUploading(null);
    }
  };

  const saveChurch = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setError(null);
    setToastMsg(null);
    await api(base, {
      method: 'PATCH',
      body: { ...form, brandColor: colorVal, logoSquareUrl: squareVal, logoWideUrl: wideVal },
    }).then(() => {
      setToastMsg('Church settings saved.');
      return refresh();
    }, fail);
  };

  const createInvite = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formEl = e.currentTarget;
    const roles = new FormData(formEl).getAll('inviteRoles');
    setError(null);
    await api(`${base}/invites`, { body: { roles } }).then(() => {
      invites.reload();
    }, fail);
  };

  const copyInvite = (invite: Invite) => {
    void navigator.clipboard.writeText(invite.url);
    setCopiedId(invite.id);
    setTimeout(() => setCopiedId((id) => (id === invite.id ? null : id)), 2000);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">Church settings</p>
        <h1 className="page-title mt-1.5">Your church</h1>
      </div>
      <ErrorText error={error ?? church.error} />

      <div className="grid items-start gap-5 lg:grid-cols-12 lg:gap-6">
        {/* Left: Compact Details & Branding */}
        {c && (
          <form onSubmit={saveChurch} className="card space-y-4 lg:col-span-5">
            <h2 className="section-label">Details and branding</h2>

            <div className="grid grid-cols-[1fr_auto] items-end gap-3">
              <div>
                <label className="label" htmlFor="name">Church name</label>
                <input id="name" name="name" required defaultValue={c.name} className="field" autoComplete="organization" />
              </div>
              <div>
                <label className="label" htmlFor="brand">Accent</label>
                <label
                  htmlFor="brand"
                  className="field flex h-10 w-auto cursor-pointer items-center gap-2 px-2.5"
                >
                  <span className="size-5 rounded-md border border-line-strong" style={{ background: colorVal }} />
                  <span className="font-mono text-xs text-muted">{colorVal}</span>
                  <input
                    id="brand"
                    name="brandColor"
                    type="color"
                    value={colorVal}
                    onChange={(e) => pickColor(e.target.value)}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            <div className="space-y-2">
              {logoPalette.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 font-mono text-[10px] font-semibold tracking-wider text-muted uppercase">From logo:</span>
                  {logoPalette.map((swatch) => (
                    <button
                      key={`logo-${swatch}`}
                      type="button"
                      aria-label={`Use logo color ${swatch}`}
                      onClick={() => pickColor(swatch)}
                      className={`size-6 rounded-full border border-black/10 transition ${
                        colorVal.toLowerCase() === swatch ? 'scale-110 ring-2 ring-accent ring-offset-2 ring-offset-surface' : 'opacity-85 hover:opacity-100'
                      }`}
                      style={{ background: swatch }}
                    />
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-1.5">
                {['#ff7324', '#2563eb', '#0d9488', '#7c3aed', '#db2777', '#16a34a', '#dc2626'].map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={`Set church color ${swatch}`}
                    onClick={() => pickColor(swatch)}
                    className={`size-6 rounded-full border border-black/10 transition ${
                      colorVal.toLowerCase() === swatch ? 'scale-110 ring-2 ring-accent ring-offset-2 ring-offset-surface' : 'opacity-85 hover:opacity-100'
                    }`}
                    style={{ background: swatch }}
                  />
                ))}
                {(squareVal || wideVal) && (
                  <button type="button" onClick={fetchFromLogo} className="ml-auto text-xs font-semibold text-accent-ink hover:underline">
                    Match logo
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="location">Location</label>
                <input id="location" name="location" defaultValue={c.location ?? ''} className="field" autoComplete="address-level2" />
              </div>
              <div>
                <label className="label" htmlFor="ccli">CCLI licence #</label>
                <input id="ccli" name="ccliLicenseNumber" defaultValue={c.ccliLicenseNumber ?? ''} className="field" autoComplete="off" />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <LogoUploader
                kind="square"
                label="Square logo"
                hint="Headers, loading spinner & corner mark."
                value={squareVal}
                busy={uploading === 'square'}
                onUpload={(file) => void uploadLogo('square', file)}
                onChangeUrl={setLogoSquareUrl}
              />
              <LogoUploader
                kind="wide"
                label="Wide logo"
                hint="Projector full-screen logo slide."
                value={wideVal}
                busy={uploading === 'wide'}
                onUpload={(file) => void uploadLogo('wide', file)}
                onChangeUrl={setLogoWideUrl}
              />
            </div>

            <div className="flex items-center gap-3 pt-1">
              <button className="btn">Save changes</button>
            </div>
            <Toast message={toastMsg} onClose={() => setToastMsg(null)} />
          </form>
        )}

        {/* Right: Members & Invite Tracking */}
        <div className="space-y-5 lg:col-span-7">
          <section className="card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="section-label">Members</h2>
              {members.data && (
                <span className="font-mono text-xs text-faint tabular-nums">{members.data.members.length} total</span>
              )}
            </div>
            <ul className="divide-y divide-line">
              {members.data?.members.map(({ user, roles, viaInvite }) => {
                const isEditing = editingMemberId === user.id;
                const initials = user.name
                  .split(/\s+/)
                  .map((w) => w[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase();
                return (
                  <li key={user.id} className="space-y-3 py-3.5 first:pt-1 last:pb-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-subtle text-xs font-bold text-ink">
                        {initials}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate font-semibold text-ink">{user.name}</span>
                          {viaInvite && (
                            <span className="rounded-md bg-subtle px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted">
                              Invited
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-muted">{user.email}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {roles.map((r) => (
                          <span
                            key={r}
                            className="rounded-lg border border-accent/25 bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent-ink"
                          >
                            {ROLE_LABELS[r]}
                          </span>
                        ))}
                        <button
                          type="button"
                          onClick={() => setEditingMemberId(isEditing ? null : user.id)}
                          className="btn-ghost min-h-7 rounded-lg px-2.5 py-1 text-xs"
                        >
                          {isEditing ? 'Done' : 'Edit roles'}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pl-12 text-xs">
                      <span className={`inline-flex items-center gap-1.5 ${user.lastLoginAt ? 'text-ready' : 'text-faint'}`}>
                        <span className={`size-1.5 rounded-full ${user.lastLoginAt ? 'bg-ready' : 'bg-faint'}`} />
                        {formatLastLogin(user.lastLoginAt)}
                      </span>
                      {user.id !== me?.id && (
                        <ConfirmButton
                          className="text-xs font-medium text-live hover:underline"
                          title={`Remove ${user.name} from the church?`}
                          confirmLabel="Remove"
                          onConfirm={() => api(`${base}/members/${user.id}`, { method: 'DELETE' }).then(members.reload, fail)}
                        >
                          Remove member
                        </ConfirmButton>
                      )}
                    </div>

                    {isEditing && (
                      <div className="glass-strong ml-12 space-y-2 rounded-xl p-3">
                        <p className="font-mono text-[10px] font-semibold tracking-wider text-muted uppercase">Assign roles</p>
                        <RoleChecks
                          key={`${user.id}-${roles.join(',')}`}
                          name={`roles-${user.id}`}
                          defaultValue={roles}
                          onChangeRoles={(next) => {
                            api(`${base}/members/${user.id}`, { method: 'PATCH', body: { roles: next } }).then(() => {
                              setError(null);
                              members.reload();
                            }, fail);
                          }}
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="card space-y-4">
            <div>
              <h2 className="section-label">Invite links &amp; login tracking</h2>
              <p className="mt-1 text-sm text-muted">Share a link in your team&apos;s group chat and see who joined and logged in.</p>
            </div>
            <form onSubmit={createInvite} className="glass-strong space-y-3 rounded-2xl p-3.5">
              <p className="font-mono text-[10px] font-semibold tracking-wider text-muted uppercase">Roles for new invite</p>
              <RoleChecks name="inviteRoles" defaultValue={['musician']} />
              <button className="btn">Create invite link</button>
            </form>

            <ul className="space-y-3">
              {invites.data?.invites.map((invite) => {
                const accepted = invite.acceptedBy ?? [];
                const pastorOnly =
                  invite.roles.includes('pastor') &&
                  !invite.roles.some((r) => r === 'admin' || r === 'leader' || r === 'musician');
                const operatorOnly = invite.roles.every((r) => r === 'operator');
                const portalHint = pastorOnly
                  ? 'Links to Pastor Portal'
                  : operatorOnly
                    ? 'Opens the Projector Console'
                    : 'Links to Worship App';
                return (
                  <li key={invite.id} className="glass-strong space-y-2.5 rounded-2xl p-3.5 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-ink">{invite.roles.map((r) => ROLE_LABELS[r]).join(', ')}</span>
                          <span className="rounded-md bg-accent-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-accent-ink">
                            {portalHint}
                          </span>
                        </span>
                        <span className="mt-0.5 block text-xs text-muted">
                          {invite.uses} {invite.uses === 1 ? 'use' : 'uses'} · expires {formatDate(invite.expiresAt)}
                        </span>
                        {operatorOnly && (
                          <span className="mt-1 block text-xs text-muted">
                            Or type this code in the console: <span className="font-mono font-semibold text-ink select-all">{invite.url.split('/').pop()}</span>
                          </span>
                        )}
                      </span>
                      <button type="button" className="btn-ghost min-h-8 px-3 py-1 text-xs" onClick={() => copyInvite(invite)}>
                        {copiedId === invite.id ? 'Copied ✓' : 'Copy link'}
                      </button>
                      <ConfirmButton
                        className="text-xs font-medium text-live hover:underline"
                        title="Stop this invite link from working?"
                        confirmLabel="Revoke"
                        onConfirm={() => api(`${base}/invites/${invite.id}`, { method: 'DELETE' }).then(invites.reload, fail)}
                      >
                        Revoke
                      </ConfirmButton>
                    </div>

                    <div className="border-t border-line pt-2.5">
                      {accepted.length === 0 ? (
                        <p className="text-xs text-faint">No one has joined from this link yet.</p>
                      ) : (
                        <ul className="space-y-1.5">
                          {accepted.map((person) => (
                            <li key={person.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="min-w-0">
                                <span className="font-medium text-ink">{person.name}</span>{' '}
                                <span className="text-muted">({person.email})</span>
                              </span>
                              <span className={`inline-flex items-center gap-1.5 font-medium ${person.lastLoginAt ? 'text-ready' : 'text-warn'}`}>
                                <span className={`size-1.5 rounded-full ${person.lastLoginAt ? 'bg-ready' : 'bg-warn'}`} />
                                {formatLastLogin(person.lastLoginAt)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
