<script setup lang="ts">
  /**
   * Nowa kategoria transakcji: rodzaj Wydatek / Przychód, nazwa, ikona i kolor (podręczne kolory + pełna paleta)
   * z podglądem pigułki. `defaultType` ustawia rodzaj przy otwarciu (np. wybrany w oknie transakcji).
   */
  import { computed, ref, watch } from 'vue';
  import IconGridPicker from '@/components/share/IconGridPicker.vue';
  import ColorGridPicker from '@/components/share/ColorGridPicker.vue';
  import { TRANSACTION_CATEGORY_COLORS, TRANSACTION_CATEGORY_DEFAULT_COLOR } from '@/config/transactionCategoryColors';
  import { dialogClass, dialogErrorClass, dialogLabelClass, dialogPt, useDialogPosition } from '@/config/dialogPt';
  import { ptFieldInputText } from '@/config/formFieldPt';
  import { UtilsService } from '@/service/UtilsService';
  import type {
    TransactionCategoryCreatePayload,
    TransactionCategoryType,
  } from '@/features/finance/transactions/types';

  const visible = defineModel<boolean>('visible', { default: false });
  const props = defineProps<{ defaultType?: TransactionCategoryType }>();

  const emit = defineEmits<{
    save: [payload: TransactionCategoryCreatePayload];
    cancel: [];
  }>();

  /** Podręczne kolory - środkowy odcień z każdej trójki palety. */
  const QUICK_COLORS = TRANSACTION_CATEGORY_COLORS.filter((_, i) => i % 3 === 1);

  const position = useDialogPosition();
  const name = ref('');
  const icon = ref('');
  const color = ref(TRANSACTION_CATEGORY_DEFAULT_COLOR);
  const type = ref<TransactionCategoryType>('EXPENSE');
  const submitted = ref(false);

  const normalizedColor = computed(() => UtilsService.normalizeHexColor(color.value));
  const iconClass = computed(() => UtilsService.toPrimeIconClass(icon.value));
  const nameError = computed(() => submitted.value && !name.value.trim());
  const iconError = computed(() => submitted.value && !icon.value);

  function resetForm() {
    name.value = '';
    icon.value = '';
    color.value = TRANSACTION_CATEGORY_DEFAULT_COLOR;
    type.value = 'EXPENSE';
    submitted.value = false;
  }

  watch(visible, v => {
    if (!v) resetForm();
    else if (props.defaultType) type.value = props.defaultType;
  });

  function save() {
    submitted.value = true;
    if (nameError.value || iconError.value || !normalizedColor.value) return;
    emit('save', { name: name.value.trim(), type: type.value, icon: icon.value, color: normalizedColor.value });
    resetForm();
  }

  function cancel() {
    emit('cancel');
    resetForm();
  }

  const flowClass = (value: TransactionCategoryType) =>
    type.value === value
      ? 'bg-surface-0 font-semibold shadow-sm dark:bg-surface-950 ' +
        (value === 'EXPENSE' ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400')
      : 'text-surface-700 dark:text-surface-300';
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    header="Nowa kategoria"
    :position="position"
    :draggable="false"
    :class="[dialogClass, 'max-w-md']"
    :pt="dialogPt"
    @hide="resetForm"
  >
    <div
      role="radiogroup"
      aria-label="Rodzaj"
      class="grid grid-cols-2 rounded-xl bg-surface-100 p-0.5 dark:bg-surface-800"
    >
      <button
        type="button"
        role="radio"
        :aria-checked="type === 'EXPENSE'"
        class="rounded-lg py-2 text-sm transition-colors"
        :class="flowClass('EXPENSE')"
        @click="type = 'EXPENSE'"
      >
        − Wydatek
      </button>
      <button
        type="button"
        role="radio"
        :aria-checked="type === 'INCOME'"
        class="rounded-lg py-2 text-sm transition-colors"
        :class="flowClass('INCOME')"
        @click="type = 'INCOME'"
      >
        + Przychód
      </button>
    </div>

    <div class="flex flex-col gap-1.5">
      <label :class="dialogLabelClass" for="new-category-name">Nazwa</label>
      <InputText
        id="new-category-name"
        v-model="name"
        autofocus
        :invalid="nameError"
        class="w-full"
        :pt="ptFieldInputText"
        @keydown.enter="save"
      />
      <small v-if="nameError" :class="dialogErrorClass">Podaj nazwę kategorii.</small>
    </div>

    <div class="flex flex-col gap-1.5">
      <span :class="dialogLabelClass">Ikona i kolor</span>
      <div class="flex flex-wrap items-center gap-3">
        <IconGridPicker v-model="icon" :invalid="iconError" class="w-24" />
        <div class="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Kolor">
          <button
            v-for="c in QUICK_COLORS"
            :key="c"
            type="button"
            role="radio"
            :aria-checked="normalizedColor === c"
            :aria-label="`Kolor ${c}`"
            class="h-6 w-6 rounded-full"
            :class="
              normalizedColor === c
                ? 'outline-2 outline-offset-2 outline-surface-900 dark:outline-surface-0'
                : 'hover:scale-110'
            "
            :style="{ backgroundColor: c }"
            @click="color = c"
          />
          <ColorGridPicker v-model="color" class="w-20" />
        </div>
      </div>
      <small v-if="iconError" :class="dialogErrorClass">Wybierz ikonę.</small>
    </div>

    <div
      class="flex items-center gap-2.5 rounded-xl bg-surface-100 px-3 py-2.5 text-sm text-surface-700 dark:bg-surface-800 dark:text-surface-300"
    >
      Podgląd:
      <span
        class="inline-flex items-center gap-1.5 rounded-full border border-surface-300 bg-surface-0 px-2.5 py-1 dark:border-surface-600 dark:bg-surface-950"
      >
        <span
          aria-hidden="true"
          class="inline-flex h-5 w-5 items-center justify-center rounded-full text-[0.65rem] text-white"
          :style="{ backgroundColor: normalizedColor ?? TRANSACTION_CATEGORY_DEFAULT_COLOR }"
        >
          <i v-if="iconClass" :class="iconClass" />
        </span>
        {{ name.trim() || 'Nazwa kategorii' }}
      </span>
    </div>

    <template #footer>
      <Button label="Anuluj" text severity="secondary" @click="cancel" />
      <Button label="Dodaj kategorię" @click="save" />
    </template>
  </Dialog>
</template>
