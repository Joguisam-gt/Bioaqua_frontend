import { ContactForm } from '~/components/forms/ContactForm';
import { PageHeader } from '~/components/common/PageHeader';
import { PublicLayout } from '~/components/layout/PublicLayout';
import { buildMeta } from '~/lib/seo';

export function meta() {
  return buildMeta({
    title: 'Contacto',
    description: 'Escríbenos: el equipo de Bioaqua te responderá lo antes posible.',
    path: '/contacto',
  });
}

export default function Contacto() {
  return (
    <PublicLayout>
      <PageHeader eyebrow="Escríbenos" title="Contacto">
        <p>Cuéntanos qué necesitas y el equipo de Bioaqua te responderá lo antes posible.</p>
      </PageHeader>
      <div className="mx-auto max-w-7xl px-6 pb-20 lg:px-10">
        <div className="max-w-3xl">
          <ContactForm />
        </div>
      </div>
    </PublicLayout>
  );
}
