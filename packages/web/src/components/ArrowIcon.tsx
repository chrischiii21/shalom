export type ArrowDirection = 'right' | 'left' | 'up' | 'down' | 'chevron-right' | 'chevron-left' | 'chevron-up' | 'chevron-down';

const PATHS: Record<ArrowDirection, string> = {
  right: 'M5 12h14M13 6l6 6-6 6',
  left: 'M19 12H5M11 18l-6-6 6-6',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M18 13l-6 6-6-6',
  'chevron-right': 'm9 6 6 6-6 6',
  'chevron-left': 'm15 18-6-6 6-6',
  'chevron-up': 'm18 15-6-6-6 6',
  'chevron-down': 'm6 9 6 6 6-6',
};

export function ArrowIcon({ dir = 'right', className = 'size-4' }: { dir?: ArrowDirection; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path d={PATHS[dir]} />
    </svg>
  );
}
