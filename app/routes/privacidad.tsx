import { Link } from 'react-router';

import { PageHeader } from '~/components/common/PageHeader';
import { PublicLayout } from '~/components/layout/PublicLayout';
import { buildMeta } from '~/lib/seo';

export function meta() {
  return buildMeta({
    title: 'Política de privacidad',
    description: 'Cómo Bioaqua recopila, usa y protege los datos personales que nos compartes.',
    path: '/privacidad',
  });
}

export default function Privacidad() {
  return (
    <PublicLayout>
      <PageHeader eyebrow="Legal" title="Política de privacidad" />
      <div className="mx-auto max-w-7xl px-6 pb-20 lg:px-10">
        <p
          role="note"
          className="mb-10 max-w-2xl border border-line bg-surface p-4 text-sm text-muted"
        >
          Borrador pendiente de revisión legal. El texto es provisional y puede cambiar.
        </p>
        <div className="prose-bioaqua">
          <h2>Quiénes somos</h2>
          <p>
            Bioaqua es una marca de cuidado personal con operaciones en Guatemala. Esta política
            explica qué datos personales tratamos cuando usas este sitio y para qué.
          </p>
          <h2>Datos que recopilamos</h2>
          <ul>
            <li>
              Datos que nos envías en los formularios: nombre, correo, teléfono, empresa o negocio,
              ubicación y el mensaje que escribas.
            </li>
            <li>
              Datos técnicos mínimos para la seguridad del sitio, como la dirección IP y el
              resultado de la verificación anti-spam.
            </li>
          </ul>
          <h2>Para qué los usamos</h2>
          <ul>
            <li>Responder tu consulta o solicitud.</li>
            <li>Evaluar solicitudes para ser distribuidor autorizado y contactarte al respecto.</li>
            <li>Proteger el sitio contra abusos y mantener su funcionamiento.</li>
          </ul>
          <h2>Con quién los compartimos</h2>
          <p>
            No vendemos tus datos. Pueden tratarlos proveedores que nos prestan servicios técnicos
            (alojamiento, verificación anti-spam y automatización interna), bajo las medidas de
            seguridad adecuadas.
          </p>
          <h2>Conservación</h2>
          <p>
            Conservamos los datos mientras sean necesarios para las finalidades descritas o lo exija
            la ley.
          </p>
          <h2>Tus derechos</h2>
          <p>
            Puedes solicitar acceso, rectificación o eliminación de tus datos escribiéndonos desde
            la página de <Link to="/contacto">contacto</Link>.
          </p>
          <h2>Cambios a esta política</h2>
          <p>Publicaremos cualquier cambio en esta misma página.</p>
        </div>
      </div>
    </PublicLayout>
  );
}
