type JsonLdProps = { data: Record<string, unknown> | Record<string, unknown>[] };

/**
 * Serializa JSON-LD de forma segura para incrustarlo en un `<script>`:
 * escapa `<` (evita cerrar el script con `</script>`) y los separadores
 * U+2028/U+2029.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function JsonLd({ data }: JsonLdProps) {
  // El contenido ya está escapado por serializeJsonLd; React no escapa el texto de <script>.
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
