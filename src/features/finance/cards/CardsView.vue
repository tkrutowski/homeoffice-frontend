<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import { useRouter } from 'vue-router';
  import type { MenuItem } from 'primevue/menuitem';
  import Menu from 'primevue/menu';
  import { useToast } from 'primevue/usetoast';
  import type { AxiosError } from 'axios';
  import TheMenuFinance from '@/features/finance/_shared/TheMenuFinance.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import ConfirmationDialog from '@/components/ConfirmationDialog.vue';
  import { UtilsService } from '@/service/UtilsService';
  import { useAuthorizationStore } from '@/stores/authorization';
  import { useUsersStore } from '@/stores/users';
  import { useFinancePerson } from '@/features/finance/_shared/useFinancePerson';
  import FinancePersonPills from '@/features/finance/_shared/FinancePersonPills.vue';
  import { useCardsListQuery } from '@/features/finance/cards/queries/useCardsQueries';
  import { useDeleteCardMutation, useUpdateCardMutation } from '@/features/finance/cards/queries/useCardsMutations';
  import { useBanksListQuery } from '@/features/finance/banks/queries/useBanksQueries';
  import { usePurchasesPageQuery } from '@/features/finance/purchases/queries/usePurchasesQueries';
  import type { Card } from '@/features/finance/cards/types';
  import { cardExpiry, cardLast4, cardTypeDescription, expiryLabel } from '@/features/finance/cards/cardDisplay';
  import { escapeHtml } from '@/features/finance/purchases/usePurchaseLookup';

  /**
   * Karty jako kafelki: obrazek karty (albo neutralny prostokąt z bankiem i końcówką numeru), etykiety Wspólna /
   * Nieaktywna / Wygasa, opis rozliczenia, „Do spłaty” (niespłacone zakupy na karcie - wszystkich osób, więc przy
   * karcie wspólnej także cudze; jedno zapytanie `purchase/page?status=TO_PAY`), limit, właściciel, „+ Zakup tą kartą”
   * (formularz zakupu z `?cardId=`). Filtry: status (`localStorage.selectedFilterCards`) i osoba (karty osoby + wspólne).
   */
  UtilsService.getTypesForFinance();

  const router = useRouter();
  const toast = useToast();
  const authorizationStore = useAuthorizationStore();
  const userStore = useUsersStore();
  const cardsQuery = useCardsListQuery('ALL');
  const banksQuery = useBanksListQuery();
  const updateCardMutation = useUpdateCardMutation();
  const deleteCardMutation = useDeleteCardMutation();

  const bankName = (idBank: number) => banksQuery.data.value?.find(b => b.id === idBank)?.name ?? '';
  const ownerName = (idUser: number) => userStore.getUserName(idUser)?.firstName ?? '';

  // ===== Filtry =====
  type StatusFilter = 'ACTIVE' | 'INACTIVE' | 'ALL';
  const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
    { value: 'ACTIVE', label: 'Aktywne' },
    { value: 'INACTIVE', label: 'Nieaktywne' },
    { value: 'ALL', label: 'Wszystkie' },
  ];
  const STATUS_KEY = 'selectedFilterCards';
  const savedStatus = localStorage.getItem(STATUS_KEY);
  const status = ref<StatusFilter>(STATUS_FILTERS.find(f => f.value === savedStatus)?.value ?? 'ACTIVE');
  watch(status, value => localStorage.setItem(STATUS_KEY, value));

  const ALL_PEOPLE = -1;
  // Karty należą do roli „Ogólne” (ROLE_FINANCE): karty innych osób przy FINANCE_READ_ALL.
  const canSeeAll = computed(() => authorizationStore.hasAccessFinanceReadAll);
  const person = useFinancePerson(canSeeAll, { storageKey: 'cardsListSelectedUserId' });
  const allPeople = ref(false);
  /** Pigułki tylko dla osób, które mają jakąś kartę („Moje” zawsze - widać w nim też karty wspólne). */
  const cardOwners = computed(() => new Set((cardsQuery.data.value ?? []).map(card => card.idUser)));
  const personOptions = computed(() => {
    const people = person.options.value.filter(
      option => option.id === person.myId.value || cardOwners.value.has(option.id)
    );
    return canSeeAll.value && people.length > 1 ? [...people, { id: ALL_PEOPLE, label: 'Wszyscy' }] : people;
  });
  const selectedPerson = computed(() => (allPeople.value ? ALL_PEOPLE : person.personId.value));
  function selectPerson(id: number) {
    allPeople.value = id === ALL_PEOPLE;
    if (id !== ALL_PEOPLE) person.select(id);
  }

  const cards = computed(() => {
    const list = (cardsQuery.data.value ?? []).filter(card => {
      if (status.value !== 'ALL' && card.activeStatus !== status.value) return false;
      if (allPeople.value || person.personId.value == null) return true;
      return card.idUser === person.personId.value || card.multi;
    });
    // Aktywne przed nieaktywnymi, potem nazwa.
    return list.sort(
      (a, b) =>
        Number(b.activeStatus === 'ACTIVE') - Number(a.activeStatus === 'ACTIVE') || a.name.localeCompare(b.name, 'pl')
    );
  });
  const loading = computed(() => cardsQuery.isPending.value);

  // ===== Do spłaty na karcie =====
  const toPayQuery = usePurchasesPageQuery({ page: 0, size: 2000, sort: 'id', direction: 'DESC', status: 'TO_PAY' });
  const toPayByCard = computed(() => {
    const map = new Map<number, { amount: number; deadline: Date | null }>();
    for (const p of toPayQuery.data.value?.content ?? []) {
      const entry = map.get(p.idCard) ?? { amount: 0, deadline: null };
      entry.amount += Number(p.amount) || 0;
      if (p.paymentDeadline && (!entry.deadline || p.paymentDeadline < entry.deadline))
        entry.deadline = p.paymentDeadline;
      map.set(p.idCard, entry);
    }
    return map;
  });
  function toPayLine(card: Card): { text: string; overdue: boolean } {
    const entry = toPayByCard.value.get(card.id);
    if (!entry || entry.amount <= 0) return { text: UtilsService.formatCurrency(0) ?? '0', overdue: false };
    const overdue = UtilsService.daysPastDeadline(entry.deadline) != null;
    const when = entry.deadline
      ? overdue
        ? 'po terminie'
        : `do ${entry.deadline.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' })}`
      : '';
    return { text: [UtilsService.formatCurrency(entry.amount), when].filter(Boolean).join(' · '), overdue };
  }

  // ===== Akcje =====
  type Pending = { kind: 'status' | 'delete'; card: Card };
  const pending = ref<Pending | null>(null);
  const confirmMessage = computed(() => {
    const p = pending.value;
    if (!p) return '';
    const name = escapeHtml(p.card.name);
    if (p.kind === 'delete') return `<b>${name}</b> zniknie z listy kart.`;
    return p.card.activeStatus === 'ACTIVE'
      ? `<b>${name}</b> nie będzie proponowana przy nowych zakupach.`
      : `<b>${name}</b> znów będzie do wyboru przy zakupach.`;
  });
  const confirmTitle = computed(() => {
    const p = pending.value;
    if (!p) return '';
    if (p.kind === 'delete') return 'Usunąć kartę?';
    return p.card.activeStatus === 'ACTIVE' ? 'Oznaczyć kartę jako nieaktywną?' : 'Oznaczyć kartę jako aktywną?';
  });
  async function confirm() {
    const p = pending.value;
    pending.value = null;
    if (!p) return;
    try {
      if (p.kind === 'status') {
        const updated: Card = { ...p.card, activeStatus: p.card.activeStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' };
        await updateCardMutation.mutateAsync(updated);
        toast.add({ severity: 'success', summary: 'Zmieniono status karty', detail: p.card.name, life: 3000 });
      } else {
        await deleteCardMutation.mutateAsync(p.card.id);
        toast.add({ severity: 'success', summary: 'Usunięto kartę', detail: p.card.name, life: 3000 });
      }
    } catch (error) {
      const reason = error as AxiosError<{ message?: string }>;
      // 423 - karta jest używana (zakupy): komunikat backendu.
      toast.add({
        severity: reason.response?.status === 423 ? 'warn' : 'error',
        summary: reason.response?.status === 423 ? 'Nie można usunąć' : 'Błąd',
        detail: reason.response?.data?.message ?? reason.message,
        life: 5000,
      });
    }
  }

  const menu = ref<InstanceType<typeof Menu> | null>(null);
  const menuCard = ref<Card | null>(null);
  const menuModel = computed<MenuItem[]>(() => {
    const card = menuCard.value;
    if (!card) return [];
    return [
      {
        label: 'Edytuj',
        icon: 'pi pi-pencil',
        command: () => void router.push({ name: 'Card', params: { isEdit: 'true', cardId: card.id } }),
      },
      {
        label: card.activeStatus === 'ACTIVE' ? 'Oznacz jako nieaktywną' : 'Oznacz jako aktywną',
        icon: 'pi pi-power-off',
        command: () => (pending.value = { kind: 'status', card }),
      },
      {
        label: 'Usuń',
        icon: 'pi pi-trash',
        class: 'text-red-600 dark:text-red-400',
        command: () => (pending.value = { kind: 'delete', card }),
      },
    ];
  });
  function openMenu(event: Event, card: Card) {
    menuCard.value = card;
    menu.value?.toggle(event);
  }

  const pillClass = (active: boolean) =>
    active
      ? 'border-primary bg-primary/10 font-semibold text-primary'
      : 'border-surface-300 text-surface-700 hover:border-surface-400 dark:border-surface-600 dark:text-surface-300 dark:hover:border-surface-500';
</script>

<template>
  <ConfirmationDialog
    :visible="pending !== null"
    :title="confirmTitle"
    :msg="confirmMessage"
    :label="
      pending?.kind === 'delete'
        ? 'Usuń'
        : pending?.card.activeStatus === 'ACTIVE'
          ? 'Oznacz jako nieaktywną'
          : 'Oznacz jako aktywną'
    "
    @save="confirm"
    @cancel="pending = null"
  />
  <Menu ref="menu" :model="menuModel" popup />

  <MainPageShell>
    <template #top>
      <TheMenuFinance />
    </template>

    <div class="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-5 md:px-6 md:py-6">
      <div class="flex flex-wrap items-center gap-3">
        <h1 class="m-0 text-2xl font-bold tracking-tight text-surface-900 dark:text-surface-0">Karty</h1>
        <span class="flex-1" />
        <router-link v-slot="{ navigate }" :to="{ name: 'Card', params: { isEdit: 'false', cardId: 0 } }" custom>
          <Button label="Nowa karta" icon="pi pi-plus" @click="navigate" />
        </router-link>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Status" class="flex gap-1.5">
          <button
            v-for="f in STATUS_FILTERS"
            :key="f.value"
            type="button"
            class="inline-flex min-h-9 items-center rounded-full border px-3.5 text-sm transition-colors"
            :class="pillClass(status === f.value)"
            :aria-pressed="status === f.value"
            @click="status = f.value"
          >
            {{ f.label }}
          </button>
        </div>
        <span class="hidden flex-1 md:block" />
        <FinancePersonPills
          v-if="person.showPills.value && personOptions.length > 1"
          :options="personOptions"
          :selected="selectedPerson"
          @select="selectPerson"
        />
      </div>

      <div v-if="loading" class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton v-for="n in 3" :key="n" height="18rem" border-radius="1rem" />
      </div>
      <p
        v-else-if="cards.length === 0"
        class="m-0 rounded-xl border border-dashed border-surface-300 p-8 text-center text-sm text-surface-600 dark:border-surface-600 dark:text-surface-400"
      >
        Brak kart dla wybranych filtrów.
      </p>
      <div v-else class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <article
          v-for="card in cards"
          :key="card.id"
          class="flex flex-col overflow-hidden rounded-2xl border border-surface-200 bg-surface-0 dark:border-surface-700 dark:bg-surface-900"
          :class="card.activeStatus === 'INACTIVE' ? 'opacity-60' : ''"
        >
          <div
            class="flex h-32 items-center justify-center bg-surface-100 p-3 dark:bg-surface-800"
            :aria-label="`Karta ${card.name}`"
          >
            <img v-if="card.imageUrl" :src="card.imageUrl" alt="" class="h-full max-w-full rounded-lg object-contain" />
            <div
              v-else
              class="flex h-full w-full max-w-56 flex-col justify-between rounded-xl bg-surface-700 p-3 text-surface-0 dark:bg-surface-600"
            >
              <span class="text-xs font-semibold">{{ bankName(card.idBank) }}</span>
              <span class="text-base tracking-[0.12em] tabular-nums">•••• {{ cardLast4(card.cardNumber) }}</span>
              <span class="flex justify-between text-xs"
                ><span class="truncate">{{ card.name }}</span
                ><span>{{ expiryLabel(card.expirationDate) }}</span></span
              >
            </div>
          </div>

          <div class="flex flex-1 flex-col gap-2 p-4">
            <div class="flex items-center gap-2">
              <router-link
                :to="{ name: 'Card', params: { isEdit: 'true', cardId: card.id } }"
                class="min-w-0 flex-1 truncate text-[15px] font-bold text-surface-900 hover:text-primary dark:text-surface-0"
              >
                {{ card.name }}
              </router-link>
              <Tag v-if="card.multi" value="Wspólna" severity="info" />
              <Tag v-if="card.activeStatus === 'INACTIVE'" value="Nieaktywna" severity="secondary" />
              <Tag
                v-else-if="cardExpiry(card.expirationDate)"
                :value="cardExpiry(card.expirationDate)!.label"
                :severity="cardExpiry(card.expirationDate)!.expired ? 'danger' : 'warn'"
              />
              <Button
                icon="pi pi-ellipsis-v"
                text
                rounded
                severity="secondary"
                size="small"
                aria-haspopup="true"
                :aria-label="`Więcej: ${card.name}`"
                @click="openMenu($event, card)"
              />
            </div>
            <span class="text-sm text-surface-600 dark:text-surface-400">
              {{ bankName(card.idBank) }} · {{ cardTypeDescription(card) }}
            </span>
            <div
              class="flex justify-between gap-3 rounded-xl px-3 py-2 text-sm"
              :class="
                toPayLine(card).overdue
                  ? 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'
                  : 'bg-surface-50 text-surface-700 dark:bg-surface-800 dark:text-surface-200'
              "
            >
              <span>Do spłaty</span>
              <b class="tabular-nums">{{ toPayQuery.isPending.value ? '…' : toPayLine(card).text }}</b>
            </div>
            <div class="flex justify-between gap-3 text-xs text-surface-600 dark:text-surface-400">
              <span>Limit {{ UtilsService.formatCurrency(card.limit) }}</span>
              <span>{{ ownerName(card.idUser) }}</span>
            </div>
            <router-link
              v-if="card.activeStatus === 'ACTIVE'"
              :to="{ name: 'Purchase', params: { isEdit: 'false', purchaseId: 0 }, query: { cardId: card.id } }"
              class="mt-auto self-start text-sm font-semibold text-primary hover:underline"
            >
              + Zakup tą kartą
            </router-link>
          </div>
        </article>
      </div>
    </div>
  </MainPageShell>
</template>
