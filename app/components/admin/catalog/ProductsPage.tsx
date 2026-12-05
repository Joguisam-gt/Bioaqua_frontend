import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import {
  adminCatalogKeys,
  adminLinesQuery,
  adminProductsQuery,
  bulkSetAvailability,
  setProductAvailability,
  type AdminProduct,
} from '~/api/queries/admin/catalog';
import { catalogKeys } from '~/api/queries/catalog';
import { AdminPageHeader } from '~/components/admin/AdminPageHeader';
import { AvailabilitySwitch } from '~/components/admin/catalog/AvailabilitySwitch';
import { CatalogSubNav } from '~/components/admin/catalog/CatalogSubNav';
import { ConfirmDialog } from '~/components/admin/ConfirmDialog';
import { DataTable, type Column } from '~/components/admin/DataTable';
import { ListSearch } from '~/components/admin/ListSearch';
import { useNotify } from '~/components/admin/notify';
import { EmptyState, ErrorState, LoadingBlock } from '~/components/common/states';
import { Pagination } from '~/components/common/Pagination';
import { Button, buttonVariants } from '~/components/ui/button';
import { Select } from '~/components/ui/select';
import { buildProductParams, parseProductFilters } from '~/lib/adminFilters';
import { errorMessage } from '~/lib/apiErrors';
import { MAX_BULK_ITEMS } from '~/lib/schemas/catalog';

type Bulk = { available: boolean } | null;

