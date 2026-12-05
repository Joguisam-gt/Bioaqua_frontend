import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router';

import {
  addActivity,
  assignLead,
  crmKeys,
  deleteLead,
  leadQuery,
  sellersQuery,
  setAttended,
  updateLead,
  type LeadWithActivities,
} from '~/api/queries/admin/crm';
import { useAuth } from '~/auth/AuthProvider';
import { AdminPageHeader } from '~/components/admin/AdminPageHeader';
import { ConfirmDialog } from '~/components/admin/ConfirmDialog';
import { useNotify } from '~/components/admin/notify';
import { useUnsavedChangesGuard } from '~/components/admin/useUnsavedChangesGuard';
import { ErrorState, LoadingBlock } from '~/components/common/states';
import { GlobalError } from '~/components/forms/GlobalError';
import { Button } from '~/components/ui/button';
import { FormField } from '~/components/ui/form-field';
import { Input } from '~/components/ui/input';
import { Select } from '~/components/ui/select';
import { Textarea } from '~/components/ui/textarea';
import { describeFormError, errorMessage } from '~/lib/apiErrors';
import { formatDateTime } from '~/lib/format';
import {
  ACTIVITY_LABELS,
  ACTIVITY_TYPES,
  DISCARD_REASON_LABELS,
  STAGE_LABELS,
  availableMoves,
  type Stage,
} from '~/lib/funnel';
import {
  LEAD_FIELDS,
  activityFormSchema,
  leadFormSchema,
  toLeadUpdateBody,
  type ActivityFormInput,
  type ActivityFormValues,
  type LeadFormInput,
  type LeadFormValues,
} from '~/lib/schemas/crm';
import { DEPARTMENTS } from '~/lib/schemas/leads';

import { StageBadge, TypeBadge } from './shared';
import { MoveOptions, useStageMover } from './useStageMover';

const formValuesOf = (lead: LeadWithActivities): LeadFormValues => ({
  fullName: lead.fullName ?? '',
  email: lead.email ?? '',
  phone: lead.phone ?? '',
  companyName: lead.companyName ?? '',
  department: lead.department ?? '',
  municipality: lead.municipality ?? '',
  businessType: lead.businessType ?? '',
  estimatedVolume: lead.estimatedVolume ?? '',
  legalName: lead.legalName ?? '',
  nit: lead.nit ?? '',
});

function LeadForm({ lead }: { lead: LeadWithActivities }) {
  const queryClient = useQueryClient();
  const notify = useNotify();
  const [globalError, setGlobalError] = useState('');
  const original = formValuesOf(lead);
  const form = useForm<LeadFormInput, unknown, LeadFormValues>({
    resolver: zodResolver(leadFormSchema),
    defaultValues: original,
  });
  const { register, handleSubmit, setError, reset, formState } = form;
  const { errors, isSubmitting, isDirty } = formState;
  const guard = useUnsavedChangesGuard(isDirty);

  const onValid = async (values: LeadFormValues) => {
    setGlobalError('');
    const body = toLeadUpdateBody(values, original);
    if (Object.keys(body).length === 0) {
      reset(values);
      return;
    }
    try {
      await updateLead(lead.id ?? '', body);
      await queryClient.invalidateQueries({ queryKey: crmKeys.all });
      notify('Datos del prospecto actualizados.');
      reset(values);
    } catch (error) {
      const failure = describeFormError(error, LEAD_FIELDS, { action: 'guardar el prospecto' });
      setGlobalError(failure.message);
      for (const f of failure.fieldErrors) {
        setError(f.field as (typeof LEAD_FIELDS)[number], { type: 'server', message: f.message });
      }
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onValid)}
      noValidate
      aria-label={`Editar datos de ${lead.fullName}`}
      className="mt-6 flex flex-col gap-6"
    >
      <GlobalError message={globalError} />
      <div className="grid gap-6 sm:grid-cols-2">
        <FormField label="Nombre" required error={errors.fullName?.message}>
          {(a) => <Input {...a} maxLength={160} {...register('fullName')} />}
        </FormField>
        <FormField label="Correo" required error={errors.email?.message}>
          {(a) => <Input {...a} type="email" maxLength={254} {...register('email')} />}
        </FormField>
        <FormField label="Teléfono" hint="8 a 15 dígitos; vacío lo borra." error={errors.phone?.message}>
          {(a) => <Input {...a} type="tel" autoComplete="off" {...register('phone')} />}
        </FormField>
        <FormField label="Empresa" error={errors.companyName?.message}>
          {(a) => <Input {...a} maxLength={160} {...register('companyName')} />}
        </FormField>
        <FormField label="Departamento" error={errors.department?.message}>
          {(a) => (
            <Select {...a} {...register('department')}>
              <option value="">Sin departamento</option>
              {lead.department && !(DEPARTMENTS as readonly string[]).includes(lead.department) && (
                <option value={lead.department}>{lead.department}</option>
              )}
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
          )}
        </FormField>
        <FormField label="Municipio" error={errors.municipality?.message}>
          {(a) => <Input {...a} maxLength={80} {...register('municipality')} />}
        </FormField>
        <FormField label="Tipo de negocio" error={errors.businessType?.message}>
          {(a) => <Input {...a} maxLength={120} {...register('businessType')} />}
        </FormField>
        <FormField label="Volumen estimado" error={errors.estimatedVolume?.message}>
          {(a) => <Input {...a} maxLength={120} {...register('estimatedVolume')} />}
        </FormField>
        <FormField label="Razón social" hint="Se pide para aprobar." error={errors.legalName?.message}>
          {(a) => <Input {...a} maxLength={200} {...register('legalName')} />}
        </FormField>
        <FormField label="NIT" hint="Se pide para aprobar." error={errors.nit?.message}>
          {(a) => <Input {...a} maxLength={40} {...register('nit')} />}
        </FormField>
      </div>
      <div>
        <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
          {isSubmitting ? 'Guardando…' : 'Guardar cambios'}
        </Button>
      </div>
      {guard.dialog}
    </form>
  );
}

