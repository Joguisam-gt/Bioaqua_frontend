import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';

import { dashboardQuery, type CrmDashboard } from '~/api/queries/admin/crm';
import { AdminPageHeader } from '~/components/admin/AdminPageHeader';
import { DataTable, type Column } from '~/components/admin/DataTable';
import { ErrorState, LoadingBlock } from '~/components/common/states';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { buildDateRangeParams, parseDateRange } from '~/lib/adminFilters';
import { formatDate, formatPercent } from '~/lib/format';
import { ALL_STAGES, STAGE_LABELS, type Stage } from '~/lib/funnel';

import { CrmSubNav } from './shared';

/** `YYYY-MM-DD` como fecha larga, sin que la zona horaria la corra de día. */
const formatDay = (iso: string) => formatDate(`${iso}T12:00:00Z`);

type Seller = NonNullable<CrmDashboard['bySeller']>[number];

function Kpi({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="border border-line bg-surface p-5">
      <dt className="text-xs uppercase tracking-wide-nav text-muted">{label}</dt>
      <dd className="mt-2 font-display text-4xl">{value}</dd>
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
    </div>
  );
}

function StageBars({ byStage, total }: { byStage: Record<string, number>; total: number }) {
  return (
    <ul className="mt-4 flex flex-col gap-3">
      {ALL_STAGES.map((stage) => {
        const n = byStage[stage] ?? 0;
        const pct = total > 0 ? Math.round((n / total) * 100) : 0;
        return (
          <li key={stage} className="grid grid-cols-[8rem_1fr_3rem] items-center gap-3 text-sm">
            <span>{STAGE_LABELS[stage]}</span>
            <span className="h-3 bg-line" aria-hidden="true">
              <span
                className={`block h-3 ${stage === 'DESCARTADO' ? 'bg-destructive' : stage === 'APROBADO' ? 'bg-success' : 'bg-ink'}`}
                style={{ width: `${pct}%` }}
              />
            </span>
            <span className="text-right tabular-nums">
              {n}
              <span className="sr-only"> prospectos ({pct} %)</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function DashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const range = parseDateRange(searchParams);
  const query = useQuery(dashboardQuery(range));
  const invalidRange = Boolean(range.from && range.to && range.from > range.to);

  const sellerColumns: Column<Seller>[] = [
    {
      key: 'name',
      header: 'Vendedor',
      sortValue: (s) => s.name ?? '',
      cell: (s) => s.name ?? <span className="text-muted">Sin asignar</span>,
    },
    ...ALL_STAGES.map(
      (stage: Stage): Column<Seller> => ({
        key: stage,
        header: STAGE_LABELS[stage],
        sortValue: (s) => s.byStage?.[stage] ?? 0,
        cell: (s) => s.byStage?.[stage] ?? 0,
        className: 'tabular-nums',
      }),
    ),
    {
      key: 'total',
      header: 'Total',
      sortValue: (s) => s.total ?? 0,
      cell: (s) => <strong>{s.total ?? 0}</strong>,
      className: 'tabular-nums',
    },
  ];

  const data = query.data;
  const distributors = data?.distributors;

  return (
    <section aria-labelledby="titulo-seccion">
      <AdminPageHeader
        eyebrow="CRM de ventas"
        title="Dashboard CRM"
        description="Embudo de distribuidores por etapa, conversión y carga por vendedor. El rango filtra por fecha de creación del prospecto."
      />
      <CrmSubNav />

      <form
        role="search"
        aria-label="Rango de fechas"
        className="mt-6 flex flex-wrap items-end gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const next = {
            from: String(form.get('desde') ?? '') || undefined,
            to: String(form.get('hasta') ?? '') || undefined,
          };
          setSearchParams(buildDateRangeParams(next));
        }}
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor="rango-desde" className="text-sm">
            Desde
          </label>
          <Input id="rango-desde" name="desde" type="date" defaultValue={range.from ?? ''} className="w-44" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="rango-hasta" className="text-sm">
            Hasta
          </label>
          <Input id="rango-hasta" name="hasta" type="date" defaultValue={range.to ?? ''} className="w-44" />
        </div>
        <Button type="submit" variant="secondary">
          Aplicar
        </Button>
        {(range.from || range.to) && (
          <Button type="button" variant="ghost" onClick={() => setSearchParams({})}>
            Quitar rango
          </Button>
        )}
      </form>
      {invalidRange && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          La fecha «Hasta» debe ser posterior a «Desde».
        </p>
      )}

      <div className="mt-8">
        {query.isPending ? (
          <LoadingBlock label="Cargando métricas…" />
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <div className={query.isPlaceholderData ? 'opacity-60' : undefined}>
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Kpi label="Distribuidores" value={String(distributors?.total ?? 0)} note="Prospectos en el rango" />
              <Kpi label="Aprobados" value={String(distributors?.approved ?? 0)} />
              <Kpi
                label="Conversión"
                value={formatPercent(distributors?.conversionRate)}
                note="Aprobados / total"
              />
              <Kpi
                label="Clientes sin atender"
                value={String(data?.pendingClients ?? 0)}
                note="Estado actual"
              />
            </dl>

            <div className="mt-10 grid gap-10 lg:grid-cols-2">
              <section aria-labelledby="titulo-etapas">
                <h2 id="titulo-etapas" className="text-2xl">
                  Prospectos por etapa
                </h2>
                <StageBars byStage={distributors?.byStage ?? {}} total={distributors?.total ?? 0} />
              </section>
              <section aria-labelledby="titulo-rango">
                <h2 id="titulo-rango" className="text-2xl">
                  Rango consultado
                </h2>
                <p className="mt-4 text-muted">
                  {range.from || range.to
                    ? `${range.from ? `Desde el ${formatDay(range.from)}` : 'Desde el inicio'} · ${range.to ? `hasta el ${formatDay(range.to)} (inclusive)` : 'hasta hoy'}. Fechas en UTC, como las aplica la API.`
                    : 'Histórico completo (sin rango).'}
                </p>
              </section>
            </div>

            <section aria-labelledby="titulo-vendedores" className="mt-10">
              <h2 id="titulo-vendedores" className="text-2xl">
                Por vendedor
              </h2>
              <div className="mt-4">
                {(data?.bySeller ?? []).length === 0 ? (
                  <p className="text-muted">Todavía no hay prospectos en este rango.</p>
                ) : (
                  <DataTable
                    caption="Prospectos por vendedor y etapa"
                    columns={sellerColumns}
                    rows={data?.bySeller ?? []}
                    getRowId={(s) => s.userId ?? 'unassigned'}
                  />
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </section>
  );
}
