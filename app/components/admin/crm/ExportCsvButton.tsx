import { Download } from 'lucide-react';
import { useState } from 'react';

import { exportLeadsCsv, saveBlob, EXPORT_MAX_ROWS, type LeadFilters } from '~/api/queries/admin/crm';
import { ApiError } from '~/api/errors';
import { useNotify } from '~/components/admin/notify';
import { Button } from '~/components/ui/button';

type Notice = { kind: 'warning' | 'error' | 'success'; message: string };

export function describeExportError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 429) {
      return 'Llegaste al límite de 10 exportaciones por hora. Inténtalo de nuevo más tarde.';
    }
    if (error.status === 403) return 'No tienes permiso para exportar prospectos.';
    if (error.status === 400) return 'Los filtros no son válidos para exportar. Revísalos e inténtalo de nuevo.';
    if (error.status === 0) return 'No hay conexión con el servidor. Inténtalo de nuevo.';
  }
  return 'No se pudo generar el archivo. Inténtalo de nuevo en unos minutos.';
}

/** Descarga el CSV con los filtros activos (fetch con el token en memoria + `Blob`, sin enlace directo). */
export function ExportCsvButton({ filters }: { filters: Omit<LeadFilters, 'page'> }) {
  const notify = useNotify();
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const run = async () => {
    setPending(true);
    setNotice(null);
    try {
      const file = await exportLeadsCsv(filters);
      saveBlob(file.blob, file.filename);
      if (file.truncated) {
        setNotice({
          kind: 'warning',
          message: `El archivo se recortó a ${EXPORT_MAX_ROWS.toLocaleString('es-GT')} filas. Aplica más filtros (etapa, fechas, vendedor) y exporta de nuevo para obtener el resto.`,
        });
      } else {
        setNotice({ kind: 'success', message: `Descarga lista: ${file.filename}.` });
        notify('Exportación lista.');
      }
    } catch (error) {
      setNotice({ kind: 'error', message: describeExportError(error) });
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="flex flex-col items-end gap-2">
      <Button type="button" variant="secondary" loading={pending} onClick={() => void run()}>
        <Download aria-hidden="true" className="size-4" />
        {pending ? 'Exportando…' : 'Exportar CSV'}
      </Button>
      <div role="status" aria-live="polite" className="max-w-sm text-sm">
        {notice && notice.kind !== 'error' && (
          <p className={notice.kind === 'warning' ? 'border border-ink p-2' : 'text-success'}>
            {notice.message}
          </p>
        )}
      </div>
      <div role="alert">
        {notice?.kind === 'error' && (
          <p className="max-w-sm border-2 border-destructive p-2 text-sm text-destructive">
            {notice.message}
          </p>
        )}
      </div>
    </div>
  );
}
