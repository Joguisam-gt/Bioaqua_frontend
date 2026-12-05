import { NotFoundContent } from '~/components/common/NotFoundContent';
import { PublicLayout } from '~/components/layout/PublicLayout';

export function meta() {
  return [{ title: 'Página no encontrada | Bioaqua' }, { name: 'robots', content: 'noindex' }];
}

export default function NotFound() {
  return (
    <PublicLayout>
      <NotFoundContent />
    </PublicLayout>
  );
}
