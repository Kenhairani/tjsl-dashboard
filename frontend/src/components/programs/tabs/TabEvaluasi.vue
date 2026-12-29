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
  programInduk: '',
  sasaranSdgs: '',
  manfaatBeneficiaries: '',
  manfaatPlnTpb: '',
});

watch(
  () => props.program,
  (p) => {
    const source = p?.impactEvaluation || {};
    Object.keys(form).forEach((key) => {
      form[key] = source[key] || '';
    });
  },
  { immediate: true },
);

async function handleSubmit() {
  if (!props.isAdmin || isSubmitting.value) return;

  const payload = {
    programInduk: String(form.programInduk || '').trim(),
    sasaranSdgs: String(form.sasaranSdgs || '').trim(),
    manfaatBeneficiaries: String(form.manfaatBeneficiaries || '').trim(),
    manfaatPlnTpb: String(form.manfaatPlnTpb || '').trim(),
  };

  isSubmitting.value = true;
  try {
    await programDetailService.saveEvaluation(props.program.id, payload);
    toast.success('Data evaluasi & dampak berhasil disimpan');
    emit('saved');
  } catch (err) {
    toast.error(err.response?.data?.message || 'Gagal menyimpan data evaluasi');
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <form class="tab-form" @submit.prevent="handleSubmit">
    <div class="form-grid">
      <label class="field field--full">
        <span class="field-label">Program Induk</span>
        <input v-model="form.programInduk" type="text" :disabled="!isAdmin || isSubmitting" />
      </label>
      <label class="field field--full">
        <span class="field-label">Sasaran SDG's</span>
        <textarea v-model="form.sasaranSdgs" rows="2" :disabled="!isAdmin || isSubmitting"></textarea>
      </label>
      <label class="field field--full">
        <span class="field-label">Manfaat untuk Beneficiaries (Indikator)</span>
        <textarea v-model="form.manfaatBeneficiaries" rows="3" :disabled="!isAdmin || isSubmitting"></textarea>
      </label>
      <label class="field field--full">
        <span class="field-label">Manfaat untuk PLN (TPB)</span>
        <textarea v-model="form.manfaatPlnTpb" rows="3" :disabled="!isAdmin || isSubmitting"></textarea>
      </label>
    </div>

    <button v-if="isAdmin" type="submit" class="btn-primary" :disabled="isSubmitting">
      {{ isSubmitting ? 'Menyimpan...' : 'Simpan Data Evaluasi' }}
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

.field--full {
  grid-column: 1 / -1;
}

.field-label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-ink-700);
}

.field input,
.field textarea {
  padding: var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  font-size: var(--text-sm);
  font-family: var(--font-body);
  resize: vertical;
}

.field input:disabled,
.field textarea:disabled {
  background: var(--color-surface-muted);
  color: var(--color-ink-500);
}

.field input:focus,
.field textarea:focus {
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