function StagePanel({ lead, isAdmin }: { lead: LeadWithActivities; isAdmin: boolean }) {
  const mover = useStageMover({ isAdmin });
  const moves = availableMoves(lead.stage);
  return (
    <section aria-labelledby="titulo-etapa" className="border border-line bg-surface p-5">
      <h2 id="titulo-etapa" className="text-2xl">
        Etapa del embudo
      </h2>
      <p className="mt-3 flex items-center gap-3">
        <StageBadge stage={lead.stage} />
        {lead.stageChangedAt && (
          <span className="text-sm text-muted">desde {formatDateTime(lead.stageChangedAt)}</span>
        )}
      </p>
      {lead.stage === 'DESCARTADO' && (
        <p className="mt-3 text-sm">
          Motivo: {lead.discardReason ? DISCARD_REASON_LABELS[lead.discardReason] : '—'}
          {lead.discardNote ? ` · ${lead.discardNote}` : ''}
        </p>
      )}
      {moves.length > 0 ? (
        <div className="mt-4 max-w-sm">
          <p className="text-sm text-muted">Mover a…</p>
          <MoveOptions
            className="mt-2"
            stage={lead.stage}
            onPick={(to: Stage) => void mover.request(lead, to)}
            disabled={mover.busyId === lead.id}
          />
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted">
          {STAGE_LABELS[lead.stage ?? 'NUEVO']} es una etapa final: ya no admite cambios de etapa.
        </p>
      )}
      {mover.dialog}
    </section>
  );
}

function AttendedPanel({ lead }: { lead: LeadWithActivities }) {
  const queryClient = useQueryClient();
  const notify = useNotify();
  const [pending, setPending] = useState(false);
  const toggle = async () => {
    setPending(true);
    try {
      await setAttended(lead.id ?? '', !lead.isAttended);
      await queryClient.invalidateQueries({ queryKey: crmKeys.all });
      notify(lead.isAttended ? 'Marcado como pendiente de atender.' : 'Marcado como atendido.');
    } catch (error) {
      notify(errorMessage(error, 'cambiar el estado de atención'), 'error');
    } finally {
      setPending(false);
    }
  };
  return (
    <section aria-labelledby="titulo-atencion" className="border border-line bg-surface p-5">
      <h2 id="titulo-atencion" className="text-2xl">
        Atención
      </h2>
      <p className="mt-3">{lead.isAttended ? 'Atendido' : 'Pendiente de atender'}</p>
      <Button
        type="button"
        variant="secondary"
        className="mt-4"
        loading={pending}
        onClick={() => void toggle()}
      >
        {lead.isAttended ? 'Marcar como pendiente' : 'Marcar como atendido'}
      </Button>
    </section>
  );
}

