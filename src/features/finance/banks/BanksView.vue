<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useRouter } from 'vue-router';
  import type { MenuItem } from 'primevue/menuitem';
  import Menu from 'primevue/menu';
  import { useToast } from 'primevue/usetoast';
  import type { AxiosError } from 'axios';
  import TheMenuFinance from '@/features/finance/_shared/TheMenuFinance.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import ConfirmationDialog from '@/components/ConfirmationDialog.vue';
  import { useBanksListQuery } from '@/features/finance/banks/queries/useBanksQueries';
  import { useDeleteBankMutation } from '@/features/finance/banks/queries/useBanksMutations';
  import type { Bank } from '@/features/finance/banks/types';
  import { useBankUsage } from '@/features/finance/banks/useBankUsage';
  import { escapeHtml } from '@/features/finance/purchases/usePurchaseLookup';

  /**
   * Banki jako kafelki (telefon: jedna kolumna): nazwa, miasto i kontakt, „W czym używany” - aktywne karty i niespłacone
   * kredyty po jednej linijce, nadmiar w podpowiedzi (`title`). Bank bez aktywnego użycia wyszarzony: „można usunąć”
   * albo - gdy ma nieaktywne karty / spłacone kredyty - „tylko nieaktywne karty i spłacone kredyty”. „⋮”: edytuj, usuń
   * (zablokowane, gdy bank ma jakąkolwiek kartę albo kredyt; backend i tak zwraca 423).
   */
  const router = useRouter();
  const toast = useToast();
  const banksQuery = useBanksListQuery();
  const deleteBankMutation = useDeleteBankMutation();
  const { usageOf, isActive, isUsed, loading: usageLoading } = useBankUsage();

  const search = ref('');
  const banks = computed(() => {
    const q = search.value.trim().toLowerCase();
    return [...(banksQuery.data.value ?? [])]
      .filter(bank => !q || `${bank.name} ${bank.address?.city ?? ''}`.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, 'pl'));
  });
  const loading = computed(() => banksQuery.isPending.value);

  const names = (list: { name: string }[]) => list.map(item => item.name).join(', ');
  const place = (bank: Bank) => [bank.address?.city, bank.address?.street].filter(Boolean).join(', ');
  const contact = (bank: Bank) => [bank.phone, bank.www].filter(Boolean).join(' · ');

  // ===== Usuń =====
  const toDelete = ref<Bank | null>(null);
  const deleteMessage = computed(() =>
    toDelete.value ? `<b>${escapeHtml(toDelete.value.name)}</b> zniknie z listy banków.` : ''
  );
  async function confirmDelete() {
    const bank = toDelete.value;
    toDelete.value = null;
    if (!bank) return;
    try {
      await deleteBankMutation.mutateAsync(bank.id);
      toast.add({ severity: 'success', summary: 'Usunięto bank', detail: bank.name, life: 3000 });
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

  const menu = ref<InstanceType<typeof Menu> | null>(null);
  const menuBank = ref<Bank | null>(null);
  const menuModel = computed<MenuItem[]>(() => {
    const bank = menuBank.value;
    if (!bank) return [];
    const used = isUsed(bank.id);
    return [
      {
        label: 'Edytuj',
        icon: 'pi pi-pencil',
        command: () => void router.push({ name: 'Bank', params: { isEdit: 'true', bankId: bank.id } }),
      },
      {
        label: used ? 'Usuń (bank jest używany)' : 'Usuń',
        icon: 'pi pi-trash',
        disabled: used || usageLoading.value,
        class: used ? '' : 'text-red-600 dark:text-red-400',
        command: () => (toDelete.value = bank),
      },
    ];
  });
  function openMenu(event: Event, bank: Bank) {
    menuBank.value = bank;
    menu.value?.toggle(event);
  }
</script>

<template>
  <ConfirmationDialog
    :visible="toDelete !== null"
    title="Usunąć bank?"
    :msg="deleteMessage"
    label="Usuń"
    @save="confirmDelete"
    @cancel="toDelete = null"
  />
  <Menu ref="menu" :model="menuModel" popup />

  <MainPageShell>
    <template #top>
      <TheMenuFinance />
    </template>

    <div class="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-5 md:px-6 md:py-6">
      <div class="flex flex-wrap items-center gap-3">
        <h1 class="m-0 text-2xl font-bold tracking-tight text-surface-900 dark:text-surface-0">Banki</h1>
        <span class="flex-1" />
        <IconField class="order-last w-full md:order-none md:w-64">
          <InputIcon class="pi pi-search" />
          <InputText v-model="search" placeholder="Szukaj banku" class="h-11 w-full md:h-auto" />
        </IconField>
        <router-link v-slot="{ navigate }" :to="{ name: 'Bank', params: { isEdit: 'false', bankId: 0 } }" custom>
          <Button label="Nowy bank" icon="pi pi-plus" @click="navigate" />
        </router-link>
      </div>

      <div v-if="loading" class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton v-for="n in 6" :key="n" height="9rem" border-radius="1rem" />
      </div>
      <p
        v-else-if="banks.length === 0"
        class="m-0 rounded-xl border border-dashed border-surface-300 p-8 text-center text-sm text-surface-600 dark:border-surface-600 dark:text-surface-400"
      >
        Brak banków.
      </p>
      <div v-else class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <article
          v-for="bank in banks"
          :key="bank.id"
          class="flex min-w-0 flex-col gap-3 rounded-2xl border border-surface-200 bg-surface-0 p-4 dark:border-surface-700 dark:bg-surface-900"
          :class="!usageLoading && !isActive(bank.id) ? 'opacity-75' : ''"
        >
          <div class="flex items-center gap-3">
            <span
              class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-100 text-base font-bold text-surface-700 dark:bg-surface-800 dark:text-surface-200"
              aria-hidden="true"
            >
              {{ bank.name.charAt(0).toUpperCase() }}
            </span>
            <div class="flex min-w-0 flex-1 flex-col">
              <router-link
                :to="{ name: 'Bank', params: { isEdit: 'true', bankId: bank.id } }"
                class="truncate text-[15px] font-bold text-surface-900 hover:text-primary dark:text-surface-0"
              >
                {{ bank.name }}
              </router-link>
              <span v-if="place(bank)" class="truncate text-xs text-surface-600 dark:text-surface-400">
                {{ place(bank) }}
              </span>
            </div>
            <Button
              icon="pi pi-ellipsis-v"
              text
              rounded
              severity="secondary"
              size="small"
              aria-haspopup="true"
              :aria-label="`Więcej: ${bank.name}`"
              @click="openMenu($event, bank)"
            />
          </div>
          <span v-if="contact(bank)" class="truncate text-sm text-surface-700 dark:text-surface-300">
            {{ contact(bank) }}
          </span>

          <div v-if="usageLoading" class="flex flex-col gap-1.5">
            <Skeleton height="0.8rem" width="70%" />
            <Skeleton height="0.8rem" width="50%" />
          </div>
          <div
            v-else-if="isActive(bank.id)"
            class="flex min-w-0 flex-col gap-1 rounded-xl bg-primary/5 px-3 py-2 text-xs text-surface-800 dark:bg-primary/10 dark:text-surface-100"
          >
            <span v-if="usageOf(bank.id).cards.length" class="truncate" :title="names(usageOf(bank.id).cards)">
              <b>Karty ({{ usageOf(bank.id).cards.length }}):</b> {{ names(usageOf(bank.id).cards) }}
            </span>
            <span v-if="usageOf(bank.id).loans.length" class="truncate" :title="names(usageOf(bank.id).loans)">
              <b>Kredyty ({{ usageOf(bank.id).loans.length }}):</b> {{ names(usageOf(bank.id).loans) }}
            </span>
          </div>
          <span
            v-else
            class="rounded-xl bg-surface-50 px-3 py-2 text-xs text-surface-600 dark:bg-surface-800 dark:text-surface-400"
          >
            {{ isUsed(bank.id) ? 'Tylko nieaktywne karty i spłacone kredyty' : 'Nieużywany - można usunąć' }}
          </span>
        </article>
      </div>
    </div>
  </MainPageShell>
</template>
