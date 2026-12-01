import type { AxiosError } from 'axios';

/**
 * Komunikat błędu zapisu raty kredytu / raty opłaty dla toastu. Przy 400 używa `response.data.message` z backendu
 * (zamiast „Request failed with status code 400”), a znane przypadki tłumaczy na polski.
 * `paidWhat` - podmiot w komunikacie, np. „rata” albo „opłata”.
 */
export function installmentErrorMessage(reason: AxiosError<{ message?: string }>, paidWhat: string): string {
  const backendMessage = reason?.response?.data?.message;
  if (reason?.response?.status === 400 && backendMessage) {
    if (backendMessage.includes('already repaid'))
      return `Nie można cofnąć płatności - ${paidWhat} została zapłacona kartą, a ten zakup jest już spłacony.`;
    if (backendMessage.includes('Payment date is required')) return 'Data płatności jest wymagana.';
    return backendMessage;
  }
  return backendMessage || reason?.message || 'Nieznany błąd';
}
