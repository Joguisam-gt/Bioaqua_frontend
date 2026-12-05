import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState, type ReactNode } from 'react';

import { changeStage, crmKeys, type LeadSummary } from '~/api/queries/admin/crm';
import { useNotify } from '~/components/admin/notify';
import {
  STAGE_LABELS,
  availableMoves,
  describeStageError,
  gateMissingFromError,
  knownMissing,
  moveKind,
  type MoveOption,
  type Stage,
} from '~/lib/funnel';
import { cn } from '~/lib/utils';

import { StageMoveDialog, type MoveRequest } from './StageMoveDialog';

type MovableLead = Pick<
  LeadSummary,
  'id' | 'fullName' | 'stage' | 'department' | 'municipality' | 'businessType' | 'estimatedVolume' | 'assignedTo'
>;

/**
 * Lógica común de "mover un lead de etapa" (tablero y ficha). `request(lead, to)` decide:
 * un avance sin faltantes conocidos se envía directo; si la API responde 422 con compuertas, o ya
 * sabemos que faltan datos, o es retroceso/descarte, abre el diálogo que pide lo necesario.
 */
export function useStageMover({ isAdmin }: { isAdmin: boolean }) {
  const queryClient = useQueryClient();
  const notify = useNotify();
  const [pending, setPending] = useState<MoveRequest | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const finish = useCallback(
    async (lead: MovableLead, to: Stage) => {
      await queryClient.invalidateQueries({ queryKey: crmKeys.all });
      notify(`«${lead.fullName}» pasó a ${STAGE_LABELS[to]}.`);
    },
    [notify, queryClient],
  );

  const request = useCallback(
    async (lead: MovableLead, to: Stage) => {
      const kind = moveKind(lead.stage, to);
      if (!kind) {
        notify(
          'Movimiento no permitido: solo puedes avanzar a la etapa siguiente, retroceder una o descartar.',
          'error',
        );
        return;
      }
      if (kind !== 'ADVANCE') {
        setPending({ lead, to, kind, missing: [] });
        return;
      }
      const missing = knownMissing(to, lead);
      if (missing.length > 0) {
        setPending({ lead, to, kind, missing });
        return;
      }
      setBusyId(lead.id ?? null);
      try {
        await changeStage(lead.id ?? '', { to });
        await finish(lead, to);
      } catch (error) {
        const gate = gateMissingFromError(error);
        if (gate && gate.length > 0) setPending({ lead, to, kind, missing: gate });
        else notify(describeStageError(error), 'error');
      } finally {
        setBusyId(null);
      }
    },
    [finish, notify],
  );

  const dialog: ReactNode = pending ? (
    <StageMoveDialog
      key={`${pending.lead.id}-${pending.to}`}
      request={pending}
      isAdmin={isAdmin}
      onClose={() => setPending(null)}
      onDone={(to) => {
        const lead = pending.lead as MovableLead;
        setPending(null);
        void finish(lead, to);
      }}
    />
  ) : null;

  return { request, dialog, busyId };
}

const optionLabel = (o: MoveOption): string =>
  o.kind === 'DISCARD'
    ? 'Descartar…'
    : o.kind === 'ROLLBACK'
      ? `Retroceder a ${STAGE_LABELS[o.to]}`
      : `Avanzar a ${STAGE_LABELS[o.to]}`;

/** Botones de los destinos permitidos para una etapa (nada si es final). */
export function MoveOptions({
  stage,
  onPick,
  disabled,
  className,
}: {
  stage: Stage | null | undefined;
  onPick: (to: Stage) => void;
  disabled?: boolean;
  className?: string;
}) {
  const moves = availableMoves(stage);
  if (moves.length === 0) return null;
  return (
    <ul className={cn('flex flex-col gap-1', className)}>
      {moves.map((m) => (
        <li key={m.to}>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onPick(m.to)}
            className={cn(
              'min-h-9 w-full border px-3 py-1.5 text-left text-sm hover:bg-line/60 disabled:opacity-50',
              m.kind === 'DISCARD' ? 'border-destructive text-destructive' : 'border-input',
            )}
          >
            {optionLabel(m)}
          </button>
        </li>
      ))}
    </ul>
  );
}
