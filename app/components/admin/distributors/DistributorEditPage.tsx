import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router';

import {
  adminDistributorKeys,
  adminDistributorQuery,
  updateDistributor,
  type AdminDistributor,
} from '~/api/queries/admin/distributors';
import { distributorKeys } from '~/api/queries/distributors';
import { AdminPageHeader } from '~/components/admin/AdminPageHeader';
import { VisibilityBadge } from '~/components/admin/distributors/DistributorsPage';
import { useVisibility } from '~/components/admin/distributors/useVisibility';
import { useNotify } from '~/components/admin/notify';
import { useUnsavedChangesGuard } from '~/components/admin/useUnsavedChangesGuard';
import { ErrorState, LoadingBlock } from '~/components/common/states';
import { GlobalError } from '~/components/forms/GlobalError';
import { Button } from '~/components/ui/button';
import { FormField } from '~/components/ui/form-field';
import { Input } from '~/components/ui/input';
import { Select } from '~/components/ui/select';
import { describeFormError } from '~/lib/apiErrors';
import {
  DISTRIBUTOR_FIELDS,
  distributorFormSchema,
  hasContact,
  INCOMPLETE_MESSAGE,
  toDistributorUpdateBody,
  type DistributorFormInput,
  type DistributorFormValues,
} from '~/lib/schemas/distributors';
import { DEPARTMENTS } from '~/lib/schemas/leads';
import { formatDate } from '~/lib/format';

function DistributorForm({ distributor }: { distributor: AdminDistributor }) {
  const queryClient = useQueryClient();
  const notify = useNotify();
  const [globalError, setGlobalError] = useState('');
  const form = useForm<DistributorFormInput, unknown, DistributorFormValues>({
    resolver: zodResolver(distributorFormSchema),
    defaultValues: {
      businessName: distributor.businessName ?? '',
      department: distributor.department ?? '',
      municipality: distributor.municipality ?? '',
      address: distributor.address ?? '',
      phone: distributor.phone ?? '',
      whatsapp: distributor.whatsapp ?? '',
    },
  });
  const { register, handleSubmit, setError, reset, formState } = form;
  const { errors, isSubmitting, isDirty } = formState;
  const guard = useUnsavedChangesGuard(isDirty);

  const onValid = async (values: DistributorFormValues) => {
    setGlobalError('');
    try {
      await updateDistributor(distributor.id ?? '', toDistributorUpdateBody(values));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminDistributorKeys.all }),
        queryClient.invalidateQueries({ queryKey: distributorKeys.all }),
      ]);
      notify('Ficha actualizada.');
      reset(values);
    } catch (error) {
      const failure = describeFormError(error, DISTRIBUTOR_FIELDS, {
        action: 'guardar la ficha',
        codeMessages: {
          DISTRIBUTOR_INCOMPLETE:
            'La ficha está visible y no puede quedarse sin teléfono ni WhatsApp. Déjale al menos uno o ocúltala primero.',
        },
      });
      setGlobalError(failure.message);
      for (const f of failure.fieldErrors) {
        setError(f.field as (typeof DISTRIBUTOR_FIELDS)[number], {
          type: 'server',
          message: f.message,
        });
      }
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onValid)}
      noValidate
      aria-label={`Editar ficha de ${distributor.businessName}`}
      className="mt-8 flex max-w-2xl flex-col gap-6"
    >
      <GlobalError message={globalError} />
      <FormField label="Nombre comercial" required error={errors.businessName?.message}>
        {(a) => <Input {...a} maxLength={160} {...register('businessName')} />}
      </FormField>
      <div className="grid gap-6 sm:grid-cols-2">
        <FormField label="Departamento" required error={errors.department?.message}>
          {(a) => (
            <Select {...a} {...register('department')}>
              <option value="">Elige un departamento…</option>
              {/* Si la ficha trae un valor fuera de la lista (el backend acepta texto libre) se conserva. */}
              {distributor.department &&
                !(DEPARTMENTS as readonly string[]).includes(distributor.department) && (
                  <option value={distributor.department}>{distributor.department}</option>
                )}
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
          )}
        </FormField>
        <FormField label="Municipio" required error={errors.municipality?.message}>
          {(a) => <Input {...a} maxLength={80} {...register('municipality')} />}
        </FormField>
      </div>
      <FormField label="Dirección" error={errors.address?.message}>
        {(a) => <Input {...a} maxLength={250} {...register('address')} />}
      </FormField>
      <div className="grid gap-6 sm:grid-cols-2">
        <FormField
          label="Teléfono"
          hint="8 a 15 dígitos; vacío lo borra."
          error={errors.phone?.message}
        >
          {(a) => <Input {...a} type="tel" autoComplete="off" {...register('phone')} />}
        </FormField>
        <FormField
          label="WhatsApp"
          hint="8 a 15 dígitos; vacío lo borra."
          error={errors.whatsapp?.message}
        >
          {(a) => <Input {...a} type="tel" autoComplete="off" {...register('whatsapp')} />}
        </FormField>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={isSubmitting}>
          {isSubmitting ? 'Guardando…' : 'Guardar cambios'}
        </Button>
        <Button type="button" variant="ghost" asChild>
          <Link to="/admin/distribuidores">Volver al listado</Link>
        </Button>
      </div>
      {guard.dialog}
    </form>
  );
}

function VisibilityBox({ distributor }: { distributor: AdminDistributor }) {
  const visibility = useVisibility();
  const visible = Boolean(distributor.isVisible);
  const canPublish = hasContact(distributor);
  return (
    <div className="mt-6 flex flex-col gap-3 border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-4">
        <p className="text-sm">
          Directorio público: <VisibilityBadge visible={visible} />
        </p>
        <Button
          type="button"
          size="sm"
          variant={visible ? 'secondary' : 'primary'}
          disabled={visibility.pending || (!visible && !canPublish)}
          aria-describedby={!visible && !canPublish ? 'motivo-no-publicable' : undefined}
          onClick={() => distributor.id && visibility.setVisible(distributor.id, !visible)}
        >
          {visible ? 'Ocultar del directorio' : 'Publicar en el directorio'}
        </Button>
        {distributor.reviewedAt && (
          <p className="text-sm text-muted">Revisada el {formatDate(distributor.reviewedAt)}</p>
        )}
      </div>
      {!visible && !canPublish && (
        <p id="motivo-no-publicable" className="text-sm text-muted">
          {INCOMPLETE_MESSAGE}
        </p>
      )}
      <div role="alert">
        {visibility.blockedMessage && (
          <p className="text-sm text-destructive">{visibility.blockedMessage}</p>
        )}
      </div>
    </div>
  );
}

export function DistributorEditPage() {
  const { id } = useParams();
  const query = useQuery({ ...adminDistributorQuery(id ?? ''), enabled: Boolean(id) });

  return (
    <section aria-labelledby="titulo-seccion">
      <AdminPageHeader eyebrow="Directorio" title={query.data?.businessName ?? 'Editar ficha'} />
      {query.isPending ? (
        <div className="mt-8">
          <LoadingBlock label="Cargando ficha…" />
        </div>
      ) : query.isError ? (
        <div className="mt-8">
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        </div>
      ) : (
        <>
          <VisibilityBox distributor={query.data} />
          <DistributorForm key={query.data.id} distributor={query.data} />
        </>
      )}
    </section>
  );
}
