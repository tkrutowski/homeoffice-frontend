<script setup lang="ts">
  import { ref, watch, type PropType } from 'vue';
  import OfficeButton from '@/components/OfficeButton.vue';
  import moment from 'moment';
  import { UtilsService } from '@/service/UtilsService.ts';
  import type { Card } from '@/features/finance/cards/types';

  const emit = defineEmits<{
    /** `idCard` = null → płatność z konta; liczba → zapłacono kartą (tylko gdy `allowCard`). */
    (e: 'save', date: Date, amount: number, idCard: number | null): void;
    (e: 'cancel'): void;
  }>();
  const props = defineProps({
    date: {
      type: Date,
      require: false,
      default: '',
    },
    amount: {
      type: Number,
      require: true,
      default: 0,
    },
    isEdit: {
      type: Boolean,
      require: false,
      default: false,
    },
    /** Pokazuje wybór „Zapłacono kartą kredytową” (raty kredytu i opłat przy oznaczaniu jako zapłacone). */
    allowCard: {
      type: Boolean,
      required: false,
      default: false,
    },
    cards: {
      type: Array as PropType<Card[]>,
      required: false,
      default: () => [],
    },
    cardsLoading: {
      type: Boolean,
      required: false,
      default: false,
    },
    /** Czego dotyczy wpłata (np. nazwa kredytu / opłaty i termin raty) - pod tytułem okna. */
    subtitle: {
      type: String,
      required: false,
      default: '',
    },
  });
  const newDate = ref<Date>(props.date);
  const newAmount = ref<number>(props.amount);
  const newCardId = ref<number | null>(null);
  const submitted = ref(false);

  // Każde otwarcie okna zaczyna od płatności z konta.
  const onShow = () => {
    newCardId.value = null;
    submitted.value = false;
  };

  watch(
    () => props.amount,
    newValue => {
      newAmount.value = newValue;
    },
    { immediate: true }
  );

  watch(
    () => props.date,
    newValue => {
      newDate.value = moment(newValue).toDate();
    },
    { immediate: true }
  );

  const isValid = () => {
    return newAmount.value > 0 && !!newDate.value;
  };
  const showErrorAmount = () => {
    return submitted.value && !(newAmount.value > 0);
  };
  const showErrorDate = () => {
    return submitted.value && !newDate.value;
  };
  const submit = () => {
    submitted.value = true;
    if (isValid()) {
      emit('save', newDate.value, newAmount.value, props.allowCard ? newCardId.value : null);
      submitted.value = false;
    }
  };
  const cancel = () => {
    emit('cancel');
  };
</script>

<template>
  <Dialog modal class="p-fluid min-w-50vw" close-on-escape @abort="cancel" @show="onShow">
    <template #header>
      <div class="flex flex-col gap-0.5">
        <h3 class="m-0">
          {{ $props.isEdit ? 'Edytuj wpłatę' : 'Dodaj wpłatę' }}
        </h3>
        <span v-if="subtitle" class="text-sm text-surface-600 dark:text-surface-400">{{ subtitle }}</span>
      </div>
    </template>
    <!-- DATE -->
    <div class="flex flex-col mb-3">
      <label class="mb-0" for="name">Data płatności:</label>
      <DatePicker v-model="newDate" show-icon date-format="yy-mm-dd" :invalid="showErrorDate()" />
      <small class="p-error">{{ showErrorDate() ? 'Data płatności jest wymagana.' : ' ' }}</small>
    </div>

    <!-- AMOUNT -->
    <div class="flex flex-col mb-1">
      <label class="mb-0" for="amount">Kwota:</label>
      <InputNumber
        id="amount"
        v-model="newAmount"
        :class="{ 'p-invalid': showErrorAmount() }"
        required="true"
        :min-fraction-digits="0"
        :max-fraction-digits="2"
        mode="currency"
        currency="PLN"
        locale="pl-PL"
        @focus="UtilsService.selectText"
      />
      <small class="p-error">{{ showErrorAmount() ? 'Pole jest wymagane.' : ' ' }}</small>
    </div>

    <!-- CARD (tylko gdy allowCard) -->
    <div v-if="allowCard" class="flex flex-col mb-1">
      <label class="mb-0" for="card">Zapłacono kartą kredytową:</label>
      <Select
        id="card"
        v-model="newCardId"
        :options="cards"
        option-label="name"
        option-value="id"
        placeholder="Nie - płatność z konta"
        :loading="cardsLoading"
        show-clear
      />
      <small v-if="newCardId" class="text-surface-600 dark:text-surface-400">
        Na karcie powstanie zakup do spłaty. Wydatek zostanie zaksięgowany dopiero przy spłacie karty.
      </small>
    </div>
    <template #footer>
      <div class="flex flex-row justify-content-end gap-2">
        <OfficeButton text="Anuluj" btn-type="office-regular" @click="cancel" />
        <OfficeButton text="Zapisz" btn-type="office-save" @click="submit" />
      </div>
    </template>
  </Dialog>
</template>
