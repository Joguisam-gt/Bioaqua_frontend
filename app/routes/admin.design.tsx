import { adminMeta } from '~/components/admin/adminMeta';
import { ProductCard } from '~/components/catalog/ProductCard';
import { Button } from '~/components/ui/button';
import { FormField } from '~/components/ui/form-field';
import { Input } from '~/components/ui/input';
import { Textarea } from '~/components/ui/textarea';

export function meta() {
  return adminMeta('Guía de estilo');
}

/** Ratios calculados con la fórmula WCAG; ver cabecera de app.css. */
const PALETTE = [
  {
    name: 'foreground / ink',
    hex: '#1C1B19',
    on: '#F4EFE6',
    ratio: 15.03,
    use: 'Texto y botón primario',
  },
  { name: 'background', hex: '#F4EFE6', on: '#1C1B19', ratio: 15.03, use: 'Fondo de página' },
  { name: 'surface', hex: '#FAF7F1', on: '#1C1B19', ratio: 16.2, use: 'Tarjetas, inputs' },
  {
    name: 'muted',
    hex: '#6B6151',
    on: '#F4EFE6',
    ratio: 5.31,
    use: 'Texto secundario (sobre marfil)',
  },
  { name: 'line', hex: '#D9D1C2', on: '#1C1B19', ratio: 11.35, use: 'Separadores (decorativo)' },
  { name: 'input', hex: '#8A7F6C', on: '#F4EFE6', ratio: 3.44, use: 'Borde de controles (>= 3:1)' },
  {
    name: 'accent (champán)',
    hex: '#D8C49A',
    on: '#1C1B19',
    ratio: 10.07,
    use: 'Solo sobre fondos oscuros',
  },
  { name: 'ink-surface', hex: '#262421', on: '#D8C49A', ratio: 9.05, use: 'Tarjeta oscura' },
  {
    name: 'ink-line',
    hex: '#3A3630',
    on: '#A99F8C',
    ratio: 4.59,
    use: 'Borde oscuro (decorativo)',
  },
  {
    name: 'ink-muted',
    hex: '#A99F8C',
    on: '#262421',
    ratio: 5.91,
    use: 'Texto secundario sobre oscuro',
  },
  { name: 'destructive', hex: '#9B2C2C', on: '#F4EFE6', ratio: 6.57, use: 'Error' },
  { name: 'success', hex: '#2F6B3F', on: '#F4EFE6', ratio: 5.56, use: 'Éxito' },
];

const VARIANTS = ['primary', 'secondary', 'ghost', 'link'] as const;
const DARK_VARIANTS = ['accent', 'accent-outline'] as const;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line py-10">
      <h2 className="mb-6 text-3xl">{title}</h2>
      {children}
    </section>
  );
}

export default function AdminDesign() {
  return (
    // Dentro del layout protegido de /admin (el <main> lo pone AdminShell).
    <div className="max-w-6xl">
      <h1 className="text-5xl">Guía de estilo</h1>
      <p className="mt-3 max-w-xl text-muted">
        Dirección C · Editorial premium. Revisión de tokens y componentes.
      </p>

      <Section title="Paleta y contraste">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PALETTE.map((c) => (
            <li key={c.name} className="border border-line bg-surface">
              <div
                className="flex h-20 items-end p-3 text-sm"
                style={{ background: c.hex, color: c.on }}
              >
                {c.hex}
              </div>
              <div className="p-3 text-sm">
                <p className="font-normal">{c.name}</p>
                <p className="text-muted">
                  {c.use} · {c.ratio}:1 sobre {c.on}
                </p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-muted">
          El champán nunca se usa como texto sobre marfil (1.5:1). El muted del mockup (#8A7F6C,
          3.4:1) se oscureció a #6B6151.
        </p>
      </Section>

      <Section title="Tipografía">
        <p className="eyebrow text-muted">Eyebrow · Jost 400</p>
        <p className="font-display text-7xl">Display 72 · Cormorant 500</p>
        <h2 className="mt-2 text-5xl">Título H2 · Cormorant 500</h2>
        <h3 className="mt-2 text-2xl font-semibold">Título H3 · Cormorant 600</h3>
        <p className="mt-4 max-w-xl text-lg">
          Cuerpo en Jost 300. Belleza con precisión: descubre la colección y la red de
          distribuidores autorizados.
        </p>
        <p className="mt-2 font-normal">Jost 400 · </p>
        <p className="font-medium">Jost 500</p>
      </Section>

      <Section title="Botones">
        <div className="flex flex-wrap items-center gap-3">
          {VARIANTS.map((v) => (
            <Button key={v} variant={v}>
              {v}
            </Button>
          ))}
          <Button size="sm">sm</Button>
          <Button size="lg">lg</Button>
          <Button disabled>disabled</Button>
          <Button loading>Enviando</Button>
        </div>
        <div className="dark-surface mt-4 flex flex-wrap items-center gap-3 p-6">
          {DARK_VARIANTS.map((v) => (
            <Button key={v} variant={v}>
              {v}
            </Button>
          ))}
          <Button variant="accent" disabled>
            disabled
          </Button>
          <Button variant="accent" loading>
            Enviando
          </Button>
        </div>
      </Section>

      <Section title="Formularios">
        <div className="grid max-w-xl gap-5">
          <FormField label="Nombre completo" required hint="Como aparece en tu DPI.">
            {(p) => <Input placeholder="Ana López" {...p} />}
          </FormField>
          <FormField label="Correo" error="Ingresa un correo válido." required>
            {(p) => <Input type="email" defaultValue="ana@" {...p} />}
          </FormField>
          <FormField label="Mensaje">{(p) => <Textarea {...p} />}</FormField>
          <FormField label="Deshabilitado">
            {(p) => <Input disabled defaultValue="No editable" {...p} />}
          </FormField>
          <p className="text-sm font-normal text-success">Estado de éxito: mensaje enviado.</p>
        </div>
      </Section>

      <Section title="Tarjeta de producto">
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <li>
            <ProductCard
              name="Sérum ácido hialurónico"
              lineName="Hidratación"
              presentation="30 ml"
              available
            />
          </li>
          <li>
            <ProductCard
              name="Crema facial"
              lineName="Reparación"
              presentation="50 ml"
              available={false}
            />
          </li>
          <li className="dark-surface p-4">
            <ProductCard
              tone="dark"
              name="Sérum ácido hialurónico"
              lineName="Hidratación"
              presentation="30 ml"
              available
            />
          </li>
        </ul>
      </Section>
    </div>
  );
}
