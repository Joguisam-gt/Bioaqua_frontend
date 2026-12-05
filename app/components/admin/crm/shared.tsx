import { SubNav } from '~/components/admin/SubNav';
import { STAGE_LABELS, type Stage } from '~/lib/funnel';
import { cn } from '~/lib/utils';

export function CrmSubNav() {
  return (
    <SubNav
      label="Secciones del CRM"
      items={[
        { to: '/admin/crm', label: 'Dashboard', end: true },
        { to: '/admin/crm/embudo', label: 'Embudo' },
        { to: '/admin/leads', label: 'Leads' },
      ]}
    />
  );
}

const STAGE_STYLES: Record<Stage, string> = {
  NUEVO: 'border-input text-foreground',
  CONTACTADO: 'border-input text-foreground',
  CALIFICADO: 'border-ink text-foreground',
  NEGOCIACION: 'border-ink text-foreground',
  APROBADO: 'border-success text-success',
  DESCARTADO: 'border-destructive text-destructive',
};

export function StageBadge({ stage }: { stage: Stage | null | undefined }) {
  if (!stage) return <span className="text-muted">—</span>;
  return (
    <span
      className={cn(
        'inline-block border px-2 py-0.5 text-xs uppercase tracking-wide-nav',
        STAGE_STYLES[stage],
      )}
    >
      {STAGE_LABELS[stage]}
    </span>
  );
}

export function TypeBadge({ type }: { type: 'DISTRIBUIDOR' | 'CLIENTE' | undefined }) {
  return (
    <span className="inline-block border border-line px-2 py-0.5 text-xs uppercase tracking-wide-nav text-muted">
      {type === 'CLIENTE' ? 'Cliente' : 'Distribuidor'}
    </span>
  );
}
