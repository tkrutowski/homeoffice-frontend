<script setup lang="ts">
  import ObligationsList from '@/features/finance/payments/ObligationsList.vue';
  import { UtilsService } from '@/service/UtilsService';

  /** Lista kredytów - karty z postępem spłaty (wspólny `ObligationsList` z opłatami). */
  UtilsService.getTypesForFinance();
</script>

<template>
  <ObligationsList kind="loan" />
</template>
