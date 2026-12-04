<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import { UtilsService } from '@/service/UtilsService';
  import { initials } from '@/features/admin/users/userStatus';
  import type { AdminUser } from '@/features/admin/users/types';

  /** Awatar Google albo inicjały (wyłączone / zaproszone konto - szare tło). */
  const props = defineProps<{ user: AdminUser; size?: number; muted?: boolean }>();

  const px = computed(() => props.size ?? 40);
  const avatarUrl = computed(() => UtilsService.googleAvatarUrl(props.user.avatarUrl, px.value * 2));
  const failed = ref(false);
  watch(avatarUrl, () => {
    failed.value = false;
  });
</script>

<template>
  <span
    class="flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold"
    :class="
      muted
        ? 'bg-surface-200 text-surface-700 dark:bg-surface-700 dark:text-surface-200'
        : 'bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-100'
    "
    :style="{ width: `${px}px`, height: `${px}px`, fontSize: `${Math.round(px * 0.36)}px` }"
    aria-hidden="true"
  >
    <img
      v-if="avatarUrl && !failed"
      :src="avatarUrl"
      alt=""
      class="h-full w-full object-cover"
      referrerpolicy="no-referrer"
      @error="failed = true"
    />
    <template v-else>{{ initials(user) }}</template>
  </span>
</template>
