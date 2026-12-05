<script setup lang="ts">
  import ObligationsList from '@/features/finance/payments/ObligationsList.vue';
  import { UtilsService } from '@/service/UtilsService';

  /** Lista opłat - karty z postępem wpłat (wspólny `ObligationsList` z kredytami). */
  UtilsService.getTypesForFinance();
</script>

<template>
  <ObligationsList kind="fee" />
</template>
