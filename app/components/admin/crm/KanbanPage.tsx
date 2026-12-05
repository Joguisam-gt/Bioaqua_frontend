import { useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { kanbanQuery, type Kanban, type KanbanColumn, type LeadSummary } from '~/api/queries/admin/crm';
import { useAuth } from '~/auth/AuthProvider';
import { AdminPageHeader } from '~/components/admin/AdminPageHeader';
import { useNotify } from '~/components/admin/notify';
import { ListSearch } from '~/components/admin/ListSearch';
import { EmptyState, ErrorState, LoadingBlock } from '~/components/common/states';
import { Button } from '~/components/ui/button';
import { STAGE_LABELS, isFinalStage, type Stage } from '~/lib/funnel';
import { formatDate } from '~/lib/format';
import { cn } from '~/lib/utils';

import { CrmSubNav } from './shared';
import { MoveOptions, useStageMover } from './useStageMover';

function LeadCard({
  lead,
  busy,
  onMove,
  onDragStart,
}: {
  lead: LeadSummary;
  busy: boolean;
  onMove: (to: Stage) => void;
  onDragStart: () => void;
}) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const final = isFinalStage(lead.stage);
  return (
    // Arrastrar y soltar es un atajo para ratón: teclado y lectores usan el botón «Mover a…».
    <li
      draggable={!final && !busy}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', lead.id ?? '');
        e.dataTransfer.effectAllowed = 'move';
        onDragStart();
      }}
      className={cn(
        'border border-line bg-surface p-3',
        !final && 'cursor-grab',
        busy && 'opacity-60',
      )}
    >
      <Link
        to={`/admin/leads/${lead.id}`}
        className="font-medium underline-offset-4 hover:underline"
      >
        {lead.fullName}
      </Link>
      {lead.companyName && <p className="text-sm text-muted">{lead.companyName}</p>}
      <p className="mt-1 text-sm text-muted">
        {[lead.municipality, lead.department].filter(Boolean).join(', ') || 'Sin ubicación'}
      </p>
      <p className="mt-1 text-xs text-muted">
        {lead.assignedToName ? `Vendedor: ${lead.assignedToName}` : 'Sin vendedor'} ·{' '}
        {formatDate(lead.createdAt)}
      </p>
      {final ? (
        <p className="mt-2 text-xs uppercase tracking-wide-nav text-muted">Etapa final</p>
      ) : (
        <div className="mt-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            aria-expanded={open}
            aria-controls={menuId}
            disabled={busy}
            onClick={() => setOpen((v) => !v)}
          >
            Mover a…{' '}
            <span className="sr-only">{lead.fullName}</span>
          </Button>
          {open && (
            <div
              id={menuId}
              role="group"
              aria-label={`Mover a ${lead.fullName}`}
              className="mt-2"
            >
              <MoveOptions
                stage={lead.stage}
                onPick={(to) => {
                  setOpen(false);
                  onMove(to);
                }}
              />
            </div>
          )}
        </div>
      )}
    </li>
  );
}

