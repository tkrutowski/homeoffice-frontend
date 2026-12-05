import { useToast } from 'primevue/usetoast';
import type { LogRow } from '@/features/admin/logs/types';
import { UtilsService } from '@/service/UtilsService';

/** Kopiuje do schowka metadane wpisu razem z pełnym komunikatem (np. stacktrace) - tabela i lista na telefonie. */
export function useCopyLogDetails() {
  const toast = useToast();

  return async function copyDetails(row: LogRow) {
    const text = [
      `Czas: ${UtilsService.formatDateTimeMs(row.timestamp)}`,
      `Poziom: ${row.level}`,
      `Wątek: ${row.thread}`,
      `Instancja: ${row.instance ?? '-'}`,
      `Logger: ${row.logger}`,
      '',
      row.message,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      toast.add({
        severity: 'success',
        summary: 'Potwierdzenie',
        detail: 'Skopiowano szczegóły do schowka.',
        life: 3000,
      });
    } catch {
      toast.add({ severity: 'error', summary: 'Błąd', detail: 'Nie udało się skopiować do schowka.', life: 5000 });
    }
  };
}
