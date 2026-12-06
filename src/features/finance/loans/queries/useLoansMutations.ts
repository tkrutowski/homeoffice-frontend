import { useMutation, useQueryClient } from '@tanstack/vue-query';
import {
  convertPurchasesToLoan,
  createLoan,
  deleteLoan,
  parseLoanSchedule,
  replaceLoanSchedule,
  updateLoan,
  updateLoanInstallment,
  updateLoanStatus,
} from '@/features/finance/loans/api/loansApi';
import { financeKeys } from '@/features/finance/_shared/queryKeys';
import type { Loan, LoanInstallment } from '@/features/finance/loans/types';
import type { PaymentStatus } from '@/features/finance/payments/types';
import type { LoanScheduleSource } from '@/features/finance/loans/api/loansApi';

export function useCreateLoanMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (loan: Loan) => createLoan(loan),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: financeKeys.loans.all() });
    },
  });
}

export function useUpdateLoanMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (loan: Loan) => updateLoan(loan),
    onSuccess: loan => {
      void queryClient.invalidateQueries({ queryKey: financeKeys.loans.all() });
      void queryClient.invalidateQueries({ queryKey: financeKeys.loans.detail(loan.id) });
    },
  });
}

export function useDeleteLoanMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (loanId: number) => deleteLoan(loanId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: financeKeys.loans.all() });
      void queryClient.invalidateQueries({ queryKey: financeKeys.payments.all() });
      // Usunięcie kredytu przywraca powiązane zakupy do TO_PAY po stronie backendu.
      void queryClient.invalidateQueries({ queryKey: financeKeys.purchases.all() });
    },
  });
}

/** Zamiana zaznaczonych zakupów na kredyt — POST /finance/loan/from-purchases. Zakupy dostają idLoan + status CONVERTED. */
export function useConvertPurchasesToLoanMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ purchaseIds, loan }: { purchaseIds: number[]; loan: Loan }) =>
      convertPurchasesToLoan(purchaseIds, loan),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: financeKeys.loans.all() });
      void queryClient.invalidateQueries({ queryKey: financeKeys.purchases.all() });
    },
  });
}

export function useUpdateLoanStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ loanId, status }: { loanId: number; status: PaymentStatus }) => updateLoanStatus(loanId, status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: financeKeys.loans.all() });
      void queryClient.invalidateQueries({ queryKey: financeKeys.payments.all() });
    },
  });
}

export function useUpdateLoanInstallmentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ installment, idCard }: { installment: LoanInstallment; idCard?: number | null }) =>
      updateLoanInstallment(installment, idCard),
    onSuccess: loan => {
      void queryClient.invalidateQueries({ queryKey: financeKeys.loans.all() });
      if (loan) void queryClient.invalidateQueries({ queryKey: financeKeys.loans.detail(loan.id) });
      void queryClient.invalidateQueries({ queryKey: financeKeys.payments.all() });
      // Płatność kartą tworzy zakup na karcie, cofnięcie płatności go usuwa.
      void queryClient.invalidateQueries({ queryKey: financeKeys.purchases.all() });
    },
  });
}

/** Odczyt harmonogramu z banku przez AI - mutation, bo każde wywołanie kosztuje (nic nie zapisuje, bez unieważniania). */
export function useParseLoanScheduleMutation() {
  return useMutation({
    mutationFn: (source: LoanScheduleSource) => parseLoanSchedule(source),
  });
}

export function useReplaceLoanScheduleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ loanId, installments }: { loanId: number; installments: LoanInstallment[] }) =>
      replaceLoanSchedule(loanId, installments),
    onSuccess: loan => {
      void queryClient.invalidateQueries({ queryKey: financeKeys.loans.all() });
      void queryClient.invalidateQueries({ queryKey: financeKeys.loans.detail(loan.id) });
      void queryClient.invalidateQueries({ queryKey: financeKeys.payments.all() });
    },
  });
}
