import { z } from 'zod';

import { ApiError } from '~/api/errors';
import type { components } from '~/api/schema';

/**
 * Reglas del embudo de distribuidores. Espejo de `funnelStateMachine.js` del backend (fuente de
 * verdad): la UI solo ofrece destinos válidos y pide los datos que faltan; la API decide siempre.
 */
export type Stage = components['schemas']['Stage'];
export type DiscardReason = NonNullable<components['schemas']['LeadDetail']['discardReason']>;

export const OPEN_STAGES = ['NUEVO', 'CONTACTADO', 'CALIFICADO', 'NEGOCIACION', 'APROBADO'] as const;
export const DISCARDED: Stage = 'DESCARTADO';
export const ALL_STAGES: readonly Stage[] = [...OPEN_STAGES, DISCARDED];
export const FINAL_STAGES: readonly Stage[] = ['APROBADO', DISCARDED];

export const STAGE_LABELS: Record<Stage, string> = {
  NUEVO: 'Nuevo',
  CONTACTADO: 'Contactado',
  CALIFICADO: 'Calificado',
  NEGOCIACION: 'Negociación',
  APROBADO: 'Aprobado',
  DESCARTADO: 'Descartado',
};

export const DISCARD_REASONS: readonly DiscardReason[] = [
  'SIN_INTERES',
  'SIN_CAPACIDAD',
  'ZONA_CUBIERTA',
  'DATOS_FALSOS',
  'DUPLICADO',
  'OTRO',
];

export const DISCARD_REASON_LABELS: Record<DiscardReason, string> = {
  SIN_INTERES: 'Sin interés',
  SIN_CAPACIDAD: 'Sin capacidad de compra o distribución',
  ZONA_CUBIERTA: 'Zona ya cubierta',
  DATOS_FALSOS: 'Datos falsos',
  DUPLICADO: 'Duplicado',
  OTRO: 'Otro motivo',
};

export const ACTIVITY_TYPES = ['NOTA', 'LLAMADA', 'WHATSAPP', 'CORREO', 'REUNION'] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];
export const ACTIVITY_LABELS: Record<string, string> = {
  NOTA: 'Nota',
  LLAMADA: 'Llamada',
  WHATSAPP: 'WhatsApp',
  CORREO: 'Correo',
  REUNION: 'Reunión',
  SISTEMA: 'Sistema',
  FORMULARIO_REPETIDO: 'Formulario repetido',
  CAMBIO_ETAPA: 'Cambio de etapa',
};

export const isFinalStage = (stage: Stage | null | undefined): boolean =>
  !stage || FINAL_STAGES.includes(stage);

export type MoveKind = 'ADVANCE' | 'ROLLBACK' | 'DISCARD';

/** Tipo de movimiento de `from` a `to`, o `null` si el backend lo rechazaría (salto, final, misma etapa). */
export function moveKind(from: Stage | null | undefined, to: Stage): MoveKind | null {
  if (!from || isFinalStage(from) || from === to) return null;
  if (to === DISCARDED) return 'DISCARD';
  const delta = OPEN_STAGES.indexOf(to as (typeof OPEN_STAGES)[number]) - OPEN_STAGES.indexOf(from as (typeof OPEN_STAGES)[number]);
  if (delta === 1) return 'ADVANCE';
  if (delta === -1) return 'ROLLBACK';
  return null;
}

export type MoveOption = { to: Stage; kind: MoveKind };

/** Destinos que se ofrecen para un lead: etapa siguiente, una atrás y descartar. Finales: ninguno. */
export function availableMoves(stage: Stage | null | undefined): MoveOption[] {
  if (!stage || isFinalStage(stage)) return [];
  const i = OPEN_STAGES.indexOf(stage as (typeof OPEN_STAGES)[number]);
  const moves: MoveOption[] = [];
  const next = OPEN_STAGES[i + 1];
  const prev = OPEN_STAGES[i - 1];
  if (next) moves.push({ to: next, kind: 'ADVANCE' });
  if (prev) moves.push({ to: prev, kind: 'ROLLBACK' });
  moves.push({ to: DISCARDED, kind: 'DISCARD' });
  return moves;
}

// ---- Compuertas de datos ------------------------------------------------------------------

