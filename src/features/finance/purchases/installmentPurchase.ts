import type { Purchase } from '@/features/finance/purchases/types';

export type InstallmentPurchaseTag = {
  label: string;
  /** Podpowiedź na tagu. */
  title: string;
  /** Podpowiedź na zablokowanym przycisku usuwania. */
  deleteBlockedTitle: string;
};

/**
 * Zakup utworzony przez backend przy płatności kartą raty kredytu (`idLoanInstallment`) albo raty opłaty
 * (`idFeeInstallment`). Takiego zakupu nie usuwamy z listy - cofa się go, cofając płatność w widoku kredytu / opłaty.
 */
export function installmentPurchaseTag(purchase: Purchase): InstallmentPurchaseTag | null {
  if (purchase.idLoanInstallment)
    return {
      label: 'Rata kredytu',
      title: 'Rata kredytu zapłacona kartą - płatność cofa się w widoku kredytu',
      deleteBlockedTitle: 'Zakup reprezentuje ratę kredytu zapłaconą kartą — cofnij płatność raty w widoku kredytu',
    };
  if (purchase.idFeeInstallment)
    return {
      label: 'Opłata',
      title: 'Opłata zapłacona kartą - płatność cofa się w widoku opłaty',
      deleteBlockedTitle: 'Zakup reprezentuje opłatę zapłaconą kartą — cofnij płatność w widoku opłaty',
    };
  return null;
}
