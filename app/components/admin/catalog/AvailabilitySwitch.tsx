import { cn } from '~/lib/utils';

/** Conmutador accesible (`role="switch"`) de la disponibilidad mensual de un producto. */
export function AvailabilitySwitch({
  name,
  checked,
  onToggle,
  disabled,
}: {
  name: string;
  checked: boolean;
  onToggle: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={`Disponible este mes: ${name}`}
      disabled={disabled}
      onClick={() => onToggle(!checked)}
      className="group inline-flex min-h-11 items-center gap-2 disabled:opacity-50"
    >
      <span
        aria-hidden="true"
        className={cn(
          'relative h-6 w-11 border transition-colors',
          checked ? 'border-ink bg-ink' : 'border-input bg-surface',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 size-4.5 transition-all',
            checked ? 'left-5.5 bg-accent' : 'left-0.5 bg-input',
          )}
        />
      </span>
      <span className="text-sm">{checked ? 'Sí' : 'No'}</span>
    </button>
  );
}
