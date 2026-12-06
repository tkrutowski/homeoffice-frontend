<script setup lang="ts">
  /**
   * Potwierdzenie czynności: ikona, pytanie (`title`, opcjonalne) i opis (`msg` - HTML, wartości z danych
   * przepuszczaj przez `escapeHtml`), przycisk z nazwą czynności. `severity` domyślnie `danger`, gdy etykieta
   * zaczyna się od „Usuń”.
   */
  import { computed } from 'vue';
  import { useDialogPosition } from '@/config/dialogPt';

  const props = withDefaults(
    defineProps<{
      visible: boolean;
      msg: string;
      label?: string;
      title?: string;
      severity?: 'danger' | 'primary';
    }>(),
    { label: 'Zapisz', title: undefined, severity: undefined }
  );
  const emit = defineEmits<{
    (e: 'save'): void;
    (e: 'cancel'): void;
    (e: 'update:visible', value: boolean): void;
  }>();

  const position = useDialogPosition();
  const danger = computed(() => (props.severity ?? (/^usuń/i.test(props.label) ? 'danger' : 'primary')) === 'danger');

  function onVisible(value: boolean) {
    emit('update:visible', value);
    if (!value) emit('cancel');
  }
</script>

<template>
  <Dialog
    :visible="visible"
    modal
    :show-header="false"
    :position="position"
    :draggable="false"
    class="w-[calc(100vw-1rem)] max-w-md"
    :pt="{ content: { class: 'pt-5' }, footer: { class: 'pt-0' } }"
    @update:visible="onVisible"
  >
    <div class="flex gap-4">
      <span
        aria-hidden="true"
        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
        :class="
          danger
            ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
            : 'bg-primary-100 text-primary-700 dark:bg-primary-950 dark:text-primary-300'
        "
      >
        <i :class="danger ? 'pi pi-trash' : 'pi pi-question'" />
      </span>
      <div class="flex min-w-0 flex-col gap-1.5">
        <h2 v-if="title" class="m-0 text-lg font-bold text-surface-900 dark:text-surface-0">{{ title }}</h2>
        <!-- eslint-disable-next-line vue/no-v-html -->
        <p class="m-0 text-sm leading-relaxed text-surface-700 dark:text-surface-300" v-html="msg" />
      </div>
    </div>
    <template #footer>
      <Button label="Anuluj" text severity="secondary" @click="emit('cancel')" />
      <Button :label="label" :severity="danger ? 'danger' : undefined" @click="emit('save')" />
    </template>
  </Dialog>
</template>
