import { MessageCircle, Phone } from 'lucide-react';

import type { PublicDistributor } from '~/api/queries/distributors';
import { telUrl, whatsappUrl } from '~/lib/contact';

export function DistributorCard({ distributor: d }: { distributor: PublicDistributor }) {
  const tel = telUrl(d.phone);
  const wa = whatsappUrl(d.whatsapp, 'Hola, me interesa conocer los productos Bioaqua.');
  const linkClass =
    'inline-flex min-h-11 items-center gap-2 text-sm underline underline-offset-4 hover:text-muted';
  return (
    <article className="flex flex-col gap-3 border border-line bg-surface p-5">
      <p className="eyebrow text-muted">
        {[d.municipality, d.department].filter(Boolean).join(', ')}
      </p>
      <h3 className="font-display text-2xl leading-tight font-medium">{d.businessName}</h3>
      {d.address && <p>{d.address}</p>}
      {(tel || wa) && (
        <ul className="mt-auto flex flex-wrap gap-x-6 pt-2">
          {tel && (
            <li>
              <a href={tel} className={linkClass}>
                <Phone aria-hidden="true" className="size-4" />
                <span>
                  Llamar<span className="sr-only"> a {d.businessName}</span>: {d.phone}
                </span>
              </a>
            </li>
          )}
          {wa && (
            <li>
              <a href={wa} target="_blank" rel="noopener noreferrer" className={linkClass}>
                <MessageCircle aria-hidden="true" className="size-4" />
                <span>
                  WhatsApp
                  <span className="sr-only"> de {d.businessName} (se abre en otra pestaña)</span>
                </span>
              </a>
            </li>
          )}
        </ul>
      )}
    </article>
  );
}
