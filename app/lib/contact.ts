/** Prefijo de país de Guatemala; los números locales tienen 8 dígitos. */
const GT_PREFIX = '502';

const digits = (v: string) => v.replace(/\D/g, '');

/** Número en formato internacional solo con dígitos, o `null` si no es utilizable. */
export function normalizePhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const d = digits(raw);
  if (d.length === 8) return GT_PREFIX + d;
  if (d.length >= 10 && d.length <= 15) return d;
  return null;
}

/** Enlace `https://wa.me/<número>`; `null` si el número no es válido. */
export function whatsappUrl(raw: string | null | undefined, text?: string): string | null {
  const n = normalizePhone(raw);
  if (!n) return null;
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

/** Enlace `tel:` (con `+` y país); `null` si el número no es válido. */
export function telUrl(raw: string | null | undefined): string | null {
  const n = normalizePhone(raw);
  return n ? `tel:+${n}` : null;
}
