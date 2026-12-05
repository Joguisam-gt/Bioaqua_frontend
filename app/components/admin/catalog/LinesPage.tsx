import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import {
  adminCatalogKeys,
  adminLinesQuery,
  createLine,
  updateLine,
  type AdminLine,
} from '~/api/queries/admin/catalog';
import { catalogKeys } from '~/api/queries/catalog';
import { AdminPageHeader } from '~/components/admin/AdminPageHeader';
import { ConfirmDialog } from '~/components/admin/ConfirmDialog';
import { DataTable, type Column } from '~/components/admin/DataTable';
import { useNotify } from '~/components/admin/notify';
import { CatalogSubNav } from '~/components/admin/catalog/CatalogSubNav';
import { EmptyState, ErrorState, LoadingBlock } from '~/components/common/states';
import { GlobalError } from '~/components/forms/GlobalError';
import { Button } from '~/components/ui/button';
import { FormField } from '~/components/ui/form-field';
import { Input } from '~/components/ui/input';
import { Textarea } from '~/components/ui/textarea';
import { describeFormError, errorMessage } from '~/lib/apiErrors';
import {
  lineFormSchema,
  toLineCreateBody,
  toLineUpdateBody,
  type LineFormInput,
  type LineFormValues,
} from '~/lib/schemas/catalog';

const LINE_FIELDS = ['name', 'description', 'sortOrder', 'isActive'] as const;

