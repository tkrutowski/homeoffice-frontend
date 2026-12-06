<script setup lang="ts">
  import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
  import { useToast } from 'primevue/usetoast';
  import type { AxiosError } from 'axios';
  import { UtilsService } from '@/service/UtilsService';
  import type { LoanInstallment, ParsedLoanSchedule } from '@/features/finance/loans/types';
  import { useParseLoanScheduleMutation } from '@/features/finance/loans/queries/useLoansMutations';
  import { findMissingInstallment, renumberSchedule, scheduleWarnings } from '@/features/finance/loans/scheduleChecks';
  import { CoverImageError, prepareCoverImage } from '@/features/library/catalog/coverImage';

  /**
   * Import harmonogramu z banku (formularz nowego kredytu i okno „Zaktualizuj harmonogram”): pliki (upuszczenie,
   * „Wybierz pliki”, Ctrl+V ze zrzutem - kilka naraz) i/lub wklejony tekst tabeli → „Odczytaj harmonogram”
   * (AI w backendzie, nic nie zapisuje) → podgląd rat z kontrolami (`scheduleChecks.ts`, liczone od nowa po każdej
   * zmianie). Wiersz można poprawić (✎) albo usunąć, a w luce między terminami podpowiadamy brakującą ratę
   * wyliczoną z sald. Raty w `v-model` (pusta lista = nic nie odczytano); po odczycie zdarzenie `read` z resztą
   * danych (oprocentowanie, RRSO, data wypłaty) do uzupełnienia formularza.
   */
  const props = defineProps<{
    /** Kwota kredytu + prowizja w ratach - do kontroli sumy rat kapitałowych. */
    expectedPrincipal: number | null;
    disabled?: boolean;
  }>();
  const installments = defineModel<LoanInstallment[]>({ required: true });
  const emit = defineEmits<{ read: [parsed: ParsedLoanSchedule] }>();

  const toast = useToast();
  const parseMutation = useParseLoanScheduleMutation();

  // ===== Źródła =====
  const ACCEPT = '.pdf,.png,.jpg,.jpeg,.webp,.gif,.xlsx,.xls,.csv,.txt,image/*,application/pdf';
  /** Zdjęcia powyżej tego rozmiaru zmniejszamy (limit backendu 10 MB na plik; model i tak skaluje do ~1568 px). */
  const IMAGE_SHRINK_BYTES = 4 * 1024 * 1024;
  const files = ref<File[]>([]);
  const text = ref('');
  const showText = ref(false);
  const dragging = ref(false);
  const fileInput = ref<HTMLInputElement | null>(null);
  const hasSource = computed(() => files.value.length > 0 || text.value.trim().length > 0);

  function addFiles(list: FileList | File[] | null | undefined) {
    if (!list) return;
    const added = Array.from(list).filter(
      file =>
        !files.value.some(f => f.name === file.name && f.size === file.size && f.lastModified === file.lastModified)
    );
    files.value = [...files.value, ...added];
  }
  function removeFile(index: number) {
    files.value = files.value.filter((_, i) => i !== index);
  }
  function onFileChange(event: Event) {
    const input = event.target as HTMLInputElement;
    addFiles(input.files);
    input.value = '';
  }
  function onDrop(event: DragEvent) {
    dragging.value = false;
    addFiles(event.dataTransfer?.files);
  }
  /** Ctrl+V ze zrzutem ekranu gdziekolwiek na stronie - poza polami tekstowymi (tam wklejanie działa normalnie). */
  function onWindowPaste(event: ClipboardEvent) {
    if (props.disabled) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, [contenteditable="true"]')) return;
    const pasted = Array.from(event.clipboardData?.files ?? []);
    if (pasted.length === 0) return;
    event.preventDefault();
    const stamp = new Date().toISOString().slice(11, 19).replace(/:/g, '');
    addFiles(
      pasted.map(
        (f, i) =>
          new File([f], f.name && f.name !== 'image.png' ? f.name : `zrzut-${stamp}-${i + 1}.png`, { type: f.type })
      )
    );
  }
  onMounted(() => window.addEventListener('paste', onWindowPaste));
  onBeforeUnmount(() => window.removeEventListener('paste', onWindowPaste));

  async function shrinkIfNeeded(file: File): Promise<File> {
    if (!file.type.startsWith('image/') || file.size <= IMAGE_SHRINK_BYTES) return file;
    try {
      const blob = await prepareCoverImage(file);
      return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
    } catch (error) {
      if (error instanceof CoverImageError) return file;
      throw error;
    }
  }

  // ===== Odczyt =====
  const notes = ref<string[]>([]);
  const balanceBeforePayment = ref(false);
  async function read() {
    if (!hasSource.value || parseMutation.isPending.value) return;
    try {
      const prepared = await Promise.all(files.value.map(shrinkIfNeeded));
      const parsed = await parseMutation.mutateAsync({
        files: prepared,
        text: text.value,
        expectedPrincipal: props.expectedPrincipal,
      });
      installments.value = parsed.installmentList;
      notes.value = parsed.notes;
      balanceBeforePayment.value = parsed.balanceBeforePayment;
      editingIndex.value = null;
      emit('read', parsed);
    } catch (error) {
      const reason = error as AxiosError<{ message?: string }>;
      const status = reason?.response?.status;
      toast.add({
        severity: status === 400 ? 'warn' : 'error',
        summary:
          status === 503 ? 'Odczyt harmonogramu jest chwilowo niedostępny' : 'Nie udało się odczytać harmonogramu',
        detail: reason?.response?.data?.message ?? reason?.message,
        life: 6000,
      });
    }
  }
  function clear() {
    installments.value = [];
    notes.value = [];
    editingIndex.value = null;
  }

  // ===== Kontrole i brakująca rata =====
  const warnings = computed(() => scheduleWarnings(installments.value, props.expectedPrincipal));
  const missing = computed(() => findMissingInstallment(installments.value));
  function addMissing() {
    if (!missing.value) return;
    installments.value = renumberSchedule([...installments.value, missing.value.installment]);
  }
  defineExpose({ warnings });

  const first = computed(() => installments.value[0]?.paymentDeadline ?? null);
  const last = computed(() => installments.value[installments.value.length - 1]?.paymentDeadline ?? null);

  // ===== Edycja wiersza =====
  const editingIndex = ref<number | null>(null);
  const draft = ref<LoanInstallment | null>(null);
  function startEdit(index: number) {
    editingIndex.value = index;
    const row = installments.value[index];
    draft.value = { ...row, paymentDeadline: row.paymentDeadline ? new Date(row.paymentDeadline) : null };
  }
  function cancelEdit() {
    editingIndex.value = null;
    draft.value = null;
  }
  function saveEdit() {
    if (editingIndex.value === null || !draft.value) return;
    if (!draft.value.paymentDeadline || !(draft.value.installmentAmountToPay > 0)) {
      toast.add({ severity: 'warn', summary: 'Rata musi mieć termin i kwotę', life: 3000 });
      return;
    }
    const next = [...installments.value];
    next[editingIndex.value] = draft.value;
    installments.value = renumberSchedule(next);
    cancelEdit();
  }
  function removeRow(index: number) {
    installments.value = renumberSchedule(installments.value.filter((_, i) => i !== index));
    cancelEdit();
  }

  const money = (value: number | null | undefined) =>
    value === null || value === undefined ? '—' : (UtilsService.formatCurrency(value) ?? '—').replace(/\s?zł$/, '');
  const formatDate = (date: Date | null) => (date ? date.toLocaleDateString('pl-PL') : '—');
  const numberProps = { mode: 'decimal', minFractionDigits: 2, maxFractionDigits: 2, locale: 'pl-PL' } as const;
  const cellInputPt = { pcInputText: { root: { class: 'h-9 w-full text-right text-sm' } } };
  const rowGrid = 'md:grid md:grid-cols-[2.5rem_7.5rem_repeat(4,minmax(0,1fr))_4.5rem] md:items-center md:gap-2.5';
