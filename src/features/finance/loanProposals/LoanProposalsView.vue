<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useRouter } from 'vue-router';
  import { useToast } from 'primevue/usetoast';
  import ConfirmationDialog from '@/components/ConfirmationDialog.vue';
  import TheMenuFinance from '@/features/finance/_shared/TheMenuFinance.vue';
  import MainPageShell from '@/components/layout/MainPageShell.vue';
  import { UtilsService } from '@/service/UtilsService';
  import { useFirmsStore } from '@/stores/firms';
  import { useCardsListQuery } from '@/features/finance/cards/queries/useCardsQueries';
  import { useLoanProposalsListQuery } from '@/features/finance/loanProposals/queries/useLoanProposalsQueries';
  import {
    useDeleteLoanProposalMutation,
    useIgnoreLoanProposalMutation,
  } from '@/features/finance/loanProposals/queries/useLoanProposalsMutations';
  import { LoanProposalStatus, type LoanProposal } from '@/features/finance/loanProposals/types';
  import { escapeHtml } from '@/features/finance/purchases/usePurchaseLookup';

  /**
   * Propozycje kredytów / zakupów odczytane z przekazanych e-maili - karty zamiast DataTable. Status jako pigułki
   * (domyślnie „Do przejrzenia” z liczbą - ten sam klucz co dzwonek i menu). Karta: typ (Kredyt / Zakup - propozycja
   * może mieć oba), co odczytano, temat, nadawca, data; akcje: Przejrzyj (formularz kredytu albo zakupu), Odrzuć,
   * Usuń (błędne / odrzucone), przy zaakceptowanych link do utworzonego kredytu / zakupu.
   */
  UtilsService.getTypesForFinance();

  const router = useRouter();
  const toast = useToast();
  const firmsStore = useFirmsStore();
  const cardsQuery = useCardsListQuery('ALL');

  const STATUSES: { label: string; value: LoanProposalStatus | undefined }[] = [
    { label: 'Do przejrzenia', value: LoanProposalStatus.EXTRACTED },
    { label: 'Nowe', value: LoanProposalStatus.NEW },
    { label: 'Błędne', value: LoanProposalStatus.FAILED },
    { label: 'Zaakceptowane', value: LoanProposalStatus.ACCEPTED },
    { label: 'Odrzucone', value: LoanProposalStatus.IGNORED },
    { label: 'Wszystkie', value: undefined },
  ];
  const status = ref<LoanProposalStatus | undefined>(LoanProposalStatus.EXTRACTED);
  const proposalsQuery = useLoanProposalsListQuery(status);
  // Liczba do przejrzenia - ten sam klucz co dzwonek, bez dodatkowego zapytania.
  const extractedQuery = useLoanProposalsListQuery(LoanProposalStatus.EXTRACTED);
  const extractedCount = computed(() => extractedQuery.data.value?.length ?? 0);

  const search = ref('');
  const proposals = computed(() => {
    const q = search.value.trim().toLowerCase();
    const list = [...(proposalsQuery.data.value ?? [])].sort(
      (a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime()
    );
    if (!q) return list;
    return list.filter(p =>
      [p.sourceSubject, p.sourceEmailFrom, p.originalSenderEmail, p.proposedLoan?.name, p.proposedPurchase?.name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  });
  const loading = computed(() => proposalsQuery.isPending.value);

  // ===== Opis karty =====
  const money = (n: number | null | undefined) => UtilsService.formatCurrency(Number(n) || 0) ?? '';
  const date = (d: Date | string | null) =>
    d
      ? new Date(d).toLocaleString('pl-PL', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';
  function loanSummary(p: LoanProposal) {
    const l = p.proposedLoan;
    if (!l) return '';
    return [
      l.name,
      money(l.amount),
      l.numberOfInstallments ? `${l.numberOfInstallments} × ${money(l.installmentAmount)}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }
  function purchaseSummary(p: LoanProposal) {
    const pp = p.proposedPurchase;
    if (!pp) return '';
    const firm = pp.idFirm ? firmsStore.getFirm(pp.idFirm)?.name : null;
    const card = pp.idCard ? cardsQuery.data.value?.find(c => c.id === pp.idCard)?.name : null;
    return [firm ?? pp.name, money(pp.amount), card].filter(Boolean).join(' · ');
  }
  function sender(p: LoanProposal) {
    const from = p.originalSenderEmail ?? p.sourceEmailFrom ?? '';
    const forwarded =
      p.originalSenderEmail && p.sourceEmailFrom && p.originalSenderEmail !== p.sourceEmailFrom
        ? ` · przekazano z ${p.sourceEmailFrom}`
        : '';
    return `od ${from}${forwarded} · ${date(p.receivedAt)}`;
  }
  const statusChip: Record<LoanProposalStatus, { label: string; cls: string }> = {
    [LoanProposalStatus.EXTRACTED]: {
      label: 'Do przejrzenia',
      cls: 'bg-blue-100 text-blue-800 dark:bg-blue-400/15 dark:text-blue-200',
    },
    [LoanProposalStatus.NEW]: {
      label: 'Nowa',
      cls: 'bg-surface-100 text-surface-700 dark:bg-surface-800 dark:text-surface-200',
    },
    [LoanProposalStatus.FAILED]: { label: 'Błędna', cls: 'bg-red-600 text-white' },
    [LoanProposalStatus.ACCEPTED]: {
      label: 'Zaakceptowana',
      cls: 'bg-green-100 text-green-800 dark:bg-green-400/10 dark:text-green-300',
    },
    [LoanProposalStatus.IGNORED]: {
      label: 'Odrzucona',
      cls: 'bg-surface-100 text-surface-600 dark:bg-surface-800 dark:text-surface-400',
    },
  };

  // ===== Akcje =====
  const ignoreMutation = useIgnoreLoanProposalMutation();
  const deleteMutation = useDeleteLoanProposalMutation();
  const pending = ref<{ kind: 'ignore' | 'delete'; proposal: LoanProposal } | null>(null);
  const confirmMessage = computed(() => {
    const p = pending.value;
    if (!p) return '';
    const subject = escapeHtml(p.proposal.sourceSubject ?? 'bez tematu');
    return p.kind === 'ignore'
      ? `<b>${subject}</b> nie będzie już na liście do przejrzenia.`
      : `<b>${subject}</b> zostanie usunięta razem z zapisanym e-mailem.`;
  });
  async function confirm() {
    const p = pending.value;
    pending.value = null;
    if (!p) return;
    try {
      if (p.kind === 'ignore') await ignoreMutation.mutateAsync(p.proposal.id);
      else await deleteMutation.mutateAsync(p.proposal.id);
      toast.add({
        severity: 'success',
        summary: p.kind === 'ignore' ? 'Odrzucono propozycję' : 'Usunięto propozycję',
        life: 3000,
      });
    } catch (error) {
      toast.add({
        severity: 'error',
        summary: (error as Error)?.message ?? 'Błąd',
        detail: p.kind === 'ignore' ? 'Błąd podczas odrzucania propozycji' : 'Błąd podczas usuwania propozycji',
        life: 5000,
      });
    }
  }

  const pillClass = (active: boolean) =>
    active
      ? 'border-primary bg-primary/10 font-semibold text-primary'
      : 'border-surface-300 text-surface-700 hover:border-surface-400 dark:border-surface-600 dark:text-surface-300 dark:hover:border-surface-500';
  const typeChip = (loan: boolean) =>
    loan ? 'bg-blue-100 text-blue-800 dark:bg-blue-400/15 dark:text-blue-200' : 'bg-primary/10 text-primary';
</script>

<template>
  <ConfirmationDialog
    :visible="pending !== null"
    :title="pending?.kind === 'delete' ? 'Usunąć propozycję?' : 'Odrzucić propozycję?'"
    :msg="confirmMessage"
    :label="pending?.kind === 'delete' ? 'Usuń' : 'Odrzuć'"
    @save="confirm"
    @cancel="pending = null"
  />

  <MainPageShell>
    <template #top>
      <TheMenuFinance />
    </template>

    <div class="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-5 md:px-6 md:py-6">
      <div class="flex flex-col gap-1">
        <h1 class="m-0 text-2xl font-bold tracking-tight text-surface-900 dark:text-surface-0">Propozycje z e-maila</h1>
        <p class="m-0 text-sm text-surface-600 dark:text-surface-400">
          Kredyty i zakupy odczytane z przekazanych wiadomości - przejrzyj i zapisz albo odrzuć.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Status" class="flex flex-wrap gap-1.5">
          <button
            v-for="s in STATUSES"
            :key="s.label"
            type="button"
            class="inline-flex min-h-9 items-center rounded-full border px-3.5 text-sm transition-colors"
            :class="pillClass(status === s.value)"
            :aria-pressed="status === s.value"
            @click="status = s.value"
          >
            {{ s.label
            }}<template v-if="s.value === LoanProposalStatus.EXTRACTED && extractedCount > 0">
              · {{ extractedCount }}</template
            >
          </button>
        </div>
        <span class="hidden flex-1 md:block" />
        <IconField class="w-full md:w-64">
          <InputIcon class="pi pi-search" />
          <InputText v-model="search" placeholder="Szukaj: temat, nadawca…" class="w-full" />
        </IconField>
      </div>

      <div v-if="loading" class="flex flex-col gap-3">
        <Skeleton v-for="n in 3" :key="n" height="6rem" border-radius="1rem" />
      </div>
      <p
        v-else-if="proposals.length === 0"
        class="m-0 rounded-xl border border-dashed border-surface-300 p-8 text-center text-sm text-surface-600 dark:border-surface-600 dark:text-surface-400"
      >
        <template v-if="status === LoanProposalStatus.EXTRACTED">
          <i class="pi pi-check-circle mr-1 text-green-600 dark:text-green-400" aria-hidden="true" />Nic do przejrzenia.
        </template>
        <template v-else>Brak propozycji.</template>
      </p>

      <article
        v-for="p in proposals"
        :key="p.id"
        class="flex flex-col gap-3 rounded-2xl border border-surface-200 bg-surface-0 p-4 md:flex-row md:items-center dark:border-surface-700 dark:bg-surface-900"
      >
        <div class="flex min-w-0 flex-1 flex-col gap-1">
          <div v-if="p.proposedLoan" class="flex min-w-0 items-center gap-2">
            <span class="shrink-0 rounded-full px-2 py-0.5 text-xs font-bold" :class="typeChip(true)">Kredyt</span>
            <span class="truncate text-[15px] font-semibold text-surface-900 dark:text-surface-0">
              {{ loanSummary(p) }}
            </span>
          </div>
          <div v-if="p.proposedPurchase" class="flex min-w-0 items-center gap-2">
            <span class="shrink-0 rounded-full px-2 py-0.5 text-xs font-bold" :class="typeChip(false)">Zakup</span>
            <span class="truncate text-[15px] font-semibold text-surface-900 dark:text-surface-0">
              {{ purchaseSummary(p) }}
            </span>
          </div>
          <span class="truncate text-sm text-surface-700 dark:text-surface-300">
            {{ p.sourceSubject ?? 'Bez tematu' }}
          </span>
          <span class="truncate text-xs text-surface-600 dark:text-surface-400">{{ sender(p) }}</span>
          <span
            v-if="p.status === LoanProposalStatus.FAILED && p.failureReason"
            class="text-xs text-red-600 dark:text-red-400"
          >
            {{ p.failureReason }}
          </span>
        </div>

        <div class="flex flex-wrap items-center gap-2 md:justify-end">
          <span
            v-if="status === undefined || p.status !== status"
            class="rounded-full px-2 py-0.5 text-xs font-semibold"
            :class="statusChip[p.status].cls"
          >
            {{ statusChip[p.status].label }}
          </span>
          <template v-if="p.status === LoanProposalStatus.EXTRACTED">
            <Button label="Odrzuć" text severity="secondary" @click="pending = { kind: 'ignore', proposal: p }" />
            <Button
              v-if="p.proposedLoan"
              :label="p.proposedPurchase ? 'Przejrzyj kredyt' : 'Przejrzyj'"
              @click="router.push({ name: 'LoanProposalReview', params: { proposalId: p.id } })"
            />
            <Button
              v-if="p.proposedPurchase"
              :label="p.proposedLoan ? 'Przejrzyj zakup' : 'Przejrzyj'"
              :outlined="!!p.proposedLoan"
              @click="router.push({ name: 'PurchaseProposalReview', params: { proposalId: p.id } })"
            />
          </template>
          <template v-else-if="p.status === LoanProposalStatus.ACCEPTED">
            <router-link
              v-if="p.createdLoanId"
              :to="{ name: 'PaymentLoan', params: { id: p.createdLoanId } }"
              class="text-sm font-semibold text-primary hover:underline"
            >
              Otwórz kredyt →
            </router-link>
            <router-link
              v-if="p.createdPurchaseId"
              :to="{ name: 'Purchase', params: { isEdit: 'true', purchaseId: p.createdPurchaseId } }"
              class="text-sm font-semibold text-primary hover:underline"
            >
              Otwórz zakup →
            </router-link>
          </template>
          <Button
            v-if="p.status === LoanProposalStatus.FAILED || p.status === LoanProposalStatus.IGNORED"
            label="Usuń"
            text
            severity="danger"
            @click="pending = { kind: 'delete', proposal: p }"
          />
        </div>
      </article>
    </div>
  </MainPageShell>
</template>
