<script setup lang="ts">
  /** Proste okno dodania pozycji (jedno albo dwa pola tekstowe), np. „Nowa etykieta”. */
  import { ptFieldInputText } from '@/config/formFieldPt';
  import { dialogClass, dialogLabelClass, dialogPt, useDialogPosition } from '@/config/dialogPt';
  import { ref, watch } from 'vue';

  const visible = defineModel<boolean>('visible', { default: false });

  const props = defineProps({
    msg: {
      type: String,
      required: true,
      default: 'NO MESSAGE',
    },
    label1: {
      type: String,
      required: false,
      default: 'label1',
    },
    label2: {
      type: String,
      required: false,
      default: 'label2',
    },
    value1: {
      type: String,
      required: false,
      default: '',
    },
    value2: {
      type: String,
      required: false,
      default: '',
    },
  });
  const emit = defineEmits<{
    (e: 'save', in1: string, in2: string): void;
    (e: 'cancel'): void;
  }>();

  const position = useDialogPosition();
  const input1 = ref<string>(props.value1);
  const input2 = ref<string>(props.value2);

  watch(
    () => props.value1,
    newValue => {
      input1.value = newValue;
    },
    { immediate: true }
  );
  watch(
    () => props.value2,
    newValue => {
      input2.value = newValue;
    },
    { immediate: true }
  );

  const save = () => {
    emit('save', input1.value, input2.value);
    input1.value = '';
    input2.value = '';
  };

  const cancel = () => {
    emit('cancel');
  };
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    :header="msg"
    :position="position"
    :draggable="false"
    :class="[dialogClass, 'max-w-md']"
    :pt="dialogPt"
  >
    <div class="flex flex-col gap-1.5">
      <label :class="dialogLabelClass" for="add-dialog-input1">{{ label1 }}</label>
      <InputText id="add-dialog-input1" v-model="input1" :pt="ptFieldInputText" autofocus @keydown.enter="save" />
    </div>
    <div v-if="label2 !== 'label2'" class="flex flex-col gap-1.5">
      <label :class="dialogLabelClass" for="add-dialog-input2">{{ label2 }}</label>
      <InputText id="add-dialog-input2" v-model="input2" :pt="ptFieldInputText" />
    </div>
    <template #footer>
      <Button label="Anuluj" text severity="secondary" @click="cancel" />
      <Button label="Zapisz" @click="save" />
    </template>
  </Dialog>
</template>