export function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = parseProductFilters(searchParams);
  const queryClient = useQueryClient();
  const notify = useNotify();

  const products = useQuery(adminProductsQuery(filters));
  const lines = useQuery(adminLinesQuery());
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [bulk, setBulk] = useState<Bulk>(null);

  const update = (patch: Parameters<typeof buildProductParams>[1]) =>
    setSearchParams(buildProductParams(filters, patch));

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: adminCatalogKeys.productsAll() }),
      queryClient.invalidateQueries({ queryKey: catalogKeys.all }),
    ]);

  const single = useMutation({
    mutationFn: ({ id, isAvailable }: { id: string; isAvailable: boolean }) =>
      setProductAvailability(id, isAvailable),
    onSuccess: async (product) => {
      await refresh();
      notify(`${product.name}: ${product.isAvailable ? 'disponible' : 'no disponible'} este mes.`);
    },
    onError: (error) => notify(errorMessage(error, 'cambiar la disponibilidad'), 'error'),
  });

  const massive = useMutation({
    mutationFn: ({ ids, isAvailable }: { ids: string[]; isAvailable: boolean }) =>
      bulkSetAvailability(ids, isAvailable),
    onSuccess: async (result, vars) => {
      await refresh();
      notify(
        `${result.updated ?? vars.ids.length} producto(s) marcados como ${
          vars.isAvailable ? 'disponibles' : 'no disponibles'
        }.`,
      );
      setSelected(new Set());
      setBulk(null);
    },
    onError: (error) => {
      notify(errorMessage(error, 'aplicar el cambio masivo'), 'error');
      setBulk(null);
    },
  });

  const rows = products.data?.data ?? [];

  const toggleOne = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleAll = () =>
    setSelected((prev) => {
      const ids = rows.map((r) => r.id ?? '').filter(Boolean);
      const all = ids.every((id) => prev.has(id));
      const next = new Set(prev);
      for (const id of ids) {
        if (all) next.delete(id);
        else next.add(id);
      }
      return next;
    });

  const columns: Column<AdminProduct>[] = [
    {
      key: 'name',
      header: 'Producto',
      sortValue: (p) => p.name ?? '',
      cell: (p) => (
        <>
          <Link
            to={`/admin/catalogo/productos/${p.id}`}
            className="font-medium underline-offset-4 hover:underline"
          >
            {p.name}
          </Link>
          <span className="block text-xs text-muted">SKU {p.sku}</span>
        </>
      ),
    },
    {
      key: 'line',
      header: 'Línea',
      sortValue: (p) => p.line?.name ?? '',
      cell: (p) => (
        <>
          {p.line?.name}
          {p.line?.isActive === false && (
            <span className="block text-xs text-muted">Línea inactiva</span>
          )}
        </>
      ),
    },
    {
      key: 'available',
      header: 'Disponible este mes',
      sortValue: (p) => (p.isAvailable ? 1 : 0),
      cell: (p) => (
        <AvailabilitySwitch
          name={p.name ?? ''}
          checked={Boolean(p.isAvailable)}
          disabled={single.isPending || massive.isPending}
          onToggle={(next) => p.id && single.mutate({ id: p.id, isAvailable: next })}
        />
      ),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Acciones</span>,
      cell: (p) => (
        <Link
          to={`/admin/catalogo/productos/${p.id}`}
          className={buttonVariants({ variant: 'secondary', size: 'sm' })}
        >
          Editar <span className="sr-only">{p.name}</span>
        </Link>
      ),
    },
  ];

  const count = selected.size;
  const tooMany = count > MAX_BULK_ITEMS;

  return (
    <section aria-labelledby="titulo-seccion">
      <AdminPageHeader
        eyebrow="Productos"
        title="Catálogo"
        description="Administra los productos y marca cuáles están disponibles este mes."
        actions={
          <Link to="/admin/catalogo/productos/nuevo" className={buttonVariants()}>
            Nuevo producto
          </Link>
        }
      />
      <CatalogSubNav />

      <div className="mt-6 flex flex-wrap items-end gap-4">
        <ListSearch
          label="Buscar producto"
          value={filters.q}
          onSearch={(q) => update({ q })}
          placeholder="Nombre o SKU"
        />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="filtro-linea" className="text-sm">
            Línea
          </label>
          <Select
            id="filtro-linea"
            value={filters.lineId ?? ''}
            onChange={(e) => update({ lineId: e.target.value || undefined })}
            className="w-52"
          >
            <option value="">Todas</option>
            {(lines.data ?? []).map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="filtro-disponible" className="text-sm">
            Disponibilidad
          </label>
          <Select
            id="filtro-disponible"
            value={filters.available ?? ''}
            onChange={(e) =>
              update({ available: (e.target.value || undefined) as 'true' | 'false' | undefined })
            }
            className="w-44"
          >
            <option value="">Todas</option>
            <option value="true">Disponibles</option>
            <option value="false">No disponibles</option>
          </Select>
        </div>
      </div>

      {count > 0 && (
        <div
          role="region"
          aria-label="Acciones masivas"
          className="mt-6 flex flex-wrap items-center gap-3 border border-ink bg-surface p-4"
        >
          <p className="text-sm" aria-live="polite">
            {count} {count === 1 ? 'producto seleccionado' : 'productos seleccionados'}
          </p>
          <Button
            type="button"
            size="sm"
            disabled={tooMany}
            onClick={() => setBulk({ available: true })}
          >
            Marcar disponibles
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={tooMany}
            onClick={() => setBulk({ available: false })}
          >
            Marcar no disponibles
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
            Limpiar selección
          </Button>
          {tooMany && (
            <p role="alert" className="w-full text-sm text-destructive">
              El máximo por cambio masivo es {MAX_BULK_ITEMS} productos.
            </p>
          )}
        </div>
      )}

      <div className="mt-6">
        {products.isPending ? (
          <LoadingBlock label="Cargando productos…" />
        ) : products.isError ? (
          <ErrorState error={products.error} onRetry={() => void products.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState title="No hay productos con estos filtros">
            Prueba con otra búsqueda o crea un producto nuevo.
          </EmptyState>
        ) : (
          <>
            <DataTable
              caption={`Productos (${products.data.meta.total} en total)`}
              columns={columns}
              rows={rows}
              getRowId={(p) => p.id ?? ''}
              rowLabel={(p) => p.name ?? ''}
              selection={{ selected, onToggle: toggleOne, onToggleAll: toggleAll }}
              busy={products.isPlaceholderData}
            />
            <Pagination
              page={products.data.meta.page}
              totalPages={products.data.meta.totalPages}
              hrefFor={(page) => `?${buildProductParams(filters, { page })}`}
            />
          </>
        )}
      </div>

      <ConfirmDialog
        open={bulk !== null}
        onOpenChange={(open) => !open && setBulk(null)}
        title="Cambiar la disponibilidad"
        description={`Se marcarán ${count} producto(s) como ${
          bulk?.available ? 'disponibles' : 'no disponibles'
        } este mes. El cambio se aplica a todos o a ninguno y se ve de inmediato en el sitio público.`}
        confirmLabel={bulk?.available ? 'Marcar disponibles' : 'Marcar no disponibles'}
        busy={massive.isPending}
        onConfirm={() => {
          if (bulk) massive.mutate({ ids: [...selected], isAvailable: bulk.available });
        }}
      />
    </section>
  );
}
