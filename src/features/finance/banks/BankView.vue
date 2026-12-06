<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import { useRoute, useRouter } from 'vue-router';
  import { useToast } from 'primevue/usetoast';
  import type { AxiosError } from 'axios';
  import TheMenuFinance from '@/features/finance/_shared/TheMenuFinance.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import ConfirmationDialog from '@/components/ConfirmationDialog.vue';
  import NipGusLookupPanel from '@/components/share/NipGusLookupPanel.vue';
  import { ptFieldInputText, ptTextareaField } from '@/config/formFieldPt';
  import type { CompanyLookupResult } from '@/types/CompanyLookup';
  import { applyCompanyLookupToParty } from '@/utils/applyCompanyLookupToParty';
  import type { Bank } from '@/features/finance/banks/types';
  import { useBankQuery } from '@/features/finance/banks/queries/useBanksQueries';
  import {
    useCreateBankMutation,
    useDeleteBankMutation,
    useUpdateBankMutation,
  } from '@/features/finance/banks/queries/useBanksMutations';
  import { cloneBank } from '@/features/finance/_shared/cloneEntities';
  import { useBankUsage } from '@/features/finance/banks/useBankUsage';
  import { escapeHtml } from '@/features/finance/purchases/usePurchaseLookup';

  /**
   * Formularz banku (nowy / edycja): uzupełnienie z rejestru GUS po NIP (`NipGusLookupPanel`), nazwa, kontakt, adres,
   * dodatkowe informacje. W edycji z prawej (telefon: pod polami) „Używany w” - aktywne karty (link do formularza karty)
   * i niespłacone kredyty (link do harmonogramu), nieaktywne / spłacone tylko jako liczba; „Usuń bank” zablokowane,
   * gdy bank ma jakąkolwiek kartę albo kredyt. Telefon: meta
   * `mobileFormPage`.
   */
  const route = useRoute();
  const router = useRouter();
  const toast = useToast();
  const createBankMutation = useCreateBankMutation();
  const updateBankMutation = useUpdateBankMutation();
  const deleteBankMutation = useDeleteBankMutation();
  const { usageOf, isUsed, loading: usageLoading } = useBankUsage();

  const bank = ref<Bank>({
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

  const isEdit = computed(() => route.params.isEdit === 'true');
  const bankId = computed(() => Number(route.params.bankId as string));
  const title = computed(() => (isEdit.value ? 'Edycja banku' : 'Nowy bank'));
  const bankQuery = useBankQuery(bankId, isEdit);
  // `immediate`: bank bywa już w cache (wejście z listy).
  watch(
    () => bankQuery.data.value,
    data => data && (bank.value = cloneBank(data)),
    { immediate: true }
  );

  const usage = computed(() => usageOf(bankId.value));
  const used = computed(() => isEdit.value && isUsed(bankId.value));

  function onCompanyLookupFilled(result: CompanyLookupResult) {
    applyCompanyLookupToParty(bank.value, result);
  }

  // ===== Walidacja i zapis =====
  const submitted = ref(false);
  const errors = computed(() => {
    const zip = bank.value.address.zip;
    return {
      name: bank.value.name.trim().length === 0,
      zip: !!zip && !/^\d{2}-\d{3}$/.test(zip),
      mail: bank.value.mail.length > 0 && !bank.value.mail.includes('@'),
    };
  });
  const showError = (key: keyof typeof errors.value) => submitted.value && errors.value[key];
  const saving = ref(false);
  const busy = computed(() => saving.value || (isEdit.value && bankQuery.isPending.value));

  function goBack() {
    if (window.history.state?.back) router.back();
    else void router.push({ name: 'Banks' });
  }

  async function save() {
    submitted.value = true;
    if (Object.values(errors.value).some(Boolean)) {
      toast.add({ severity: 'error', summary: 'Popraw zaznaczone pola', life: 3000 });
      return;
    }
    saving.value = true;
    const name = bank.value.name;
    try {
      if (isEdit.value) await updateBankMutation.mutateAsync(bank.value);
      else await createBankMutation.mutateAsync(bank.value);
      toast.add({
        severity: 'success',
        summary: isEdit.value ? 'Zapisano zmiany' : 'Dodano bank',
        detail: name,
        life: 3000,
      });
      goBack();
    } catch (error) {
      const reason = error as AxiosError<{ message?: string }>;
      toast.add({
        severity: 'error',
        summary: 'Błąd podczas zapisywania banku',
        detail: reason.response?.data?.message ?? reason.message,
        life: 5000,
      });
    } finally {
      saving.value = false;
    }
  }

  // ===== Usuń =====
  const showDelete = ref(false);
  const deleteMessage = computed(() => `<b>${escapeHtml(bank.value.name)}</b> zniknie z listy banków.`);
  async function confirmDelete() {
    showDelete.value = false;
    try {
      await deleteBankMutation.mutateAsync(bank.value.id);
      toast.add({ severity: 'success', summary: 'Usunięto bank', detail: bank.value.name, life: 3000 });
      void router.push({ name: 'Banks' });
    } catch (error) {
      const reason = error as AxiosError<{ message?: string }>;
      toast.add({
        severity: reason.response?.status === 423 ? 'warn' : 'error',
        summary: reason.response?.status === 423 ? 'Nie można usunąć' : 'Błąd',
        detail: reason.response?.data?.message ?? reason.message,
        life: 5000,
      });
    }
  }

  const labelClass = 'text-sm font-semibold text-surface-800 dark:text-surface-100';
  const errorTextClass = 'text-sm text-red-600 dark:text-red-400';
  const sectionClass =
    'flex flex-col gap-4 rounded-2xl border border-surface-200 bg-surface-0 p-4 md:p-5 dark:border-surface-700 dark:bg-surface-900';
</script>

<template>
  <ConfirmationDialog
    v-model:visible="showDelete"
    title="Usunąć bank?"
    :msg="deleteMessage"
    label="Usuń"
    @save="confirmDelete"
    @cancel="showDelete = false"
  />

  <MainPageShell>
    <template #top>
      <TheMenuFinance />
      <header
        class="flex h-14 items-center gap-1 border-b border-surface-200 bg-surface-0 px-1 md:hidden dark:border-surface-700 dark:bg-surface-900"
      >
        <Button icon="pi pi-arrow-left" text rounded severity="secondary" aria-label="Wstecz" @click="goBack" />
        <span class="min-w-0 flex-1 truncate text-base font-semibold text-surface-900 dark:text-surface-0">
          {{ title }}
        </span>
      </header>
    </template>

    <form
      class="mx-auto grid w-full max-w-6xl grid-cols-1 gap-5 px-4 py-5 md:px-6 md:py-6"
      :class="isEdit ? 'lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start' : 'max-w-180!'"
      novalidate
      @submit.prevent="save"
    >
      <div class="flex min-w-0 flex-col gap-4">
        <div class="hidden flex-col gap-3 md:flex">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 self-start text-sm font-medium text-surface-600 hover:text-primary dark:text-surface-400"
            @click="goBack"
          >
            <i class="pi pi-arrow-left text-xs" aria-hidden="true" />
            Wstecz
          </button>
          <h1 class="m-0 text-2xl font-bold tracking-tight text-surface-900 dark:text-surface-0">{{ title }}</h1>
        </div>

        <NipGusLookupPanel @filled="onCompanyLookupFilled" />

        <section :class="sectionClass">
          <div class="flex flex-col gap-1.5">
            <label :class="labelClass" for="bank-name">Nazwa banku</label>
            <InputText
              id="bank-name"
              v-model="bank.name"
              :invalid="showError('name')"
              :pt="ptFieldInputText"
              class="h-11"
            />
            <small v-if="showError('name')" :class="errorTextClass">Podaj nazwę banku.</small>
          </div>
        </section>

        <section :class="sectionClass" aria-labelledby="bank-contact">
          <h2 id="bank-contact" class="m-0 text-[15px] font-bold text-surface-900 dark:text-surface-0">Kontakt</h2>
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="bank-phone">Telefon</label>
              <InputText id="bank-phone" v-model="bank.phone" type="tel" :pt="ptFieldInputText" class="h-11" />
            </div>
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="bank-phone2">Telefon 2</label>
              <InputText id="bank-phone2" v-model="bank.phone2" type="tel" :pt="ptFieldInputText" class="h-11" />
            </div>
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="bank-mail">E-mail</label>
              <InputText
                id="bank-mail"
                v-model="bank.mail"
                type="email"
                :invalid="showError('mail')"
                :pt="ptFieldInputText"
                class="h-11"
              />
              <small v-if="showError('mail')" :class="errorTextClass">Niepoprawny adres e-mail.</small>
            </div>
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="bank-www">WWW</label>
              <InputText id="bank-www" v-model="bank.www" :pt="ptFieldInputText" class="h-11" />
            </div>
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="bank-fax">Fax</label>
              <InputText id="bank-fax" v-model="bank.fax" type="tel" :pt="ptFieldInputText" class="h-11" />
            </div>
          </div>
        </section>

        <section :class="sectionClass" aria-labelledby="bank-address">
          <h2 id="bank-address" class="m-0 text-[15px] font-bold text-surface-900 dark:text-surface-0">Adres</h2>
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,2fr)_7.5rem_minmax(0,1.5fr)]">
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="bank-street">Ulica</label>
              <InputText id="bank-street" v-model="bank.address.street" :pt="ptFieldInputText" class="h-11" />
            </div>
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="bank-zip">Kod</label>
              <InputText
                id="bank-zip"
                v-model="bank.address.zip"
                placeholder="00-000"
                :invalid="showError('zip')"
                :pt="ptFieldInputText"
                class="h-11"
              />
            </div>
            <div class="flex flex-col gap-1.5">
              <label :class="labelClass" for="bank-city">Miasto</label>
              <InputText id="bank-city" v-model="bank.address.city" :pt="ptFieldInputText" class="h-11" />
            </div>
          </div>
          <small v-if="showError('zip')" :class="errorTextClass">Kod pocztowy w formacie 00-000.</small>
          <details :open="!!bank.otherInfo" class="group">
            <summary
              class="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-surface-800 dark:text-surface-100"
            >
              Dodatkowe informacje
              <i class="pi pi-chevron-down text-xs transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <Textarea
              v-model="bank.otherInfo"
              rows="3"
              auto-resize
              :pt="ptTextareaField"
              class="mt-2"
              aria-label="Dodatkowe informacje"
            />
          </details>
        </section>
      </div>

      <!-- Używany w (edycja) -->
      <aside
        v-if="isEdit"
        aria-labelledby="bank-usage-title"
        class="flex flex-col gap-3 rounded-2xl border border-surface-200 bg-surface-0 p-4 lg:sticky lg:top-4 lg:mt-[4.75rem] dark:border-surface-700 dark:bg-surface-900"
      >
        <h2 id="bank-usage-title" class="m-0 text-[15px] font-bold text-surface-900 dark:text-surface-0">Używany w</h2>
        <div v-if="usageLoading" class="flex flex-col gap-2">
          <Skeleton v-for="n in 4" :key="n" height="1.2rem" />
        </div>
        <template v-else>
          <p v-if="!used" class="m-0 text-sm text-surface-600 dark:text-surface-400">
            Bank nie ma kart ani kredytów - można go usunąć.
          </p>
          <div v-if="usage.cards.length" class="flex flex-col gap-1">
            <span class="text-xs font-bold uppercase tracking-wide text-surface-600 dark:text-surface-400">
              Aktywne karty ({{ usage.cards.length }})
            </span>
            <router-link
              v-for="card in usage.cards"
              :key="card.id"
              :to="{ name: 'Card', params: { isEdit: 'true', cardId: card.id } }"
              class="flex items-center justify-between gap-3 py-1 text-sm text-surface-900 hover:text-primary dark:text-surface-0"
            >
              <span class="truncate">{{ card.name }}</span>
            </router-link>
          </div>
          <div
            v-if="usage.cards.length && usage.loans.length"
            class="h-px bg-surface-200 dark:bg-surface-700"
            aria-hidden="true"
          />
          <div v-if="usage.loans.length" class="flex flex-col gap-1">
            <span class="text-xs font-bold uppercase tracking-wide text-surface-600 dark:text-surface-400">
              Niespłacone kredyty ({{ usage.loans.length }})
            </span>
            <router-link
              v-for="loan in usage.loans"
              :key="loan.id"
              :to="{ name: 'PaymentLoan', params: { id: loan.id } }"
              class="flex items-center justify-between gap-3 py-1 text-sm text-surface-900 hover:text-primary dark:text-surface-0"
            >
              <span class="truncate">{{ loan.name }}</span>
            </router-link>
          </div>
          <p
            v-if="used && !usage.cards.length && !usage.loans.length"
            class="m-0 text-sm text-surface-600 dark:text-surface-400"
          >
            Brak aktywnych kart i niespłaconych kredytów.
          </p>
          <p v-if="usage.hiddenCount > 0" class="m-0 text-xs text-surface-600 dark:text-surface-400">
            Ukryte: nieaktywne karty i spłacone kredyty ({{ usage.hiddenCount }}).
          </p>
          <p
            v-if="used"
            class="m-0 rounded-lg bg-surface-50 px-3 py-2 text-xs text-surface-600 dark:bg-surface-800 dark:text-surface-400"
          >
            Bank z kartami albo kredytami (także nieaktywnymi i spłaconymi) nie może zostać usunięty.
          </p>
        </template>
      </aside>
    </form>

    <template #bottom>
      <div class="border-t border-surface-200 bg-surface-0 px-4 py-3 dark:border-surface-700 dark:bg-surface-900">
        <div class="mx-auto flex max-w-6xl items-center gap-2">
          <Button
            v-if="isEdit"
            label="Usuń bank"
            severity="danger"
            text
            :disabled="used || usageLoading"
            :title="used ? 'Bank jest używany w kartach albo kredytach' : undefined"
            @click="showDelete = true"
          />
          <span class="flex-1" />
          <Button label="Anuluj" text severity="secondary" class="hidden md:inline-flex" @click="goBack" />
          <Button
            :label="isEdit ? 'Zapisz zmiany' : 'Zapisz bank'"
            :loading="saving"
            :disabled="busy && !saving"
            class="h-11 flex-1 md:h-auto md:flex-none"
            @click="save"
          />
        </div>
      </div>
    </template>
  </MainPageShell>
</template>