/** Campos del lead que exige cada etapa destino (`LEAD_GATES` del backend). */
export const LEAD_GATE_FIELDS = {
  CALIFICADO: ['department', 'municipality', 'businessType', 'estimatedVolume'],
  APROBADO: ['legalName', 'nit'],
} as const satisfies Partial<Record<Stage, readonly string[]>>;

export type GateLeadField =
  | 'department'
  | 'municipality'
  | 'businessType'
  | 'estimatedVolume'
  | 'legalName'
  | 'nit';

export const GATE_LEAD_FIELDS: readonly GateLeadField[] = [
  'department',
  'municipality',
  'businessType',
  'estimatedVolume',
  'legalName',
  'nit',
];

export const GATE_FIELD_LABELS: Record<GateLeadField, string> = {
  department: 'Departamento',
  municipality: 'Municipio',
  businessType: 'Tipo de negocio',
  estimatedVolume: 'Volumen estimado',
  legalName: 'Razón social',
  nit: 'NIT',
};

const FIELD_MAX: Record<GateLeadField, number> = {
  department: 80,
  municipality: 80,
  businessType: 120,
  estimatedVolume: 120,
  legalName: 200,
  nit: 40,
};

/** Lo que falta, con las claves del backend: campos del lead, `activity`, `assignedTo` o `note`. */
export type GateKey = GateLeadField | 'activity' | 'assignedTo' | 'note';
const GATE_KEYS: readonly string[] = [...GATE_LEAD_FIELDS, 'activity', 'assignedTo', 'note'];

export const GATE_LABELS: Record<GateKey, string> = {
  ...GATE_FIELD_LABELS,
  activity: 'Al menos una actividad de contacto en la bitácora',
  assignedTo: 'Un vendedor asignado',
  note: 'Una nota de la propuesta',
};

type GateLead = Partial<Record<GateLeadField | 'assignedTo', string | null | undefined>>;

const filled = (v: string | null | undefined) => typeof v === 'string' && v.trim() !== '';

/**
 * Lo que ya sabemos que faltará con los datos del lead (resumen del tablero). La actividad de
 * CONTACTADO no se conoce en el cliente: la valida la API y se pide al recibir el 422.
 */
export function knownMissing(to: Stage, lead: GateLead): GateKey[] {
  const missing: GateKey[] = [];
  const fields = (LEAD_GATE_FIELDS as Partial<Record<Stage, readonly GateLeadField[]>>)[to] ?? [];
  for (const f of fields) if (f in lead && !filled(lead[f])) missing.push(f);
  if (to === 'NEGOCIACION') {
    if (!filled(lead.assignedTo)) missing.push('assignedTo');
    missing.push('note');
  }
  return missing;
}

/** `details.missing` de un 422 `MISSING_DATA_GATE`; `null` si el error es de otro tipo. */
export function gateMissingFromError(error: unknown): GateKey[] | null {
  if (!(error instanceof ApiError) || error.code !== 'MISSING_DATA_GATE') return null;
  const details = error.details as { missing?: unknown } | undefined;
  const raw = Array.isArray(details?.missing) ? details.missing : [];
  return raw.filter((k): k is GateKey => typeof k === 'string' && GATE_KEYS.includes(k));
}

/** Mensaje en español para un fallo al cambiar de etapa (el backend ya manda texto, pero lo afinamos). */
export function describeStageError(error: unknown): string {
  if (!(error instanceof ApiError)) return 'No se pudo cambiar la etapa. Inténtalo de nuevo.';
  const missing = gateMissingFromError(error);
  if (missing) {
    return missing.length > 0
      ? `Faltan datos para avanzar: ${missing.map((k) => GATE_LABELS[k].toLowerCase()).join(', ')}.`
      : 'Faltan datos para avanzar de etapa.';
  }
  switch (error.code) {
    case 'NOTE_REQUIRED':
      return 'Retroceder de etapa exige una nota que explique el motivo.';
    case 'DISCARD_REASON_REQUIRED':
      return 'Descartar exige un motivo (y una nota si el motivo es "Otro").';
    case 'STAGE_SKIP_NOT_ALLOWED':
      return 'Solo puedes avanzar a la etapa siguiente o retroceder una.';
    case 'INVALID_TRANSITION':
      return 'Este prospecto ya está en una etapa final o en esa etapa: no admite el cambio.';
    case 'WRONG_LEAD_TYPE':
      return 'Solo los prospectos distribuidores tienen embudo.';
    case 'LEAD_NOT_FOUND':
      return 'No encontramos el prospecto. Puede que lo hayan borrado o reasignado.';
    default:
      break;
  }
  if (error.status === 0) return 'No hay conexión con el servidor. Inténtalo de nuevo.';
  if (error.status === 403) return 'No tienes permiso para esta acción.';
  if (error.status === 429) return 'Demasiados intentos. Espera unos minutos.';
  if (error.status >= 500) return 'El servidor tuvo un problema. Inténtalo de nuevo en unos minutos.';
  return error.message;
}

