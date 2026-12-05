import { addActivity, assignLead, changeStage, updateLead, type LeadDetail } from '~/api/queries/admin/crm';
import {
  ACTIVITY_TYPES,
  DISCARD_REASONS,
  leadPatchFromForm,
  type ActivityType,
  type DiscardReason,
  type GateKey,
  type MoveKind,
  type Stage,
  type StageFormValues,
} from '~/lib/funnel';

export type MoveInput = {
  leadId: string;
  to: Stage;
  kind: MoveKind;
  missing: readonly GateKey[];
  values: StageFormValues;
  /** Pasos previos ya guardados en un intento anterior (para no duplicarlos al reintentar). */
  done: Set<string>;
};

const isActivityType = (v: string | undefined): v is ActivityType =>
  ACTIVITY_TYPES.includes(v as ActivityType);
const isDiscardReason = (v: string | undefined): v is DiscardReason =>
  DISCARD_REASONS.includes(v as DiscardReason);

/**
 * Ejecuta un movimiento de etapa. En un avance con compuertas guarda primero lo que faltaba
 * (actividad, datos del lead, vendedor) y al final cambia la etapa; la API sigue validando todo.
 */
export async function runStageMove(input: MoveInput): Promise<LeadDetail> {
  const { leadId, to, kind, missing, values, done } = input;
  const note = values.note?.trim();

  if (kind === 'ROLLBACK') return changeStage(leadId, { to, note });

  if (kind === 'DISCARD') {
    const discardReason = values.discardReason;
    if (!isDiscardReason(discardReason)) throw new Error('Falta el motivo del descarte');
    const discardNote = values.discardNote?.trim();
    return changeStage(leadId, { to, discardReason, ...(discardNote ? { discardNote } : {}) });
  }

  if (missing.includes('activity') && !done.has('activity')) {
    const type = values.activityType;
    if (!isActivityType(type)) throw new Error('Falta el tipo de actividad');
    await addActivity(leadId, { type, note: (values.activityNote ?? '').trim() });
    done.add('activity');
  }
  const patch = leadPatchFromForm(missing, values);
  if (Object.keys(patch).length > 0 && !done.has('lead')) {
    await updateLead(leadId, patch);
    done.add('lead');
  }
  if (missing.includes('assignedTo') && values.assignedTo && !done.has('assignedTo')) {
    await assignLead(leadId, values.assignedTo);
    done.add('assignedTo');
  }
  return changeStage(leadId, { to, ...(note ? { note } : {}) });
}
