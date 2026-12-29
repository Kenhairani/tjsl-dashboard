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
  jumlahUsulanBantuan: '',
  uraianPermohonan: '',
  jenisProgramDetail: '',
  disposisiReferensi: '',
  jumlahBantuan: '',
  termin1: '',
});

function isEmptyValue(value) {
  return value === '' || value === null || value === undefined;
}

watch(
  () => props.program,
  (p) => {
    const source = p?.request || {};
    Object.keys(form).forEach((key) => {
      form[key] = source[key] ?? '';
    });
  },
  { immediate: true },
);

async function handleSubmit() {
  if (!props.isAdmin || isSubmitting.value) return;

  if (!isEmptyValue(form.jumlahUsulanBantuan)) {
    const usulan = Number(form.jumlahUsulanBantuan);
    if (!Number.isFinite(usulan) || usulan < 0) {
      toast.error('Jumlah usulan bantuan harus berupa angka valid dan tidak boleh negatif');
      return;
    }
  }

  if (!isEmptyValue(form.jumlahBantuan)) {
    const bantuan = Number(form.jumlahBantuan);
    if (!Number.isFinite(bantuan) || bantuan < 0) {
      toast.error('Jumlah bantuan disetujui harus berupa angka valid dan tidak boleh negatif');
      return;
    }
  }

  if (!isEmptyValue(form.termin1)) {
    const termin = Number(form.termin1);
    if (!Number.isFinite(termin) || termin < 0) {
      toast.error('Nominal Termin 1 harus berupa angka valid dan tidak boleh negatif');
      return;
    }
  }

  if (
    !isEmptyValue(form.termin1) &&
    !isEmptyValue(form.jumlahBantuan) &&
    Number(form.termin1) > Number(form.jumlahBantuan)
  ) {
    toast.error('Nominal Termin 1 tidak boleh lebih besar dari Jumlah Bantuan Disetujui');
    return;
  }

  const payload = {
    jumlahUsulanBantuan: isEmptyValue(form.jumlahUsulanBantuan) ? null : Number(form.jumlahUsulanBantuan),
    jumlahBantuan: isEmptyValue(form.jumlahBantuan) ? null : Number(form.jumlahBantuan),
    termin1: isEmptyValue(form.termin1) ? null : Number(form.termin1),
    jenisProgramDetail: String(form.jenisProgramDetail || '').trim(),
    uraianPermohonan: String(form.uraianPermohonan || '').trim(),
    disposisiReferensi: String(form.disposisiReferensi || '').trim(),
  };

  isSubmitting.value = true;
  try {
    await programDetailService.saveRequest(props.program.id, payload);
    toast.success('Data permohonan & bantuan berhasil disimpan');
    emit('saved');
  } catch (err) {
    toast.error(err.response?.data?.message || 'Gagal menyimpan data permohonan');
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <form class="tab-form" @submit.prevent="handleSubmit">
    <div class="form-grid">
      <label class="field">
        <span class="field-label">Jumlah Usulan Bantuan (Rp)</span>
        <input
          v-model="form.jumlahUsulanBantuan"
          type="number"
          min="0"
          step="any"
          placeholder="mis. 25000000"
          :disabled="!isAdmin || isSubmitting"
          @wheel.prevent
        />
      </label>
      <label class="field">
        <span class="field-label">Jumlah Bantuan Disetujui (Rp)</span>
        <input
          v-model="form.jumlahBantuan"
          type="number"
          min="0"
          step="any"
          placeholder="mis. 25000000"
          :disabled="!isAdmin || isSubmitting"
          @wheel.prevent
        />
      </label>
      <label class="field">
        <span class="field-label">Termin 1 (Rp)</span>
        <input
          v-model="form.termin1"
          type="number"
          min="0"
          step="any"
          placeholder="mis. 15000000"
          :disabled="!isAdmin || isSubmitting"
          @wheel.prevent
        />
      </label>
      <label class="field">
        <span class="field-label">Jenis Program (Detail)</span>
        <input v-model="form.jenisProgramDetail" type="text" :disabled="!isAdmin || isSubmitting" />
      </label>
      <label class="field field--full">
        <span class="field-label">Uraian Permohonan</span>
        <textarea v-model="form.uraianPermohonan" rows="3" :disabled="!isAdmin || isSubmitting"></textarea>
      </label>
      <label class="field field--full">
        <span class="field-label">Disposisi Atasan / Referensi</span>
        <textarea v-model="form.disposisiReferensi" rows="2" :disabled="!isAdmin || isSubmitting"></textarea>
      </label>
    </div>

    <button v-if="isAdmin" type="submit" class="btn-primary" :disabled="isSubmitting">
      {{ isSubmitting ? 'Menyimpan...' : 'Simpan Data Permohonan' }}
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

.field input[type='number']::-webkit-outer-spin-button,
.field input[type='number']::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.field input[type='number'] {
  -moz-appearance: textfield;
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