</script>

<template>
  <div class="flex flex-col gap-4">
    <!-- Źródła -->
    <div
      class="flex flex-col gap-3 rounded-xl border-2 border-dashed p-4 transition-colors"
      :class="
        dragging
          ? 'border-primary bg-primary/5'
          : 'border-surface-300 bg-surface-50 dark:border-surface-600 dark:bg-surface-950'
      "
      @dragover.prevent="dragging = true"
      @dragleave.prevent="dragging = false"
      @drop.prevent="onDrop"
    >
      <div class="flex flex-wrap items-center gap-3">
        <i class="pi pi-upload text-xl text-surface-500 dark:text-surface-400" aria-hidden="true" />
        <div class="flex min-w-0 flex-1 flex-col gap-0.5">
          <span class="text-sm font-semibold text-surface-900 dark:text-surface-0">
            Upuść harmonogram z banku albo wklej zrzut (Ctrl+V)
          </span>
          <span class="text-xs text-surface-600 dark:text-surface-400">
            PDF, zdjęcie lub zrzut ekranu (kilka naraz), XLSX, CSV · albo wklej tabelę skopiowaną ze strony banku
          </span>
        </div>
        <Button label="Wybierz pliki" outlined size="small" :disabled="disabled" @click="fileInput?.click()" />
        <input ref="fileInput" type="file" multiple :accept="ACCEPT" class="hidden" @change="onFileChange" />
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <span
          v-for="(file, index) in files"
          :key="`${file.name}-${file.size}-${index}`"
          class="inline-flex max-w-full items-center gap-2 rounded-lg border border-surface-200 bg-surface-0 py-1 pl-2.5 pr-1 text-sm dark:border-surface-700 dark:bg-surface-900"
        >
          <i
            :class="file.type.startsWith('image/') ? 'pi pi-image' : 'pi pi-file'"
            class="text-surface-500"
            aria-hidden="true"
          />
          <span class="min-w-0 truncate text-surface-800 dark:text-surface-100">{{ file.name }}</span>
          <span class="shrink-0 text-xs text-surface-500 dark:text-surface-400">
            {{ Math.max(1, Math.round(file.size / 1024)) }} KB
          </span>
          <Button
            icon="pi pi-times"
            text
            rounded
            size="small"
            severity="secondary"
            :aria-label="`Usuń plik ${file.name}`"
            @click="removeFile(index)"
          />
        </span>
        <Button
          v-if="!showText"
          label="＋ Wklej tekst tabeli"
          text
          size="small"
          :disabled="disabled"
          @click="showText = true"
        />
      </div>

      <Textarea
        v-if="showText"
        v-model="text"
        rows="4"
        auto-resize
        placeholder="Wklej tabelę harmonogramu skopiowaną ze strony banku lub z PDF-a"
        aria-label="Tekst harmonogramu"
        class="w-full text-sm"
      />

      <div class="flex flex-wrap items-center gap-3">
        <Button
          :label="installments.length ? 'Odczytaj ponownie' : 'Odczytaj harmonogram'"
          icon="pi pi-sparkles"
          :loading="parseMutation.isPending.value"
          :disabled="disabled || !hasSource"
          @click="read"
        />
        <span class="text-xs text-surface-600 dark:text-surface-400">
          {{
            parseMutation.isPending.value
              ? 'Odczytuję… zwykle 15–30 s.'
              : 'Odczyt przez AI, ok. 15–30 s. Nic nie zapisuje - najpierw podgląd.'
          }}
        </span>
      </div>
    </div>

    <!-- Podgląd -->
    <div v-if="installments.length" class="flex flex-col gap-3">
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span class="text-sm font-bold text-surface-900 dark:text-surface-0"
          >Odczytano {{ installments.length }} rat</span
        >
        <span class="text-sm text-surface-600 dark:text-surface-400">
          {{ formatDate(first) }} → {{ formatDate(last) }} · saldo po racie<template v-if="balanceBeforePayment">
            (przeliczone - bank podał saldo przed ratą)</template
          >
        </span>
        <span class="flex-1" />
        <Button label="Wyczyść" text size="small" severity="secondary" :disabled="disabled" @click="clear" />
      </div>

      <ul
        v-if="notes.length"
        class="m-0 flex list-none flex-col gap-1 rounded-lg bg-surface-100 p-3 text-sm text-surface-700 dark:bg-surface-800 dark:text-surface-300"
        aria-label="Uwagi z odczytu"
      >
        <li v-for="(note, idx) in notes" :key="idx" class="flex gap-2">
          <i class="pi pi-info-circle mt-0.5" aria-hidden="true" />
          <span>{{ note }}</span>
        </li>
      </ul>

      <div
        v-if="warnings.length"
        role="status"
        class="flex flex-col gap-1.5 rounded-lg border border-amber-300 bg-amber-50 p-3 dark:border-amber-700 dark:bg-amber-950/40"
      >
        <span class="text-sm font-bold text-amber-900 dark:text-amber-200">Do sprawdzenia ({{ warnings.length }})</span>
        <span
          v-for="(warning, idx) in warnings"
          :key="idx"
          class="flex gap-2 text-sm text-surface-800 dark:text-surface-200"
        >
          <i class="pi pi-exclamation-triangle mt-0.5 text-amber-700 dark:text-amber-300" aria-hidden="true" />
          {{ warning }}
        </span>
        <span class="text-xs text-surface-600 dark:text-surface-400">
          Ostrzeżenia nie blokują zapisu. Po zmianie raty kontrole liczą się od nowa - bez AI.
        </span>
      </div>
      <p
        v-else
        role="status"
        class="m-0 rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-800 dark:border-green-800 dark:bg-green-950/40 dark:text-green-300"
      >
        <i class="pi pi-check mr-1" aria-hidden="true" />Kontrole w porządku: kwoty rat, ciągłość salda i terminy.
      </p>

      <div
        class="max-h-[28rem] overflow-auto rounded-xl border border-surface-200 dark:border-surface-700"
        role="table"
        aria-label="Podgląd harmonogramu"
      >
        <div
          role="row"
          class="sticky top-0 z-10 hidden bg-surface-50 px-3 py-2 text-xs font-semibold text-surface-600 dark:bg-surface-800 dark:text-surface-300"
          :class="rowGrid"
        >
          <span role="columnheader">Nr</span>
          <span role="columnheader">Termin</span>
          <span role="columnheader" class="text-right">Rata</span>
          <span role="columnheader" class="text-right">Kapitałowa</span>
          <span role="columnheader" class="text-right">Odsetkowa</span>
          <span role="columnheader" class="text-right">Saldo po racie</span>
          <span role="columnheader"><span class="sr-only">Akcje</span></span>
        </div>
        <template v-for="(row, index) in installments" :key="`${row.installmentNumber}-${index}`">
          <!-- Podpowiedź brakującej raty w luce -->
          <div
            v-if="missing && missing.beforeIndex === index"
            role="row"
            class="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-surface-200 bg-amber-50 px-3 py-2 shadow-[inset_3px_0_0_var(--p-amber-500)] dark:border-surface-700 dark:bg-amber-950/30"
          >
            <span class="text-sm font-semibold text-amber-900 dark:text-amber-200">
              Brak raty z {{ formatDate(missing.installment.paymentDeadline) }}?
            </span>
            <span class="text-xs text-surface-700 dark:text-surface-300">
              <template v-if="missing.fromBalances">
                z sald: kapitał {{ money(missing.installment.principalAmount) }} · odsetki
                {{ money(missing.installment.interestAmount) }} · saldo {{ money(missing.installment.balanceAfter) }}
              </template>
              <template v-else>kwota jak poprzednia rata - uzupełnij po dodaniu</template>
            </span>
            <span class="flex-1" />
            <Button label="Dodaj ratę" size="small" :disabled="disabled" @click="addMissing" />
          </div>

          <!-- Edycja wiersza -->
          <div
            v-if="editingIndex === index && draft"
            role="row"
            class="flex flex-col gap-2 border-t border-surface-200 bg-primary/5 px-3 py-2 dark:border-surface-700"
            :class="rowGrid"
          >
            <span class="text-sm text-surface-500">{{ row.installmentNumber }}</span>
            <DatePicker
              v-model="draft.paymentDeadline"
              date-format="dd.mm.yy"
              aria-label="Termin"
              :pt="{ pcInputText: { root: { class: 'h-9 w-full text-sm' } } }"
            />
            <InputNumber
              v-model="draft.installmentAmountToPay"
              v-bind="numberProps"
              aria-label="Rata"
              :pt="cellInputPt"
            />
            <InputNumber
              v-model="draft.principalAmount"
              v-bind="numberProps"
              aria-label="Kapitałowa"
              :pt="cellInputPt"
            />
            <InputNumber v-model="draft.interestAmount" v-bind="numberProps" aria-label="Odsetkowa" :pt="cellInputPt" />
            <InputNumber
              v-model="draft.balanceAfter"
              v-bind="numberProps"
              aria-label="Saldo po racie"
              :pt="cellInputPt"
            />
            <span class="flex justify-end gap-1">
              <Button icon="pi pi-check" text rounded size="small" aria-label="Zapisz wiersz" @click="saveEdit" />
              <Button
                icon="pi pi-times"
                text
                rounded
                size="small"
                severity="secondary"
                aria-label="Anuluj edycję"
                @click="cancelEdit"
              />
            </span>
          </div>

          <!-- Wiersz -->
          <div
            v-else
            role="row"
            class="flex flex-wrap items-center gap-x-3 gap-y-0.5 border-t border-surface-100 px-3 py-1.5 text-sm tabular-nums first:border-t-0 dark:border-surface-800"
            :class="rowGrid"
          >
            <span role="cell" class="w-6 text-surface-500 dark:text-surface-400 md:w-auto">{{
              row.installmentNumber
            }}</span>
            <span role="cell" class="font-medium text-surface-900 dark:text-surface-0">{{
              formatDate(row.paymentDeadline)
            }}</span>
            <span role="cell" class="ml-auto font-semibold text-surface-900 md:ml-0 md:text-right dark:text-surface-0">
              {{ money(row.installmentAmountToPay) }}<span class="md:hidden"> zł</span>
            </span>
            <span role="cell" class="w-full pl-9 text-xs text-surface-600 md:hidden dark:text-surface-400">
              kapitał {{ money(row.principalAmount) }} · odsetki {{ money(row.interestAmount) }} · saldo
              {{ money(row.balanceAfter) }}
            </span>
            <span role="cell" class="hidden text-right text-surface-800 md:block dark:text-surface-200">
              {{ money(row.principalAmount) }}
            </span>
            <span role="cell" class="hidden text-right text-red-600 md:block dark:text-red-400">
              {{ money(row.interestAmount) }}
            </span>
            <span role="cell" class="hidden text-right text-surface-800 md:block dark:text-surface-200">
              {{ money(row.balanceAfter) }}
            </span>
            <span role="cell" class="ml-auto flex justify-end md:ml-0">
              <Button
                icon="pi pi-pencil"
                text
                rounded
                size="small"
                severity="secondary"
                :disabled="disabled"
                :aria-label="`Edytuj ratę ${row.installmentNumber}`"
                @click="startEdit(index)"
              />
              <Button
                icon="pi pi-trash"
                text
                rounded
                size="small"
                severity="secondary"
                :disabled="disabled"
                :aria-label="`Usuń ratę ${row.installmentNumber}`"
                @click="removeRow(index)"
              />
            </span>
          </div>
        </template>
      </div>
      <span class="text-xs text-surface-600 dark:text-surface-400">
        ✎ poprawia wiersz w miejscu. Raty numerujemy od 1 wg terminu.
      </span>
    </div>
  </div>
</template>
