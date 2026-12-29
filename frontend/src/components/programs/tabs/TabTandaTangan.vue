<script setup>
import { reactive, watch, ref } from 'vue';
import { useToast } from '../../../composables/useToast';
import programDetailService from '../../../services/programDetail.service';

const props = defineProps({
  program: { type: Object, required: true },
  isAdmin: { type: Boolean, default: false },
});

const emit = defineEmits(['saved']);
const toast = useToast();
const isSubmitting = ref(false);

const form = reactive({
  jabatanTtd: '',
  namaTtd: '',
  kotaTtd: '',
  tanggalTtd: '',
});

function toDateInputValue(value) {
  if (!value) return '';
  return String(value).slice(0, 10);
}

watch(
  () => props.program,
  (p) => {
    const source = p?.signature || {};
    form.jabatanTtd = source.jabatanTtd || '';
    form.namaTtd = source.namaTtd || '';
    form.kotaTtd = source.kotaTtd || '';
    form.tanggalTtd = toDateInputValue(source.tanggalTtd);
  },
  { immediate: true },
);

async function handleSubmit() {
  if (!props.isAdmin || isSubmitting.value) return;

  const payload = {
    jabatanTtd: String(form.jabatanTtd || '').trim(),
    namaTtd: String(form.namaTtd || '').trim(),
    kotaTtd: String(form.kotaTtd || '').trim(),
    tanggalTtd: form.tanggalTtd || null,
  };

  isSubmitting.value = true;
  try {
    await programDetailService.saveSignature(props.program.id, payload);
    toast.success('Data tanda tangan berhasil disimpan');
    emit('saved');
  } catch (err) {
    toast.error(err.response?.data?.message || 'Gagal menyimpan data tanda tangan');
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <form class="tab-form" @submit.prevent="handleSubmit">
    <div class="form-grid">
      <label class="field">
        <span class="field-label">Jabatan</span>
        <input v-model="form.jabatanTtd" type="text" :disabled="!isAdmin || isSubmitting" />
      </label>
      <label class="field">
        <span class="field-label">Nama</span>
        <input v-model="form.namaTtd" type="text" :disabled="!isAdmin || isSubmitting" />
      </label>
      <label class="field">
        <span class="field-label">Kota</span>
        <input v-model="form.kotaTtd" type="text" :disabled="!isAdmin || isSubmitting" />
      </label>
      <label class="field">
        <span class="field-label">Tanggal</span>
        <input v-model="form.tanggalTtd" type="date" :disabled="!isAdmin || isSubmitting" />
      </label>
    </div>

    <button v-if="isAdmin" type="submit" class="btn-primary" :disabled="isSubmitting">
      {{ isSubmitting ? 'Menyimpan...' : 'Simpan Tanda Tangan' }}
    </button>
  </form>
</template>

<style scoped>
.tab-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--space-4);
}

.field {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.field-label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-ink-700);
}

.field input {
  padding: var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  font-size: var(--text-sm);
  font-family: var(--font-body);
}

.field input:disabled {
  background: var(--color-surface-muted);
  color: var(--color-ink-500);
}

.field input:focus {
  border-color: var(--color-primary-500);
  outline: none;
  box-shadow: 0 0 0 3px var(--color-primary-100);
}

.btn-primary {
  align-self: flex-start;
  padding: var(--space-3) var(--space-6);
  background: var(--color-primary-600);
  color: white;
  border: none;
  border-radius: var(--radius-sm);
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}

.btn-primary:hover:not(:disabled) {
  background: var(--color-primary-700);
}

.btn-primary:disabled {
  background: var(--color-ink-300);
  cursor: not-allowed;
}
</style>