/** Solo ADMIN (`crm:reassign`): la API rechazaría a cualquier otro rol. */
function AssignPanel({ lead }: { lead: LeadWithActivities }) {
  const queryClient = useQueryClient();
  const notify = useNotify();
  const sellers = useQuery(sellersQuery());
  const [value, setValue] = useState(lead.assignedTo ?? '');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setPending(true);
    setError('');
    try {
      await assignLead(lead.id ?? '', value || null);
      await queryClient.invalidateQueries({ queryKey: crmKeys.all });
      notify(value ? 'Prospecto reasignado.' : 'Prospecto sin vendedor asignado.');
    } catch (e) {
      setError(errorMessage(e, 'reasignar el prospecto'));
    } finally {
      setPending(false);
    }
  };

  return (
    <section aria-labelledby="titulo-asignacion" className="border border-line bg-surface p-5">
      <h2 id="titulo-asignacion" className="text-2xl">
        Asignación
      </h2>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="asignar-vendedor" className="text-sm">
            Vendedor
          </label>
          <Select
            id="asignar-vendedor"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            disabled={sellers.isPending}
            className="w-64"
          >
            <option value="">Sin asignar</option>
            {sellers.data?.map((u) => (
              <option key={u.id} value={u.id}>
                {u.fullName}
              </option>
            ))}
          </Select>
        </div>
        <Button
          type="button"
          variant="secondary"
          loading={pending}
          disabled={value === (lead.assignedTo ?? '')}
          onClick={() => void save()}
        >
          Guardar asignación
        </Button>
      </div>
      <div role="alert">
        {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
      </div>
    </section>
  );
}