function Column({
  column,
  perColumnLimit,
  busyId,
  dragOver,
  onMove,
  onDragStart,
  onDragOver,
  onDrop,
}: {
  column: KanbanColumn;
  perColumnLimit: number;
  busyId: string | null;
  dragOver: boolean;
  onMove: (lead: LeadSummary, to: Stage) => void;
  onDragStart: (lead: LeadSummary) => void;
  onDragOver: (stage: Stage | null) => void;
  onDrop: (stage: Stage) => void;
}) {
  const headingId = useId();
  const hidden = column.total - column.items.length;
  return (
    <section
      aria-labelledby={headingId}
      onDragOver={(e) => {
        e.preventDefault();
        onDragOver(column.stage);
      }}
      onDragLeave={() => onDragOver(null)}
      onDrop={(e) => {
        e.preventDefault();
        onDrop(column.stage);
      }}
      className={cn(
        'flex w-72 shrink-0 flex-col border bg-background p-3',
        dragOver ? 'border-ink' : 'border-line',
      )}
    >
      <h2 id={headingId} className="flex items-baseline justify-between text-lg">
        <span>{STAGE_LABELS[column.stage]}</span>
        <span className="text-sm text-muted" aria-label={`${column.total} prospectos`}>
          {column.total}
        </span>
      </h2>
      {column.items.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Sin prospectos en esta etapa.</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {column.items.map((lead) => (
            <LeadCard
              key={lead.id}
              lead={lead}
              busy={busyId === lead.id}
              onMove={(to) => onMove(lead, to)}
              onDragStart={() => onDragStart(lead)}
            />
          ))}
        </ul>
      )}
      {hidden > 0 && (
        <p className="mt-3 text-sm text-muted">
          Mostrando {column.items.length} de {column.total}.{' '}
          <Link
            to={`/admin/leads?etapa=${column.stage}&tipo=DISTRIBUIDOR`}
            className="underline underline-offset-4"
          >
            Ver todos en Leads
          </Link>
          <span className="sr-only"> ({perColumnLimit} por columna)</span>
        </p>
      )}
    </section>
  );
}

export function KanbanBoard({ kanban, isAdmin }: { kanban: Kanban; isAdmin: boolean }) {
  const notify = useNotify();
  const mover = useStageMover({ isAdmin });
  const [dragging, setDragging] = useState<LeadSummary | null>(null);
  const [overStage, setOverStage] = useState<Stage | null>(null);

  const move = (lead: LeadSummary, to: Stage) => void mover.request(lead, to);

  return (
    <>
      <p className="mt-6 max-w-2xl text-sm text-muted">
        Avanza un prospecto a la etapa siguiente, retrocede una (con nota) o descártalo con un
        motivo. Usa «Mover a…» en cada tarjeta o arrástrala a otra columna. Aprobado y Descartado
        son etapas finales.
      </p>
      <div
        className="mt-6 flex gap-4 overflow-x-auto pb-4"
        role="region"
        aria-label="Tablero del embudo"
      >
        {kanban.columns.map((column) => (
          <Column
            key={column.stage}
            column={column}
            perColumnLimit={kanban.perColumnLimit}
            busyId={mover.busyId}
            dragOver={overStage === column.stage}
            onMove={move}
            onDragStart={setDragging}
            onDragOver={setOverStage}
            onDrop={(stage) => {
              setOverStage(null);
              const lead = dragging;
              setDragging(null);
              if (lead && lead.stage !== stage) move(lead, stage);
              else if (!lead) notify('No se pudo leer la tarjeta arrastrada.', 'error');
            }}
          />
        ))}
      </div>
      {mover.dialog}
    </>
  );
}

export function KanbanPage() {
  const { hasPermission } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q')?.trim().slice(0, 100) || undefined;
  const kanban = useQuery(kanbanQuery(q));

  const total = kanban.data?.columns.reduce((n, c) => n + c.total, 0) ?? 0;

  return (
    <section aria-labelledby="titulo-seccion">
      <AdminPageHeader
        eyebrow="CRM de ventas"
        title="Embudo de distribuidores"
        description="Cada columna es una etapa. Las compuertas de la API piden los datos que falten antes de avanzar."
      />
      <CrmSubNav />
      <div className="mt-6">
        <ListSearch
          label="Buscar prospecto"
          value={q}
          onSearch={(value) => setSearchParams(value ? { q: value } : {})}
          placeholder="Nombre, correo o empresa"
        />
      </div>
      <div className="mt-2">
        {kanban.isPending ? (
          <LoadingBlock label="Cargando el embudo…" />
        ) : kanban.isError ? (
          <ErrorState error={kanban.error} onRetry={() => void kanban.refetch()} />
        ) : total === 0 ? (
          <EmptyState title="No hay prospectos distribuidores" className="mt-6">
            Los prospectos llegan desde el formulario público «Quiero ser distribuidor».
          </EmptyState>
        ) : (
          <KanbanBoard kanban={kanban.data} isAdmin={hasPermission('crm:reassign')} />
        )}
      </div>
    </section>
  );
}
