import { cn } from '~/lib/utils';

/** Logotipo provisional (texto con tracking amplio). Se reemplaza cuando exista la marca definitiva. */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="Bioaqua"
      className={cn('font-display text-2xl font-medium tracking-logo', className)}
    >
      <span aria-hidden="true">BIOAQUA</span>
    </span>
  );
}