function Timeline({ lead }: { lead: LeadWithActivities }) {
  const queryClient = useQueryClient();
  const notify = useNotify();
  const [globalError, setGlobalError] = useState('');
  const form = useForm<ActivityFormInput, unknown, ActivityFormValues>({
    resolver: zodResolver(activityFormSchema),
    defaultValues: { type: 'NOTA', note: '' },
  });
  const { register, handleSubmit, reset, formState } = form;
  const { errors, isSubmitting } = formState;

  const onValid = async (values: ActivityFormValues) => {
    setGlobalError('');
    try {
      await addActivity(lead.id ?? '', values);
      await queryClient.invalidateQueries({ queryKey: crmKeys.lead(lead.id ?? '') });
      notify('Actividad registrada.');
      reset({ type: values.type, note: '' });
    } catch (error) {
      setGlobalError(describeFormError(error, ['type', 'note'], { action: 'registrar la actividad' }).message);
    }
  };

  const activities = lead.activities ?? [];
  return (
    <section aria-labelledby="titulo-bitacora" className="mt-12">
      <h2 id="titulo-bitacora" className="text-3xl">
        Bitácora
      </h2>
      <form
        onSubmit={handleSubmit(onValid)}
        noValidate
        aria-label="Registrar actividad"
        className="mt-4 flex max-w-2xl flex-col gap-4"
      >
        <GlobalError message={globalError} />
        <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
          <FormField label="Tipo" error={errors.type?.message}>
            {(a) => (
              <Select {...a} {...register('type')}>
                {ACTIVITY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {ACTIVITY_LABELS[t]}
                  </option>
                ))}
              </Select>
            )}
          </FormField>
          <FormField label="Nota" required error={errors.note?.message}>
            {(a) => <Textarea {...a} maxLength={2000} {...register('note')} />}
          </FormField>
        </div>
        <div>
          <Button type="submit" loading={isSubmitting}>
            {isSubmitting ? 'Registrando…' : 'Registrar actividad'}
          </Button>
        </div>
      </form>

      {activities.length === 0 ? (
        <p className="mt-6 text-muted">Todavía no hay actividad registrada.</p>
      ) : (
        <ol className="mt-6 flex max-w-3xl flex-col gap-3" aria-label="Historial de actividad">
          {activities.map((a) => (
            <li key={a.id} className="border border-line bg-surface p-4">
              <p className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <strong>{ACTIVITY_LABELS[a.type ?? ''] ?? a.type}</strong>
                <span className="text-muted">
                  {formatDateTime(a.createdAt)}
                  {a.createdByName ? ` · ${a.createdByName}` : ''}
                </span>
              </p>
              {a.note && <p className="mt-2 whitespace-pre-line">{a.note}</p>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function DeleteButton({ lead }: { lead: LeadWithActivities }) {
  const queryClient = useQueryClient();
  const notify = useNotify();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      await deleteLead(lead.id ?? '');
      queryClient.removeQueries({ queryKey: crmKeys.lead(lead.id ?? '') });
      await queryClient.invalidateQueries({ queryKey: crmKeys.all });
      notify('Prospecto borrado.');
      setOpen(false);
      void navigate('/admin/leads');
    } catch (e) {
      setError(errorMessage(e, 'borrar el prospecto'));
      setOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <Button type="button" variant="ghost" className="text-destructive" onClick={() => setOpen(true)}>
        Borrar prospecto
      </Button>
      <div role="alert">{error && <p className="mt-2 text-sm text-destructive">{error}</p>}</div>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Borrar el prospecto"
        description={
          <p>
            «{lead.fullName}» dejará de aparecer en el CRM y en el embudo. El borrado es lógico y
            queda registrado en la auditoría; solo un administrador puede hacerlo.
          </p>
        }
        confirmLabel="Borrar prospecto"
        onConfirm={() => void confirm()}
        busy={busy}
      />
    </div>
  );
}

function LeadDetailView({ lead }: { lead: LeadWithActivities }) {
  const { hasPermission } = useAuth();
  const canReassign = hasPermission('crm:reassign');
  const canDelete = hasPermission('crm:delete');
  const isDistributor = lead.type === 'DISTRIBUIDOR';

  return (
    <>
      <AdminPageHeader
        eyebrow={`Ficha 360 · ${lead.type === 'CLIENTE' ? 'Cliente' : 'Distribuidor'}`}
        title={lead.fullName ?? 'Prospecto'}
        description={
          <span className="flex flex-wrap items-center gap-3">
            <TypeBadge type={lead.type} />
            {isDistributor && <StageBadge stage={lead.stage} />}
            <span>Creado {formatDateTime(lead.createdAt)}</span>
          </span>
        }
        actions={
          <Button asChild variant="ghost">
            <Link to="/admin/leads">Volver a Leads</Link>
          </Button>
        }
      />

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        {isDistributor ? <StagePanel lead={lead} isAdmin={canReassign} /> : <AttendedPanel lead={lead} />}
        {canReassign ? (
          <AssignPanel key={lead.assignedTo ?? 'none'} lead={lead} />
        ) : (
          <section aria-labelledby="titulo-asignacion" className="border border-line bg-surface p-5">
            <h2 id="titulo-asignacion" className="text-2xl">
              Vendedor asignado
            </h2>
            <p className="mt-3">{lead.assignedToName ?? 'Sin vendedor asignado'}</p>
          </section>
        )}
      </div>

      <section aria-labelledby="titulo-datos" className="mt-12">
        <h2 id="titulo-datos" className="text-3xl">
          Datos del prospecto
        </h2>
        <LeadForm key={lead.updatedAt} lead={lead} />
        {(lead.message || lead.source) && (
          <dl className="mt-8 grid max-w-2xl gap-4 border-t border-line pt-6 text-sm">
            {lead.message && (
              <div>
                <dt className="text-xs uppercase tracking-wide-nav text-muted">Mensaje original</dt>
                <dd className="mt-1 whitespace-pre-line">{lead.message}</dd>
              </div>
            )}
            <div>
              <dt className="text-xs uppercase tracking-wide-nav text-muted">Origen</dt>
              <dd className="mt-1">
                {lead.source} · consentimiento {formatDateTime(lead.consentAt)}
              </dd>
            </div>
          </dl>
        )}
      </section>

      <Timeline lead={lead} />

      {canDelete && (
        <section aria-labelledby="titulo-zona" className="mt-16 border-t border-line pt-6">
          <h2 id="titulo-zona" className="text-xl">
            Zona de administración
          </h2>
          <div className="mt-3">
            <DeleteButton lead={lead} />
          </div>
        </section>
      )}
    </>
  );
}

export function LeadDetailPage() {
  const { id = '' } = useParams();
  const query = useQuery(leadQuery(id));
  return (
    <section aria-labelledby="titulo-seccion">
      {query.isPending ? (
        <LoadingBlock label="Cargando el prospecto…" />
      ) : query.isError ? (
        <>
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
          <Button asChild variant="ghost" className="mt-4">
            <Link to="/admin/leads">Volver a Leads</Link>
          </Button>
        </>
      ) : (
        <LeadDetailView lead={query.data} />
      )}
    </section>
  );
}
