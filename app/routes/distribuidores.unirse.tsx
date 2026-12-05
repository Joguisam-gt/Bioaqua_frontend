import { DistributorForm } from '~/components/forms/DistributorForm';
import { PageHeader } from '~/components/common/PageHeader';
import { PublicLayout } from '~/components/layout/PublicLayout';
import { buildMeta } from '~/lib/seo';

export function meta() {
  return buildMeta({
    title: 'Quiero ser distribuidor',
    description: 'Solicita unirte a la red de distribuidores autorizados de Bioaqua.',
    path: '/distribuidores/unirse',
  });
}

export default function Unirse() {
  return (
    <PublicLayout>
      <PageHeader eyebrow="Red de distribuidores" title="Quiero ser distribuidor">
        <p>
          Déjanos tus datos y nuestro equipo comercial te contactará para conversar sobre cómo
          llevar Bioaqua a tu negocio.
        </p>
      </PageHeader>
      <div className="mx-auto max-w-7xl px-6 pb-20 lg:px-10">
        <div className="max-w-3xl">
          <DistributorForm />
        </div>
      </div>
    </PublicLayout>
  );
}
