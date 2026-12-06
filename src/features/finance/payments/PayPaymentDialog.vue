<script setup lang="ts">
  /**
   * Okno wpłaty raty (kredyt / opłata): kwota i data obok siebie (skróty Dziś / Wczoraj / W terminie),
   * przy `allowCard` „Skąd zapłacono” jako kafelki - z konta albo karta kredytowa (powstaje zakup do spłaty).
   */
  import { computed, ref, watch } from 'vue';
  import moment from 'moment';
  import { UtilsService } from '@/service/UtilsService';
  import type { Card } from '@/features/finance/cards/types';
  import { cardLast4 } from '@/features/finance/cards/cardDisplay';
  import {
    dialogClass,
    dialogErrorClass,
    dialogHintClass,
    dialogLabelClass,
    dialogPt,
    useDialogPosition,
  } from '@/config/dialogPt';
  import { ptDatePickerField } from '@/config/formFieldPt';

  const visible = defineModel<boolean>('visible', { default: false });

  const props = withDefaults(
    defineProps<{
      date?: Date | null;
      amount?: number;
      isEdit?: boolean;
      /** Pokazuje „Skąd zapłacono” (raty kredytu i opłat przy oznaczaniu jako zapłacone). */
      allowCard?: boolean;
      cards?: Card[];
      cardsLoading?: boolean;
      /** Czego dotyczy wpłata (np. nazwa kredytu / opłaty i termin raty) - pod tytułem okna. */
      subtitle?: string;
      /** Termin raty - skrót „W terminie”. */
      deadline?: Date | null;
    }>(),
    {
      date: null,
      amount: 0,
      isEdit: false,
      allowCard: false,
      cards: () => [],
      cardsLoading: false,
      subtitle: '',
      deadline: null,
    }
  );

  const emit = defineEmits<{
    /** `idCard` = null → płatność z konta; liczba → zapłacono kartą (tylko gdy `allowCard`). */
    (e: 'save', date: Date, amount: number, idCard: number | null): void;
    (e: 'cancel'): void;
  }>();

  const position = useDialogPosition();
  const newDate = ref<Date | null>(null);
  const newAmount = ref<number | null>(props.amount);
  const newCardId = ref<number | null>(null);
  const submitted = ref(false);

  watch(
    () => props.amount,
    value => (newAmount.value = value),
    { immediate: true }
  );
  watch(
    () => props.date,
    value => (newDate.value = value ? moment(value).toDate() : new Date()),
    { immediate: true }
  );

  // Każde otwarcie okna zaczyna od płatności z konta.
  function onShow() {
    newCardId.value = null;
    submitted.value = false;
  }

  const day = (offset: number) => moment().startOf('day').add(offset, 'day').toDate();
  const sameDay = (a: Date | null, b: Date | null) => !!a && !!b && moment(a).isSame(b, 'day');
  const shortcuts = computed(() => {
    const list = [
      { label: 'Dziś', date: day(0) },
      { label: 'Wczoraj', date: day(-1) },
    ];
    if (props.deadline && !list.some(s => sameDay(s.date, props.deadline))) {
      list.push({ label: 'W terminie', date: props.deadline });
    }
    return list;
  });

  const amountError = computed(() => submitted.value && !((newAmount.value ?? 0) > 0));
  const dateError = computed(() => submitted.value && !newDate.value);

  function submit() {
    submitted.value = true;
    if (amountError.value || dateError.value || !newDate.value) return;
    emit('save', newDate.value, newAmount.value ?? 0, props.allowCard ? newCardId.value : null);
    submitted.value = false;
  }

  const tileClass = (active: boolean) =>
    active
      ? 'border-2 border-primary bg-primary-50 font-semibold text-surface-900 dark:bg-primary-950/40 dark:text-surface-0'
      : 'border border-surface-300 bg-surface-0 text-surface-700 hover:border-surface-400 dark:border-surface-600 dark:bg-surface-900 dark:text-surface-300';
  const chipClass = (active: boolean) =>
    active
      ? 'border-primary bg-primary-50 font-semibold text-primary-800 dark:bg-primary-950/40 dark:text-primary-300'
      : 'border-surface-300 text-surface-700 hover:bg-surface-100 dark:border-surface-600 dark:text-surface-300 dark:hover:bg-surface-800';
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    :position="position"
    :draggable="false"
    :class="[dialogClass, 'max-w-md']"
    :pt="dialogPt"
    @show="onShow"
  >
    <template #header>
      <div class="flex min-w-0 flex-col gap-0.5">
        <h2 class="m-0 text-lg font-bold text-surface-900 dark:text-surface-0">
          {{ isEdit ? 'Edytuj wpłatę' : 'Dodaj wpłatę' }}
        </h2>
        <span v-if="subtitle" class="text-sm text-surface-600 dark:text-surface-400">{{ subtitle }}</span>
      </div>
    </template>

    <div class="grid grid-cols-2 gap-3">
      <div class="flex min-w-0 flex-col gap-1.5">
        <label :class="dialogLabelClass" for="pay-amount">Kwota</label>
        <InputNumber
          v-model="newAmount"
          input-id="pay-amount"
          mode="currency"
          currency="PLN"
          locale="pl-PL"
          :min="0"
          :invalid="amountError"
          fluid
          :pt="{ pcInputText: { root: { class: 'h-12 text-lg font-bold' } } }"
          @focus="UtilsService.selectText"
        />
        <small v-if="amountError" :class="dialogErrorClass">Podaj kwotę większą od zera.</small>
      </div>
      <div class="flex min-w-0 flex-col gap-1.5">
        <label :class="dialogLabelClass" for="pay-date">Data płatności</label>
        <DatePicker
          v-model="newDate"
          input-id="pay-date"
          show-icon
          icon-display="input"
          date-format="dd.mm.yy"
          :invalid="dateError"
          fluid
          :pt="{ ...ptDatePickerField, pcInputText: { root: { class: 'h-12 w-full' } } }"
        />
        <small v-if="dateError" :class="dialogErrorClass">Data płatności jest wymagana.</small>
      </div>
    </div>
    <div class="-mt-2 flex flex-wrap justify-end gap-1.5">
      <button
        v-for="s in shortcuts"
        :key="s.label"
        type="button"
        class="rounded-full border px-2.5 py-0.5 text-xs transition-colors"
        :class="chipClass(sameDay(newDate, s.date))"
        @click="newDate = s.date"
      >
        {{ s.label }}
      </button>
    </div>

    <div v-if="allowCard" class="flex flex-col gap-1.5">
      <span id="pay-source-label" :class="dialogLabelClass">Skąd zapłacono</span>
      <div role="radiogroup" aria-labelledby="pay-source-label" class="flex flex-col gap-1.5">
        <button
          type="button"
          role="radio"
          :aria-checked="newCardId === null"
          class="flex items-center rounded-xl px-3 py-2.5 text-left text-sm transition-colors"
          :class="tileClass(newCardId === null)"
          @click="newCardId = null"
        >
          Z konta
        </button>
        <template v-if="cardsLoading">
          <Skeleton height="2.75rem" border-radius="0.75rem" />
        </template>
        <button
          v-for="card in cards"
          :key="card.id"
          type="button"
          role="radio"
          :aria-checked="newCardId === card.id"
          class="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-sm transition-colors"
          :class="tileClass(newCardId === card.id)"
          @click="newCardId = card.id"
        >
          <span class="truncate">Kartą: {{ card.name }}</span>
          <span v-if="card.cardNumber" class="shrink-0 text-xs text-surface-600 dark:text-surface-400">
            •• {{ cardLast4(card.cardNumber) }}
          </span>
        </button>
      </div>
      <small :class="dialogHintClass">
        {{
          newCardId
            ? 'Na karcie powstanie zakup do spłaty. Wydatek zostanie zaksięgowany dopiero przy spłacie karty.'
            : 'Kartą: powstanie zakup do spłaty, wydatek w dniu spłaty karty.'
        }}
      </small>
    </div>

    <template #footer>
      <Button label="Anuluj" text severity="secondary" @click="emit('cancel')" />
      <Button :label="isEdit ? 'Zapisz zmiany' : 'Zapisz wpłatę'" @click="submit" />
    </template>
  </Dialog>
</template>
