<script setup lang="ts">
  /**
   * Szybkie dodanie firmy albo banku z formularza („＋ Dodaj firmę / bank „…””): nazwa, opcjonalnie NIP z GUS,
   * adres i kontakt w zwijanej sekcji. Telefon 2, fax, WWW i notatka - tylko w pełnym formularzu (Firmy / Banki).
   * Używane przez `AddFirmDialog` i `AddBankDialog`.
   */
  import { computed, ref } from 'vue';
  import { useToast } from 'primevue/usetoast';
  import type { AxiosError } from 'axios';
  import type { Address } from '@/types/Firm';
  import { useCompanyLookupStore } from '@/stores/companyLookup';
  import { applyCompanyLookupToParty, parsePolishNipInput } from '@/utils/applyCompanyLookupToParty';
  import {
    dialogClass,
    dialogErrorClass,
    dialogHintClass,
    dialogLabelClass,
    dialogPt,
    useDialogPosition,
  } from '@/config/dialogPt';
  import { ptFieldInputText } from '@/config/formFieldPt';

  export interface QuickParty {
    id: number;
    name: string;
    phone: string;
    phone2: string;
    fax: string;
    www: string;
    mail: string;
    otherInfo: string;
    address: Address;
  }

  const visible = defineModel<boolean>('visible', { default: false });
  const props = defineProps<{
    kind: 'firm' | 'bank';
    /** Nazwa wpisana w polu wyboru, wstawiana przy otwarciu okna. */
    defaultName?: string;
  }>();
  const emit = defineEmits<{
    save: [party: QuickParty];
    cancel: [];
  }>();

  const toast = useToast();
  const lookupStore = useCompanyLookupStore();
  const position = useDialogPosition();

  const empty = (): QuickParty => ({
    id: 0,
    name: '',
    phone: '',
    phone2: '',
    fax: '',
    www: '',
    mail: '',
    otherInfo: '',
    address: { id: 0, city: '', street: '', zip: '' },
  });

  const party = ref<QuickParty>(empty());
  const nip = ref('');
  const showDetails = ref(false);
  const submitted = ref(false);

  const texts = computed(() =>
    props.kind === 'bank'
      ? { title: 'Nowy bank', save: 'Dodaj bank', where: 'Banki' }
      : { title: 'Nowa firma', save: 'Dodaj firmę', where: 'Firmy' }
  );

  const nameError = computed(() => submitted.value && !party.value.name.trim());
  const zipError = computed(() => {
    const zip = party.value.address.zip;
    return submitted.value && !!zip && !/^\d{2}-\d{3}$/.test(zip);
  });
  const mailError = computed(() => submitted.value && !!party.value.mail && !party.value.mail.includes('@'));

  function onShow() {
    party.value = empty();
    nip.value = '';
    showDetails.value = false;
    submitted.value = false;
    if (props.defaultName) party.value.name = props.defaultName;
  }

  async function lookup() {
    const parsed = parsePolishNipInput(nip.value);
    if (!parsed) {
      toast.add({ severity: 'warn', summary: 'NIP', detail: 'Podaj poprawny NIP (10 cyfr).', life: 4000 });
      return;
    }
    try {
      applyCompanyLookupToParty(party.value, await lookupStore.lookupByNip(parsed));
      showDetails.value = true;
    } catch (reason) {
      const err = reason as AxiosError<{ message?: string }>;
      toast.add({
        severity: 'error',
        summary: 'Błąd wyszukiwania',
        detail:
          err.response?.data?.message ??
          (err.code === 'ERR_NETWORK' ? 'Brak połączenia z serwerem.' : 'Nie udało się pobrać danych.'),
        life: 5000,
      });
    }
  }

  function save() {
    submitted.value = true;
    if (zipError.value || mailError.value) showDetails.value = true;
    if (nameError.value || zipError.value || mailError.value) return;
    emit('save', { ...party.value, name: party.value.name.trim() });
  }
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    :position="position"
    :draggable="false"
    :class="[dialogClass, 'max-w-lg']"
    :pt="dialogPt"
    @show="onShow"
  >
    <template #header>
      <div class="flex min-w-0 flex-col gap-0.5">
        <h2 class="m-0 text-lg font-bold text-surface-900 dark:text-surface-0">{{ texts.title }}</h2>
        <span class="text-sm text-surface-600 dark:text-surface-400">Po zapisie od razu wybrana w formularzu</span>
      </div>
    </template>

    <div class="flex flex-col gap-1.5">
      <label :class="dialogLabelClass" for="quick-party-name">Nazwa</label>
      <InputText
        id="quick-party-name"
        v-model="party.name"
        autofocus
        maxlength="100"
        :invalid="nameError"
        :pt="ptFieldInputText"
        @keydown.enter="save"
      />
      <small v-if="nameError" :class="dialogErrorClass">Podaj nazwę.</small>
    </div>

    <div class="flex flex-col gap-1.5">
      <label :class="dialogLabelClass" for="quick-party-nip">
        Uzupełnij z GUS <span class="font-normal text-surface-600 dark:text-surface-400">(opcjonalnie)</span>
      </label>
      <div class="flex gap-2">
        <InputText
          id="quick-party-nip"
          v-model="nip"
          placeholder="NIP"
          inputmode="numeric"
          class="min-w-0 flex-1"
          :pt="ptFieldInputText"
          @keydown.enter.prevent="lookup"
        />
        <Button label="Pobierz dane" outlined :loading="lookupStore.loadingLookup" @click="lookup" />
      </div>
    </div>

    <button
      type="button"
      class="flex items-center gap-2 self-start text-sm font-semibold text-surface-900 dark:text-surface-0"
      :aria-expanded="showDetails"
      aria-controls="quick-party-details"
      @click="showDetails = !showDetails"
    >
      <i :class="showDetails ? 'pi pi-chevron-down' : 'pi pi-chevron-right'" class="text-xs" aria-hidden="true" />
      Adres i kontakt <span class="font-normal text-surface-600 dark:text-surface-400">(opcjonalnie)</span>
    </button>
    <div v-show="showDetails" id="quick-party-details" class="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr_1.4fr]">
      <div class="flex min-w-0 flex-col gap-1.5">
        <label :class="dialogLabelClass" for="quick-party-street">Ulica</label>
        <InputText id="quick-party-street" v-model="party.address.street" maxlength="100" :pt="ptFieldInputText" />
      </div>
      <div class="flex min-w-0 flex-col gap-1.5">
        <label :class="dialogLabelClass" for="quick-party-zip">Kod</label>
        <InputText
          id="quick-party-zip"
          v-model="party.address.zip"
          maxlength="6"
          placeholder="00-000"
          :invalid="zipError"
          :pt="ptFieldInputText"
        />
      </div>
      <div class="flex min-w-0 flex-col gap-1.5">
        <label :class="dialogLabelClass" for="quick-party-city">Miasto</label>
        <InputText id="quick-party-city" v-model="party.address.city" maxlength="100" :pt="ptFieldInputText" />
      </div>
      <div class="flex min-w-0 flex-col gap-1.5">
        <label :class="dialogLabelClass" for="quick-party-phone">Telefon</label>
        <InputText id="quick-party-phone" v-model="party.phone" maxlength="30" :pt="ptFieldInputText" />
      </div>
      <div class="flex min-w-0 flex-col gap-1.5 sm:col-span-2">
        <label :class="dialogLabelClass" for="quick-party-mail">E-mail</label>
        <InputText
          id="quick-party-mail"
          v-model="party.mail"
          maxlength="100"
          :invalid="mailError"
          :pt="ptFieldInputText"
        />
      </div>
      <small v-if="zipError" :class="dialogErrorClass" class="sm:col-span-3">Kod pocztowy w formacie 00-000.</small>
      <small v-if="mailError" :class="dialogErrorClass" class="sm:col-span-3">Niepoprawny adres e-mail.</small>
    </div>
    <small :class="dialogHintClass"> Telefon 2, fax, WWW i notatka - w pełnym formularzu ({{ texts.where }}). </small>

    <template #footer>
      <Button label="Anuluj" text severity="secondary" @click="emit('cancel')" />
      <Button :label="texts.save" @click="save" />
    </template>
  </Dialog>
</template>