// ---- Formulario de movimiento ---------------------------------------------------------------

export type StageFormValues = Record<string, string>;
export type StageFormErrors = Record<string, string>;

const required = (label: string, max: number) =>
  z
    .string({ error: `${label}: obligatorio` })
    .trim()
    .min(1, `${label}: obligatorio`)
    .max(max, `${label}: demasiado largo (máx. ${max})`);

/**
 * Esquema Zod del formulario según el tipo de movimiento y los datos requeridos. Campos:
 * `note`, `discardReason`, `discardNote`, `activityType`, `activityNote`, `assignedTo` y los
 * campos del lead de `missing`.
 */
export function stageFormSchema(kind: MoveKind, missing: readonly GateKey[]) {
  const shape: Record<string, z.ZodType> = {};
  if (kind === 'ROLLBACK') {
    shape.note = required('La nota', 2000);
  } else if (kind === 'DISCARD') {
    shape.discardReason = z.enum(DISCARD_REASONS as [DiscardReason, ...DiscardReason[]], {
      error: 'Elige el motivo del descarte',
    });
    shape.discardNote = z
      .string()
      .trim()
      .max(2000, 'La nota es demasiado larga (máx. 2000)')
      .optional();
  } else {
    shape.note = missing.includes('note')
      ? required('La nota', 2000)
      : z.string().trim().max(2000, 'La nota es demasiado larga (máx. 2000)').optional();
    for (const key of missing) {
      if (key === 'activity') {
        shape.activityType = z.enum(ACTIVITY_TYPES, { error: 'Elige el tipo de actividad' });
        shape.activityNote = required('La nota de la actividad', 2000);
      } else if (key === 'assignedTo') {
        shape.assignedTo = required('El vendedor', 40);
      } else if (key !== 'note') {
        shape[key] = required(GATE_FIELD_LABELS[key], FIELD_MAX[key]);
      }
    }
  }
  const schema = z.object(shape);
  return kind === 'DISCARD'
    ? schema.superRefine((v, ctx) => {
        const note = typeof v.discardNote === 'string' ? v.discardNote.trim() : '';
        if (v.discardReason === 'OTRO' && !note) {
          ctx.addIssue({
            code: 'custom',
            path: ['discardNote'],
            message: 'Cuéntanos el motivo: es obligatorio cuando eliges "Otro motivo"',
          });
        }
      })
    : schema;
}

/** Valida el formulario y devuelve los errores por campo (vacío = válido). */
export function validateStageForm(
  kind: MoveKind,
  missing: readonly GateKey[],
  values: StageFormValues,
): StageFormErrors {
  const result = stageFormSchema(kind, missing).safeParse(values);
  if (result.success) return {};
  const errors: StageFormErrors = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? '');
    if (key && !(key in errors)) errors[key] = issue.message;
  }
  return errors;
}

/** Campos del lead que hay que guardar antes de cambiar la etapa. */
export function leadPatchFromForm(
  missing: readonly GateKey[],
  values: StageFormValues,
): Partial<Record<GateLeadField, string>> {
  const patch: Partial<Record<GateLeadField, string>> = {};
  for (const key of missing) {
    if ((GATE_LEAD_FIELDS as readonly string[]).includes(key)) {
      patch[key as GateLeadField] = (values[key] ?? '').trim();
    }
  }
  return patch;
}
