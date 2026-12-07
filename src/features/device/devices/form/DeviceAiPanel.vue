<script setup lang="ts">
  import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
  import moment from 'moment';
  import { useMutation } from '@tanstack/vue-query';
  import { useToast } from 'primevue/usetoast';
  import type { AxiosError } from 'axios';
  import { parseDevice, type ParsedDevice } from '@/features/device/devices/api/deviceParseApi';
  import { buildAiRows, type AiRow } from '@/features/device/devices/form/deviceAi';
  import type { ParamRow } from '@/features/device/devices/form/deviceParams';
  import type { Device } from '@/features/device/devices/types';
  import { prepareCoverImage } from '@/features/library/catalog/coverImage';
  import { FileService } from '@/service/FileService';

  /**
   * „Uzupełnij z AI”: zdjęcia / PDF / tekst → propozycja do przejrzenia. Do formularza trafia tylko to, co
   * zaznaczone. Otwarty panel przejmuje Ctrl+V z plikiem (przed polem plików urządzenia).
   */
  const props = defineProps<{
    device: Device;
    params: ParamRow[];
    isNew: boolean;
    knownTypes: string[];
    knownFirms: string[];
  }>();
  const emit = defineEmits<{ (e: 'apply', rows: AiRow[], files: File[]): void }>();
  const open = defineModel<boolean>('open', { required: true });
  const paramsOnly = defineModel<boolean>('paramsOnly', { required: true });

  const MAX_BYTES = 10_000_000;
  const SHRINK_ABOVE = 4_000_000;

  const toast = useToast();
  const files = ref<File[]>([]);
  const text = ref('');
  const parsed = ref<ParsedDevice | null>(null);
  const rows = ref<AiRow[]>([]);
  const selected = ref<string[]>([]);
  const attach = ref(true);
  const showSame = ref(false);

  const mutation = useMutation({ mutationFn: parseDevice });
  const reading = computed(() => mutation.isPending.value);
  const onlyLink = computed(() => /^https?:\/\/\S+$/i.test(text.value.trim()));
  const canRead = computed(() => !onlyLink.value && (files.value.length > 0 || text.value.trim().length > 0));

  const visibleRows = computed(() => rows.value.filter(r => !paramsOnly.value || r.field === null));
  const groups = computed(() =>
    [
      { key: 'new', label: 'Nowe', rows: visibleRows.value.filter(r => r.group === 'new') },
      {
        key: 'changed',
        label: 'Inna wartość · do decyzji',
        rows: visibleRows.value.filter(r => r.group === 'changed'),
      },
    ].filter(g => g.rows.length)
  );
  const same = computed(() => visibleRows.value.filter(r => r.group === 'same'));
  const chosen = computed(() => visibleRows.value.filter(r => selected.value.includes(r.id)));

  async function addFiles(list: Iterable<File>) {
    for (let file of Array.from(list)) {
      const isImage = file.type.startsWith('image/');
      if (!isImage && file.type !== 'application/pdf') {
        toast.add({ severity: 'warn', summary: 'Tylko zdjęcia i PDF', detail: file.name, life: 4000 });
        continue;
      }
      if (isImage && file.size > SHRINK_ABOVE) {
        const small = await prepareCoverImage(file).catch(() => null);
        if (small) file = new File([small], file.name.replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' });
      }
      if (file.size > MAX_BYTES) {
        toast.add({ severity: 'warn', summary: 'Plik za duży (ponad 10 MB)', detail: file.name, life: 4000 });
        continue;
      }
      files.value.push(file);
    }
  }

  const dragging = ref(false);
  function onDrop(event: DragEvent) {
    dragging.value = false;
    void addFiles(event.dataTransfer?.files ?? []);
  }
  function onPaste(event: ClipboardEvent) {
    const pasted = Array.from(event.clipboardData?.files ?? []);
    if (!open.value || pasted.length === 0) return;
    event.preventDefault();
    void addFiles(
      pasted.map(file =>
        file.name === 'image.png'
          ? new File([file], `zrzut-${moment().format('YYYYMMDD-HHmmss')}.png`, { type: file.type })
          : file
      )
    );
  }
  onMounted(() => window.addEventListener('paste', onPaste));
  onBeforeUnmount(() => window.removeEventListener('paste', onPaste));

  const input = ref<HTMLInputElement | null>(null);
  function onPick() {
    void addFiles(input.value?.files ?? []);
    if (input.value) input.value.value = '';
  }

  function reset() {
    files.value = [];
    text.value = '';
    parsed.value = null;
    rows.value = [];
    selected.value = [];
    showSame.value = false;
  }
  /** Inne urządzenie w tym samym formularzu - także odpowiedź w locie przestaje się liczyć. */
  let generation = 0;
  function clear() {
    generation++;
    reset();
  }

  async function read() {
    const mine = generation;
    try {
      const result = await mutation.mutateAsync({
        files: files.value,
        text: text.value,
        paramNames: props.params.map(p => p.key.trim()).filter(Boolean),
      });
      if (mine !== generation) return;
      const built = buildAiRows(result, props.device, props.params, props.isNew, {
        types: props.knownTypes,
        firms: props.knownFirms,
      });
      parsed.value = result;
      rows.value = built;
      selected.value = built.filter(r => r.group === 'new').map(r => r.id);
    } catch (error) {
      const reason = error as AxiosError<{ message?: string }>;
      toast.add({
        severity: 'error',
        summary: 'Nie odczytano',
        detail: reason.response?.data?.message ?? 'Spróbuj ponownie za chwilę.',
        life: 6000,
      });
    }
  }

  function apply() {
    emit('apply', chosen.value, attach.value ? files.value : []);
    reset();
    open.value = false;
  }
  function discard() {
    reset();
    open.value = false;
  }

  defineExpose({ clear });

  const mutedClass = 'text-surface-600 dark:text-surface-400';
  const rowClass = 'flex items-start gap-2 border-t border-surface-100 py-1.5 text-[13px] dark:border-surface-800';
</script>

<template>
  <section class="flex flex-col gap-3 rounded-xl border border-primary/50 bg-surface-0 p-4 md:p-5 dark:bg-surface-900">
    <div class="flex flex-wrap items-center gap-2">
      <h2 class="flex-1 text-base font-bold"><span class="text-primary">✦</span> Uzupełnij z AI</h2>
      <SelectButton
        v-if="open && !isNew"
        v-model="paramsOnly"
        :options="[
          { label: 'Wszystkie pola', value: false },
          { label: 'Tylko parametry', value: true },
        ]"
        option-label="label"
        option-value="value"
        :allow-empty="false"
        size="small"
      />
      <Button
        :label="open ? 'Zwiń' : 'Rozwiń'"
        text
        severity="secondary"
        size="small"
        :aria-expanded="open"
        @click="open = !open"
      />
    </div>

    <template v-if="open">
      <template v-if="!parsed">
        <div
          class="flex flex-wrap items-center gap-3 rounded-xl border-2 border-dashed p-4"
          :class="dragging ? 'border-primary bg-primary/10' : 'border-surface-300 dark:border-surface-600'"
          @dragover.prevent="dragging = true"
          @dragleave="dragging = false"
          @drop.prevent="onDrop"
        >
          <span class="flex min-w-48 flex-1 flex-col">
            <b class="text-sm">Upuść pliki lub wklej Ctrl+V</b>
            <span class="text-xs" :class="mutedClass">
              Zrzut strony sklepu, zdjęcie tabliczki znamionowej lub pudełka, faktura (PDF / zdjęcie)
            </span>
          </span>
          <Button label="Wybierz pliki" outlined severity="secondary" size="small" @click="input?.click()" />
          <input ref="input" type="file" multiple accept="image/*,application/pdf" class="hidden" @change="onPick" />
        </div>
        <ul v-if="files.length" class="flex flex-wrap gap-2">
          <li
            v-for="(file, index) in files"
            :key="index"
            class="flex items-center gap-1 rounded-full bg-surface-100 py-0.5 pr-1 pl-3 text-xs dark:bg-surface-800"
          >
            <i :class="FileService.getFileIcon(file.type)" aria-hidden="true" />
            <span class="max-w-52 truncate">{{ file.name }}</span>
            <Button
              icon="pi pi-times"
              text
              rounded
              size="small"
              severity="secondary"
              :aria-label="`Usuń ${file.name}`"
              @click="files.splice(index, 1)"
            />
          </li>
        </ul>
        <Textarea v-model="text" rows="2" auto-resize placeholder="…albo wklej tekst ze strony produktu" />
        <small v-if="onlyLink" class="text-red-600 dark:text-red-400">
          Linków jeszcze nie otwieram - wklej treść strony albo jej zrzut.
        </small>
        <div class="flex flex-wrap items-center gap-3">
          <Button label="Odczytaj przez AI" :loading="reading" :disabled="!canRead" @click="read" />
          <span class="text-xs" :class="mutedClass">Nic się nie zapisuje - najpierw przejrzysz wynik.</span>
        </div>
      </template>

      <template v-else>
        <p v-if="!parsed.isDevice || !visibleRows.length" class="text-sm" :class="mutedClass">
          Nie znalazłem tu {{ paramsOnly ? 'parametrów' : 'danych' }} urządzenia.
        </p>
        <div v-for="group in groups" :key="group.key">
          <h3 class="pb-1 text-xs font-semibold uppercase" :class="mutedClass">{{ group.label }}</h3>
          <label v-for="row in group.rows" :key="row.id" :class="rowClass" class="cursor-pointer">
            <Checkbox v-model="selected" :value="row.id" />
            <span class="w-32 shrink-0" :class="mutedClass">{{ row.label }}</span>
            <span class="min-w-0 flex-1 break-words whitespace-pre-line">
              <template v-if="row.old">
                <s :class="mutedClass">{{ row.old }}</s> →
              </template>
              <b class="font-semibold">{{ row.shown }}</b>
              <span v-if="row.note" class="ml-2 text-xs text-primary">{{ row.note }}</span>
            </span>
            <span class="hidden max-w-32 truncate text-xs md:block" :class="mutedClass">{{ row.source }}</span>
          </label>
        </div>
        <div v-if="same.length">
          <Button
            :label="`Bez zmian · ${same.length}`"
            :icon="showSame ? 'pi pi-chevron-up' : 'pi pi-chevron-down'"
            icon-pos="right"
            text
            severity="secondary"
            size="small"
            @click="showSame = !showSame"
          />
          <template v-if="showSame">
            <div v-for="row in same" :key="row.id" :class="rowClass">
              <span class="w-32 shrink-0" :class="mutedClass">{{ row.label }}</span>
              <span class="min-w-0 flex-1 break-words">{{ row.shown }}</span>
            </div>
          </template>
        </div>
        <p v-if="parsed.notes.length" class="text-xs" :class="mutedClass">Uwagi: {{ parsed.notes.join(' ') }}</p>
        <label v-if="files.length" class="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox v-model="attach" binary />
          Dołącz {{ files.length === 1 ? 'ten plik' : 'te pliki' }} do plików urządzenia
        </label>
        <div class="flex justify-end gap-2">
          <Button label="Odrzuć" text severity="secondary" @click="discard" />
          <Button :label="`Zastosuj zaznaczone (${chosen.length})`" :disabled="!chosen.length" @click="apply" />
        </div>
      </template>
    </template>
  </section>
</template>