function LineForm({
  line,
  onDone,
  onCancel,
}: {
  line: AdminLine | null;
  onDone: () => void;
  onCancel: () => void;
}) {
  const queryClient = useQueryClient();
  const notify = useNotify();
  const [globalError, setGlobalError] = useState('');
  const form = useForm<LineFormInput, unknown, LineFormValues>({
    resolver: zodResolver(lineFormSchema),
    defaultValues: {
      name: line?.name ?? '',
      description: line?.description ?? '',
      sortOrder: String(line?.sortOrder ?? 0),
      isActive: line?.isActive ?? true,
    },
  });
  const { register, handleSubmit, setError, formState } = form;
  const { errors, isSubmitting } = formState;

  const onValid = async (values: LineFormValues) => {
    setGlobalError('');
    try {
      if (line?.id) await updateLine(line.id, toLineUpdateBody(values));
      else await createLine(toLineCreateBody(values));
    } catch (error) {
      const failure = describeFormError(error, LINE_FIELDS, { action: 'guardar la línea' });
      setGlobalError(failure.message);
      for (const f of failure.fieldErrors) {
        setError(f.field as (typeof LINE_FIELDS)[number], { type: 'server', message: f.message });
      }
      return;
    }
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: adminCatalogKeys.all }),
      queryClient.invalidateQueries({ queryKey: catalogKeys.all }),
    ]);
    notify(line ? 'Línea actualizada.' : 'Línea creada.');
    onDone();
  };

  return (
    <form
      onSubmit={handleSubmit(onValid)}
      noValidate
      aria-label={line ? `Editar línea ${line.name}` : 'Nueva línea'}
      className="mt-8 flex max-w-xl flex-col gap-5 border border-line bg-surface p-6"
    >
      <h2 className="text-2xl">{line ? 'Editar línea' : 'Nueva línea'}</h2>
      <GlobalError message={globalError} />
      <FormField label="Nombre" required error={errors.name?.message}>
        {(a) => <Input {...a} maxLength={120} {...register('name')} />}
      </FormField>
      <FormField label="Descripción" error={errors.description?.message}>
        {(a) => <Textarea {...a} rows={3} {...register('description')} />}
      </FormField>
      <FormField
        label="Orden"
        hint="Las líneas se muestran de menor a mayor."
        error={errors.sortOrder?.message}
      >
        {(a) => <Input {...a} inputMode="numeric" {...register('sortOrder')} />}
      </FormField>
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" className="size-5 accent-ink" {...register('isActive')} />
        Línea activa (visible en el sitio público)
      </label>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={isSubmitting}>
          {isSubmitting ? 'Guardando…' : line ? 'Guardar cambios' : 'Crear línea'}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

export function LinesPage() {
  const queryClient = useQueryClient();
  const notify = useNotify();
  const lines = useQuery(adminLinesQuery());
  const [editing, setEditing] = useState<AdminLine | 'new' | null>(null);
  const [toDeactivate, setToDeactivate] = useState<AdminLine | null>(null);

  const toggle = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      updateLine(id, { isActive }),
    onSuccess: async (_data, vars) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminCatalogKeys.all }),
        queryClient.invalidateQueries({ queryKey: catalogKeys.all }),
      ]);
      notify(vars.isActive ? 'Línea activada.' : 'Línea desactivada.');
      setToDeactivate(null);
    },
    onError: (error) => {
      notify(errorMessage(error, 'cambiar el estado de la línea'), 'error');
      setToDeactivate(null);
    },
  });

  const columns: Column<AdminLine>[] = [
    {
      key: 'name',
      header: 'Nombre',
      sortValue: (l) => l.name ?? '',
      cell: (l) => (
        <>
          <span className="font-medium">{l.name}</span>
          <span className="block text-xs text-muted">{l.slug}</span>
        </>
      ),
    },
    { key: 'order', header: 'Orden', sortValue: (l) => l.sortOrder ?? 0, cell: (l) => l.sortOrder },
    {
      key: 'status',
      header: 'Estado',
      cell: (l) => (
        <span className={l.isActive ? 'text-success' : 'text-muted'}>
          {l.isActive ? 'Activa' : 'Inactiva'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Acciones</span>,
      cell: (l) => (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={() => setEditing(l)}>
            Editar <span className="sr-only">{l.name}</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={toggle.isPending}
            onClick={() => {
              if (l.isActive) setToDeactivate(l);
              else if (l.id) toggle.mutate({ id: l.id, isActive: true });
            }}
          >
            {l.isActive ? 'Desactivar' : 'Activar'} <span className="sr-only">{l.name}</span>
          </Button>
        </div>
      ),
    },
  ];

  return (
    <section aria-labelledby="titulo-seccion">
      <AdminPageHeader
        eyebrow="Catálogo"
        title="Líneas"
        description="Agrupan los productos. Una línea inactiva oculta sus productos en el sitio público."
        actions={
          <Button type="button" onClick={() => setEditing('new')}>
            Nueva línea
          </Button>
        }
      />
      <CatalogSubNav />

      <div className="mt-8">
        {lines.isPending ? (
          <LoadingBlock label="Cargando líneas…" />
        ) : lines.isError ? (
          <ErrorState error={lines.error} onRetry={() => void lines.refetch()} />
        ) : lines.data.length === 0 ? (
          <EmptyState title="Aún no hay líneas">Crea la primera con «Nueva línea».</EmptyState>
        ) : (
          <DataTable
            caption="Líneas de producto"
            columns={columns}
            rows={lines.data}
            getRowId={(l) => l.id ?? ''}
          />
        )}
      </div>

      {editing && (
        <LineForm
          key={editing === 'new' ? 'new' : editing.id}
          line={editing === 'new' ? null : editing}
          onDone={() => setEditing(null)}
          onCancel={() => setEditing(null)}
        />
      )}

      <ConfirmDialog
        open={toDeactivate !== null}
        onOpenChange={(open) => !open && setToDeactivate(null)}
        title="Desactivar la línea"
        description={`Los productos de «${toDeactivate?.name ?? ''}» dejarán de mostrarse en el sitio público hasta que la vuelvas a activar.`}
        confirmLabel="Desactivar"
        busy={toggle.isPending}
        onConfirm={() => {
          if (toDeactivate?.id) toggle.mutate({ id: toDeactivate.id, isActive: false });
        }}
      />
    </section>
  );
}
