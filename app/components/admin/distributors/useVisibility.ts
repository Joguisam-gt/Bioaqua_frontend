import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { adminDistributorKeys, setDistributorVisibility } from '~/api/queries/admin/distributors';
import { distributorKeys } from '~/api/queries/distributors';
import { useNotify } from '~/components/admin/notify';
import { ApiError } from '~/api/errors';
import { describeFormError } from '~/lib/apiErrors';
import { INCOMPLETE_MESSAGE } from '~/lib/schemas/distributors';

/**
 * Cambia la visibilidad de una ficha. Si el backend responde 422 `DISTRIBUTOR_INCOMPLETE` (publicar sin
 * teléfono ni WhatsApp) explica el motivo en `blockedMessage` en vez de un error genérico.
 */
export function useVisibility() {
  const queryClient = useQueryClient();
  const notify = useNotify();
  const [blockedMessage, setBlockedMessage] = useState('');

  const mutation = useMutation({
    mutationFn: ({ id, isVisible }: { id: string; isVisible: boolean }) =>
      setDistributorVisibility(id, isVisible),
    onMutate: () => setBlockedMessage(''),
    onSuccess: async (d) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminDistributorKeys.all }),
        queryClient.invalidateQueries({ queryKey: distributorKeys.all }),
      ]);
      notify(
        d.isVisible
          ? `«${d.businessName}» ahora es visible en el directorio.`
          : `«${d.businessName}» quedó oculto del directorio.`,
      );
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'DISTRIBUTOR_INCOMPLETE') {
        // El aviso persistente (región role=alert del llamador) ya explica el motivo; sin toast duplicado.
        setBlockedMessage(INCOMPLETE_MESSAGE);
        return;
      }
      notify(describeFormError(error, [], { action: 'cambiar la visibilidad' }).message, 'error');
    },
  });

  return {
    setVisible: (id: string, isVisible: boolean) => mutation.mutate({ id, isVisible }),
    pending: mutation.isPending,
    blockedMessage,
    clearBlocked: () => setBlockedMessage(''),
  };
}
