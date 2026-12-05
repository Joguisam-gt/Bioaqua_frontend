import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';

import { sellersQuery, type LeadSummary } from '~/api/queries/admin/crm';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '~/components/ui/alert-dialog';
import { GlobalError } from '~/components/forms/GlobalError';
import { Button } from '~/components/ui/button';
import { FormField } from '~/components/ui/form-field';
import { Input } from '~/components/ui/input';
import { Select } from '~/components/ui/select';
import { Textarea } from '~/components/ui/textarea';
import {
  ACTIVITY_LABELS,
  ACTIVITY_TYPES,
  DISCARD_REASON_LABELS,
  DISCARD_REASONS,
  GATE_FIELD_LABELS,
  GATE_LEAD_FIELDS,
  STAGE_LABELS,
  describeStageError,
  gateMissingFromError,
  validateStageForm,
  type GateKey,
  type GateLeadField,
  type MoveKind,
  type Stage,
  type StageFormValues,
} from '~/lib/funnel';
import { DEPARTMENTS } from '~/lib/schemas/leads';

import { runStageMove } from './stageMove';

const isLeadField = (k: GateKey): k is GateLeadField =>
  (GATE_LEAD_FIELDS as readonly string[]).includes(k);

export type MoveRequest = {
  lead: Pick<LeadSummary, 'id' | 'fullName' | 'stage'>;
  to: Stage;
  kind: MoveKind;
  missing: GateKey[];
};

/**
 * Pide lo que exige el movimiento: nota (retroceso), motivo (descarte) o los datos de la compuerta
 * (campos del lead, actividad, vendedor, nota). Si la API responde con otras faltas, el formulario
 * las añade sin perder lo escrito.
 */
