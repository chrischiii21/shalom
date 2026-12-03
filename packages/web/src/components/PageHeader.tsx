import type { ReactNode } from 'react';

/** Clean editorial page header: tracked eyebrow over crisp page title, actions on the right. */
export function PageHeader({ kicker, title, children }: { kicker?: ReactNode; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        {kicker && <p className="eyebrow">{kicker}</p>}
        <h1 className="page-title mt-1.5">{title}</h1>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}
