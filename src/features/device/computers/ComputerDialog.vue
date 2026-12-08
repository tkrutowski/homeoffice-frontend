<script setup lang="ts">
  import { computed, reactive, ref, watch } from 'vue';
  import { useToast } from 'primevue/usetoast';
  import type { AxiosError } from 'axios';
  import { ComputerType, isLaptop, type Computer } from '@/features/device/computers/types';
  import {
    useCreateComputerMutation,
    useUpdateComputerMutation,
  } from '@/features/device/computers/queries/useComputersMutations';
  import { useUsersStore } from '@/stores/users';
  import { useAuthorizationStore } from '@/stores/authorization';
  import { dialogClass, dialogErrorClass, dialogLabelClass, dialogPt, useDialogPosition } from '@/config/dialogPt';

  /** Nowy komputer / edycja nazwy, użytkownika i specyfikacji. Typu istniejącego komputera nie da się zmienić. */
  const props = defineProps<{ computer: Computer | null }>();
  const emit = defineEmits<{ (e: 'saved', computer: Computer): void }>();
  const visible = defineModel<boolean>('visible', { required: true });

  const userStore = useUsersStore();
  const authorizationStore = useAuthorizationStore();
  const createMutation = useCreateComputerMutation();
  const updateMutation = useUpdateComputerMutation();
  const toast = useToast();
  const position = useDialogPosition();

  const SPEC = [
    { key: 'cpu', label: 'Procesor', placeholder: 'np. Intel Core Ultra 7', max: 100 },
    { key: 'gpu', label: 'Karta graficzna', placeholder: 'np. RTX 4060', max: 100 },
    { key: 'ram', label: 'Pamięć RAM', placeholder: 'np. 32 GB', max: 50 },
    { key: 'storage', label: 'Dysk', placeholder: 'np. 1 TB SSD', max: 100 },
    { key: 'display', label: 'Wyświetlacz', placeholder: 'np. 14" 2.8K OLED', max: 100 },
  ] as const;

  const form = reactive({
    name: '',
    type: 'DESKTOP' as 'DESKTOP' | 'LAPTOP',
    idUser: 0,
    info: '',
    cpu: '',
    gpu: '',
    ram: '',
    storage: '',
    display: '',
  });
  const submitted = ref(false);
  const canSelectUser = computed(() => authorizationStore.hasAccessComputerWriteAll);
  const saving = computed(() => createMutation.isPending.value || updateMutation.isPending.value);

  watch(visible, async open => {
    if (!open) return;
    const source = props.computer;
    const laptop = source && isLaptop(source) ? source : null;
    submitted.value = false;
    Object.assign(form, {
      name: source?.name ?? '',
      type: laptop ? 'LAPTOP' : 'DESKTOP',
      idUser: source?.idUser ?? 0,
      info: source?.info ?? '',
      ...Object.fromEntries(SPEC.map(f => [f.key, laptop?.[f.key] ?? ''])),
    });
    await Promise.all([
      userStore.userNames.length ? null : userStore.getUserNamesFromDb(),
      userStore.loggedUserName ? null : userStore.getLoggedUserNameFromDb(),
    ]);
    // Bez WRITE_ALL komputer jest zawsze zalogowanego; nowy domyślnie też.
    if (!canSelectUser.value || !form.idUser) form.idUser = userStore.loggedUserName?.id ?? 0;
  });

  function build(): Computer {
    const base = { name: form.name.trim(), idUser: form.idUser, info: form.info };
    const spec = Object.fromEntries(SPEC.map(f => [f.key, form[f.key] || undefined]));
    if (props.computer) {
      return { ...props.computer, ...base, ...(isLaptop(props.computer) ? spec : {}) } as Computer;
    }
    if (form.type === 'LAPTOP') {
      return { ...base, ...spec, activeStatus: 'ACTIVE', computerType: ComputerType.LAPTOP } as Computer;
    }
    return {
      ...base,
      activeStatus: 'ACTIVE',
      computerType: ComputerType.DESKTOP,
      processor: null,
      motherboard: null,
      ram: [],
      disk: [],
      power: null,
      cooling: [],
      display: [],
      keyboard: null,
      mouse: null,
      computerCase: null,
      soundCard: null,
      graphicCard: [],
      usb: [],
    };
  }

  async function save() {
    submitted.value = true;
    if (!form.name.trim() || !form.idUser || saving.value) return;
    try {
      const mutation = props.computer ? updateMutation : createMutation;
      const saved = await mutation.mutateAsync(build());
      visible.value = false;
      emit('saved', saved);
    } catch (error) {
      const taken = (error as AxiosError).response?.status === 409;
      toast.add({
        severity: taken ? 'warn' : 'error',
        summary: 'Błąd',
        detail: taken ? 'Komputer o tej nazwie już istnieje.' : 'Nie zapisano komputera.',
        life: 4000,
      });
    }
  }

  const tileClass = (active: boolean) =>
    active ? 'border-primary bg-primary/10' : 'border-surface-300 dark:border-surface-600';
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    :position="position"
    :header="computer ? 'Edycja komputera' : 'Nowy komputer'"
    :class="[dialogClass, 'max-w-lg']"
    :pt="dialogPt"
  >
    <form class="flex flex-col gap-3" @submit.prevent="save">
      <div class="flex flex-col gap-1">
        <label for="computer-name" :class="dialogLabelClass">Nazwa</label>
        <InputText id="computer-name" v-model="form.name" maxlength="200" :invalid="submitted && !form.name.trim()" />
        <small v-if="submitted && !form.name.trim()" :class="dialogErrorClass">Pole jest wymagane.</small>
      </div>
      <div v-if="!computer" class="flex flex-col gap-1">
        <span :class="dialogLabelClass">Typ</span>
        <div class="grid grid-cols-2 gap-2">
          <button
            v-for="tile in [
              { value: 'DESKTOP' as const, label: 'Desktop', hint: 'z podzespołów' },
              { value: 'LAPTOP' as const, label: 'Laptop', hint: 'specyfikacja tekstem' },
            ]"
            :key="tile.value"
            type="button"
            class="cursor-pointer rounded-lg border-2 p-3 text-left"
            :class="tileClass(form.type === tile.value)"
            :aria-pressed="form.type === tile.value"
            @click="form.type = tile.value"
          >
            <b class="block text-sm">{{ tile.label }}</b>
            <span class="text-xs text-surface-600 dark:text-surface-400">{{ tile.hint }}</span>
          </button>
        </div>
      </div>
      <div v-if="canSelectUser" class="flex flex-col gap-1">
        <span :class="dialogLabelClass">Użytkownik</span>
        <div class="flex flex-wrap gap-1.5">
          <Button
            v-for="user in userStore.userNames"
            :key="user.id"
            :label="user.firstName"
            :title="`${user.firstName} ${user.lastName}`"
            size="small"
            rounded
            :outlined="form.idUser !== user.id"
            :severity="form.idUser === user.id ? undefined : 'secondary'"
            @click="form.idUser = user.id"
          />
        </div>
        <small v-if="submitted && !form.idUser" :class="dialogErrorClass">Wybierz użytkownika.</small>
      </div>
      <template v-if="form.type === 'LAPTOP'">
        <div v-for="field in SPEC" :key="field.key" class="flex flex-col gap-1">
          <label :for="`computer-${field.key}`" :class="dialogLabelClass">{{ field.label }}</label>
          <InputText
            :id="`computer-${field.key}`"
            v-model="form[field.key]"
            :placeholder="field.placeholder"
            :maxlength="field.max"
          />
        </div>
      </template>
      <div class="flex flex-col gap-1">
        <label for="computer-info" :class="dialogLabelClass">Informacje</label>
        <Textarea id="computer-info" v-model="form.info" rows="2" auto-resize />
      </div>
    </form>
    <template #footer>
      <Button label="Anuluj" text severity="secondary" @click="visible = false" />
      <Button :label="computer ? 'Zapisz' : 'Dodaj komputer'" :loading="saving" @click="save" />
    </template>
  </Dialog>
</template>