export function StageMoveDialog({
  request,
  isAdmin,
  onClose,
  onDone,
}: {
  request: MoveRequest;
  isAdmin: boolean;
  onClose: () => void;
  onDone: (to: Stage) => void;
}) {
  const { lead, to, kind } = request;
  const [missing, setMissing] = useState<GateKey[]>(request.missing);
  const [globalError, setGlobalError] = useState('');
  // Pasos ya guardados en un intento anterior: un reintento no los duplica.
  const [done] = useState(() => new Set<string>());

  const resolver: Resolver<StageFormValues> = async (values) => {
    const errors = validateStageForm(kind, missing, values);
    const keys = Object.keys(errors);
    if (keys.length === 0) return { values, errors: {} };
    return {
      values: {},
      errors: Object.fromEntries(
        keys.map((k) => [k, { type: 'validate', message: errors[k] }]),
      ),
    };
  };

  const { register, handleSubmit, control, formState } = useForm<StageFormValues>({
    resolver,
    defaultValues: { activityType: 'LLAMADA' },
  });
  const { errors, isSubmitting } = formState;
  const sellers = useQuery({ ...sellersQuery(), enabled: isAdmin && missing.includes('assignedTo') });
  const discardReason = useWatch({ control, name: 'discardReason' });

  const onValid = async (values: StageFormValues) => {
    setGlobalError('');
    try {
      await runStageMove({ leadId: lead.id ?? '', to, kind, missing, values, done });
      onDone(to);
    } catch (error) {
      const gate = gateMissingFromError(error);
      if (gate && gate.length > 0) {
        setMissing((prev) => [...new Set([...prev, ...gate])]);
        setGlobalError(describeStageError(error));
      } else {
        setGlobalError(describeStageError(error));
      }
    }
  };

  const title =
    kind === 'DISCARD'
      ? 'Descartar prospecto'
      : kind === 'ROLLBACK'
        ? `Retroceder a ${STAGE_LABELS[to]}`
        : `Avanzar a ${STAGE_LABELS[to]}`;
  const description =
    kind === 'DISCARD'
      ? `«${lead.fullName}» pasará a Descartado. Es una etapa final: no se puede reabrir.`
      : kind === 'ROLLBACK'
        ? `«${lead.fullName}» volverá a ${STAGE_LABELS[to]}. Escribe una nota con el motivo.`
        : `Para pasar «${lead.fullName}» a ${STAGE_LABELS[to]} falta lo siguiente. Complétalo y avanzaremos la etapa.`;

  return (
    <AlertDialog open onOpenChange={(open) => !open && !isSubmitting && onClose()}>
      <AlertDialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{description}</AlertDialogDescription>
        <form
          onSubmit={handleSubmit(onValid)}
          noValidate
          aria-label={title}
          className="mt-5 flex flex-col gap-5"
        >
          <GlobalError message={globalError} />

          {kind === 'ROLLBACK' && (
            <FormField label="Nota del retroceso" required error={errors.note?.message}>
              {(a) => <Textarea {...a} maxLength={2000} {...register('note')} />}
            </FormField>
          )}

          {kind === 'DISCARD' && (
            <>
              <FormField label="Motivo del descarte" required error={errors.discardReason?.message}>
                {(a) => (
                  <Select {...a} {...register('discardReason')}>
                    <option value="">Elige un motivo…</option>
                    {DISCARD_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {DISCARD_REASON_LABELS[r]}
                      </option>
                    ))}
                  </Select>
                )}
              </FormField>
              <FormField
                label="Nota del descarte"
                required={discardReason === 'OTRO'}
                hint={discardReason === 'OTRO' ? undefined : 'Opcional.'}
                error={errors.discardNote?.message}
              >
                {(a) => <Textarea {...a} maxLength={2000} {...register('discardNote')} />}
              </FormField>
            </>
          )}

          {kind === 'ADVANCE' &&
            missing.map((key) => {
              if (isLeadField(key)) {
                const label = GATE_FIELD_LABELS[key];
                return (
                  <FormField key={key} label={label} required error={errors[key]?.message}>
                    {(a) =>
                      key === 'department' ? (
                        <Select {...a} {...register(key)}>
                          <option value="">Elige un departamento…</option>
                          {DEPARTMENTS.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </Select>
                      ) : (
                        <Input {...a} maxLength={200} {...register(key)} />
                      )
                    }
                  </FormField>
                );
              }
              if (key === 'activity') {
                return (
                  <fieldset key={key} className="flex flex-col gap-4 border border-line p-4">
                    <legend className="px-1 text-sm">
                      Registra el contacto con el prospecto (bitácora)
                    </legend>
                    <FormField label="Tipo de actividad" required error={errors.activityType?.message}>
                      {(a) => (
                        <Select {...a} {...register('activityType')}>
                          {ACTIVITY_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {ACTIVITY_LABELS[t]}
                            </option>
                          ))}
                        </Select>
                      )}
                    </FormField>
                    <FormField label="Nota de la actividad" required error={errors.activityNote?.message}>
                      {(a) => <Textarea {...a} maxLength={2000} {...register('activityNote')} />}
                    </FormField>
                  </fieldset>
                );
              }
              if (key === 'assignedTo') {
                return isAdmin ? (
                  <FormField key={key} label="Vendedor asignado" required error={errors.assignedTo?.message}>
                    {(a) => (
                      <Select {...a} {...register('assignedTo')} disabled={sellers.isPending}>
                        <option value="">
                          {sellers.isPending ? 'Cargando vendedores…' : 'Elige un vendedor…'}
                        </option>
                        {sellers.data?.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.fullName}
                          </option>
                        ))}
                      </Select>
                    )}
                  </FormField>
                ) : (
                  <p key={key} className="border border-line p-3 text-sm">
                    Este prospecto no tiene vendedor asignado. Pide a un administrador que lo asigne
                    para poder pasarlo a Negociación.
                  </p>
                );
              }
              return (
                <FormField
                  key={key}
                  label="Nota de la propuesta"
                  required
                  hint="Resume la propuesta que se está negociando."
                  error={errors.note?.message}
                >
                  {(a) => <Textarea {...a} maxLength={2000} {...register('note')} />}
                </FormField>
              );
            })}

          <div className="flex flex-wrap justify-end gap-3">
            <Button type="button" variant="secondary" disabled={isSubmitting} onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {isSubmitting
                ? 'Guardando…'
                : kind === 'DISCARD'
                  ? 'Descartar'
                  : kind === 'ROLLBACK'
                    ? 'Retroceder'
                    : `Guardar y avanzar`}
            </Button>
          </div>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
