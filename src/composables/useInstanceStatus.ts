import { computed, onMounted, ref } from 'vue';
import { useToast } from 'primevue/usetoast';
import { useEc2Control } from '@/composables/useEc2Control';

export type InstanceStatus = 'running' | 'stopped' | 'pending' | 'error' | null;

/** Po starcie / zatrzymaniu AWS potrzebuje chwili - wtedy pobieramy rzeczywisty stan jeszcze raz. */
const RECHECK_AFTER_MS = 5000;

/**
 * Stan jednej instancji EC2 i przełączanie start / stop (menu konta, sekcja „Serwer”).
 * Stan pobierany przy zamontowaniu - wiersz żyje tylko, gdy menu jest otwarte, więc bez odpytywania w tle.
 */
export function useInstanceStatus(idInstance: string) {
  const { loading, getInstanceStatus, startInstance, stopInstance } = useEc2Control();
  const toast = useToast();
  const status = ref<InstanceStatus>(null);

  async function fetchStatus() {
    try {
      const data = await getInstanceStatus(idInstance);
      const stateValue = data.state || data.status;
      status.value = stateValue ? (stateValue.toLowerCase() as InstanceStatus) : null;
    } catch {
      status.value = 'error';
    }
  }

  async function toggle() {
    const previous = status.value;
    status.value = 'pending';
    try {
      if (previous === 'running') {
        await stopInstance(idInstance);
        status.value = 'stopped';
        toast.add({ severity: 'success', summary: 'Serwer', detail: 'Instancja została zatrzymana', life: 3000 });
      } else {
        await startInstance(idInstance);
        status.value = 'running';
      }
    } catch (err) {
      status.value = 'error';
      toast.add({
        severity: 'error',
        summary: 'Serwer',
        detail: err instanceof Error ? err.message : 'Wystąpił błąd podczas operacji',
        life: 5000,
      });
    }
    setTimeout(() => void fetchStatus(), RECHECK_AFTER_MS);
  }

  const busy = computed(() => loading.value || status.value === 'pending');

  onMounted(fetchStatus);

  return { status, busy, toggle };
}
