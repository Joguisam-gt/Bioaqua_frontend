/** Fecha larga en español de Guatemala; cadena vacía si no es válida. */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('es-GT', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Guatemala',
  }).format(d);
}

/** Fecha y hora cortas (America/Guatemala); cadena vacía si no es válida. */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('es-GT', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Guatemala',
  }).format(d);
}

/** Porcentaje legible a partir de una razón 0–1 ("12,5 %"). */
export function formatPercent(ratio: number | undefined): string {
  return `${new Intl.NumberFormat('es-GT', { maximumFractionDigits: 1 }).format((ratio ?? 0) * 100)} %`;
}
