<script setup lang="ts">
  import { onBeforeUnmount, onMounted, ref } from 'vue';
  import moment from 'moment';
  import { useToast } from 'primevue/usetoast';
  import httpCommon from '@/config/http-common';
  import { useFilesStore } from '@/stores/files';
  import { FileService } from '@/service/FileService';
  import FileUrlsPreviewDialog from '@/components/FileUrlsPreviewDialog.vue';
  import type { FileInfo } from '@/types/FileInfo';

  /**
   * Pliki urządzenia w formularzu: upuszczenie, Ctrl+V albo wybór. Do zapisu zostają tylko w przeglądarce
   * (adres `blob:`), do S3 trafiają dopiero w `uploadPending()` wołanym przez „Zapisz”.
   */
  const files = defineModel<FileInfo[]>({ required: true });
  withDefaults(defineProps<{ canSetImage?: boolean }>(), { canSetImage: true });
  const emit = defineEmits<{ (e: 'set-image', url: string): void; (e: 'removed', url: string): void }>();

  const MAX_BYTES = 10_000_000;

  const filesStore = useFilesStore();
  const toast = useToast();

  /** Pliki czekające na wgranie, po ich adresie `blob:`. */
  const local = ref(new Map<string, File>());
  /** Adresy wgranych w tej edycji, gdy urządzenie jeszcze się nie zapisało (np. błąd zapisu). */
  const uploadedHere = new Set<string>();
  const rejected = ref<{ key: number; name: string; error: string }[]>([]);
  const uploadingUrl = ref<string | null>(null);
  const failedUrl = ref<string | null>(null);
  let sequence = 0;

  function addFiles(list: Iterable<File>) {
    const added: FileInfo[] = [];
    for (const file of Array.from(list)) {
      if (file.size > MAX_BYTES) {
        const error = `za duży (${FileService.formatFileSize(file.size)})`;
        rejected.value.push({ key: ++sequence, name: file.name, error });
        continue;
      }
      const url = URL.createObjectURL(file);
      local.value.set(url, file);
      const { name, type, size } = file;
      added.push({ id: 0, name, url, type, size, uploadDate: null, description: '' });
    }
    if (added.length) files.value = [...files.value, ...added];
  }

  const dragging = ref(false);
  function onDrop(event: DragEvent) {
    dragging.value = false;
    addFiles(event.dataTransfer?.files ?? []);
  }
  function onPaste(event: ClipboardEvent) {
    const pasted = Array.from(event.clipboardData?.files ?? []);
    if (event.defaultPrevented || pasted.length === 0) return; // otwarty panel AI bierze wklejenie
    event.preventDefault();
    // Zrzuty ze schowka mają zawsze tę samą nazwę - nadajemy czytelną z godziną.
    addFiles(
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
    addFiles(input.value?.files ?? []);
    if (input.value) input.value.value = '';
  }

  async function removeFromStorage(url: string) {
    // Klucz w S3 to nazwa z adresu (z dopiskiem UUID), nie oryginalna nazwa pliku.
    const key = url.slice(url.lastIndexOf('/') + 1);
    // Sprzątanie „po cichu”: brak uprawnienia do kasowania nie może wyrzucać z formularza.
    await httpCommon
      .delete(`/v1/files/DEVICE_FILES/${key}`, { silentForbidden: true })
      .catch(error => console.warn('Nie usunięto pliku z magazynu', key, error));
  }

  function forget(url: string) {
    if (local.value.delete(url)) URL.revokeObjectURL(url);
  }

  function remove(file: FileInfo) {
    files.value = files.value.filter(f => f !== file);
    emit('removed', file.url);
    if (local.value.has(file.url)) forget(file.url);
    else if (uploadedHere.delete(file.url)) void removeFromStorage(file.name);
    else toast.add({ severity: 'info', summary: 'Plik zostanie usunięty po zapisie', life: 3000 });
  }

  /**
   * Wgrywa czekające pliki po kolei. Zwraca listę do zapisania i mapę `blob:` → adres w S3.
   * Wynik nie zależy od `v-model` - zapis ma się dokończyć także po opuszczeniu formularza.
   */
  async function uploadPending() {
    const result = [...files.value];
    const urls = new Map<string, string>();
    failedUrl.value = null;
    for (const [index, file] of result.entries()) {
      const source = local.value.get(file.url);
      if (!source) continue;
      uploadingUrl.value = file.url;
      const form = new FormData();
      form.append('file', source);
      try {
        const saved: FileInfo = await filesStore.addFileDb('DEVICE_FILES', form);
        uploadedHere.add(saved.url);
        urls.set(file.url, saved.url);
        result[index] = { ...saved, description: file.description };
        forget(file.url);
        files.value = [...result];
      } catch (error) {
        failedUrl.value = file.url;
        throw error; // wiersz pliku pokazuje „nie wgrano”
      } finally {
        uploadingUrl.value = null;
      }
    }
    return { files: result, urls };
  }

  function clear() {
    [...local.value.keys()].forEach(forget);
    uploadedHere.clear();
    rejected.value = [];
    failedUrl.value = null;
  }
  /** Formularz porzucony - w S3 mogło coś zostać tylko po nieudanym zapisie. */
  function discardUploads() {
    uploadedHere.forEach(url => void removeFromStorage(url));
    clear();
  }

  const previewVisible = ref(false);
  const previewIndex = ref(0);
  function preview(index: number) {
    previewIndex.value = index;
    previewVisible.value = true;
  }

  defineExpose({ addFiles, uploadPending, discardUploads, keepUploads: clear });

  const mutedClass = 'text-surface-600 dark:text-surface-400';
</script>

<template>
  <FileUrlsPreviewDialog v-model:visible="previewVisible" :items="files" :initial-index="previewIndex" />

  <div
    class="flex flex-wrap items-center gap-3 rounded-xl border-2 border-dashed p-4"
    :class="dragging ? 'border-primary bg-primary/10' : 'border-surface-300 dark:border-surface-600'"
    @dragover.prevent="dragging = true"
    @dragleave="dragging = false"
    @drop.prevent="onDrop"
  >
    <i class="pi pi-upload text-xl text-primary" aria-hidden="true" />
    <span class="flex min-w-48 flex-1 flex-col">
      <b class="text-sm">Upuść pliki, wklej Ctrl+V albo wybierz</b>
      <span class="text-xs" :class="mutedClass"> Wgrają się dopiero po zapisaniu. Do 10 MB. </span>
    </span>
    <Button label="Wybierz pliki" outlined severity="secondary" size="small" @click="input?.click()" />
    <input ref="input" type="file" multiple class="hidden" @change="onPick" />
  </div>

  <ul class="flex flex-col">
    <li
      v-for="(file, index) in files"
      :key="file.url"
      class="flex flex-wrap items-center gap-2 border-t border-surface-100 py-2 text-[13px] dark:border-surface-800"
    >
      <i :class="FileService.getFileIcon(file.type)" aria-hidden="true" />
      <button type="button" class="min-w-40 flex-1 truncate text-left font-medium text-primary" @click="preview(index)">
        {{ file.name }}
      </button>
      <InputText v-model="file.description" placeholder="Opis…" aria-label="Opis pliku" size="small" class="w-40" />
      <i v-if="uploadingUrl === file.url" class="pi pi-spin pi-spinner w-20 text-xs" aria-label="Wgrywanie" />
      <span v-else-if="failedUrl === file.url" class="w-20 text-xs text-red-600 dark:text-red-400">nie wgrano</span>
      <span v-else class="w-20 text-xs" :class="local.has(file.url) ? 'font-semibold text-primary' : mutedClass">
        {{ local.has(file.url) ? 'nowy' : FileService.formatFileSize(file.size) }}
      </span>
      <Button
        v-if="canSetImage && file.type?.includes('image')"
        icon="pi pi-image"
        text
        rounded
        size="small"
        severity="secondary"
        title="Ustaw jako zdjęcie urządzenia"
        aria-label="Ustaw jako zdjęcie urządzenia"
        @click="emit('set-image', file.url)"
      />
      <Button
        icon="pi pi-times"
        text
        rounded
        size="small"
        severity="secondary"
        aria-label="Usuń plik"
        :disabled="uploadingUrl !== null"
        @click="remove(file)"
      />
    </li>
    <li
      v-for="item in rejected"
      :key="item.key"
      class="flex items-center gap-2 border-t border-surface-100 py-2 text-[13px] dark:border-surface-800"
    >
      <i class="pi pi-exclamation-circle text-red-500" aria-hidden="true" />
      <span class="min-w-0 flex-1 truncate">{{ item.name }}</span>
      <span class="text-red-600 dark:text-red-400">{{ item.error }}</span>
      <Button
        icon="pi pi-times"
        text
        rounded
        size="small"
        severity="secondary"
        aria-label="Zamknij"
        @click="rejected = rejected.filter(r => r.key !== item.key)"
      />
    </li>
  </ul>
</template>
