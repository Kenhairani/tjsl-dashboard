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
  nomorProposal: '',
  tanggalProposal: '',
  asalProposal: '',
  tanggalPersetujuan: '',
  catatanTambahan: '',
  catatanTindakLanjut: '',
  nominalBantuan: '',
  nomorPersetujuan: '',
  tahunPersetujuan: '',
});

function isEmptyValue(value) {
  return value === '' || value === null || value === undefined;
}

function toDateInputValue(value) {
  if (!value) return '';
  return String(value).slice(0, 10);
}

function handleYearInput(event) {
  form.tahunPersetujuan = event.target.value.replace(/\D/g, '').slice(0, 4);
}

watch(
  () => form.tanggalPersetujuan,
  (val) => {
    if (val && !form.tahunPersetujuan) {
      form.tahunPersetujuan = String(val).slice(0, 4);
    }
  },
);

watch(
  () => props.program,
  (p) => {
    const source = p?.proposal || {};
    form.nomorProposal = source.nomorProposal || '';
    form.tanggalProposal = toDateInputValue(source.tanggalProposal);
    form.asalProposal = source.asalProposal || '';
    form.tanggalPersetujuan = toDateInputValue(source.tanggalPersetujuan);
    form.catatanTambahan = source.catatanTambahan || '';
    form.catatanTindakLanjut = source.catatanTindakLanjut || '';
    form.nominalBantuan = source.nominalBantuan ?? '';
    form.nomorPersetujuan = source.nomorPersetujuan || '';
    form.tahunPersetujuan = source.tahunPersetujuan != null ? String(source.tahunPersetujuan) : '';
  },
  { immediate: true },
);

async function handleSubmit() {
  if (!props.isAdmin || isSubmitting.value) return;

  if (
    form.tanggalProposal &&
    form.tanggalPersetujuan &&
    form.tanggalPersetujuan < form.tanggalProposal
  ) {
    toast.error('Tanggal persetujuan tidak boleh lebih awal dari tanggal proposal');
    return;
  }

  const trimmedTahun = String(form.tahunPersetujuan || '').trim();
  if (trimmedTahun !== '') {
    const tahun = Number(trimmedTahun);
    if (trimmedTahun.length !== 4 || !Number.isInteger(tahun) || tahun < 2000 || tahun > 2100) {
      toast.error('Tahun persetujuan harus berupa 4 digit tahun yang valid (2000–2100)');
      return;
    }
  }

  if (!isEmptyValue(form.nominalBantuan)) {
    const nominal = Number(form.nominalBantuan);
    if (!Number.isFinite(nominal) || nominal < 0) {
      toast.error('Nominal bantuan harus berupa angka valid dan tidak boleh negatif');
      return;
    }
  }

  const payload = {
    nomorProposal: String(form.nomorProposal || '').trim(),
    tanggalProposal: form.tanggalProposal || null,
    asalProposal: String(form.asalProposal || '').trim(),
    tanggalPersetujuan: form.tanggalPersetujuan || null,
    catatanTambahan: String(form.catatanTambahan || '').trim(),
    catatanTindakLanjut: String(form.catatanTindakLanjut || '').trim(),
    nominalBantuan: isEmptyValue(form.nominalBantuan) ? null : Number(form.nominalBantuan),
    nomorPersetujuan: String(form.nomorPersetujuan || '').trim(),
    tahunPersetujuan: trimmedTahun === '' ? null : Number(trimmedTahun),
  };

  isSubmitting.value = true;
  try {
    await programDetailService.saveProposal(props.program.id, payload);
    toast.success('Data proposal & persetujuan berhasil disimpan');
    emit('saved');
  } catch (err) {
    toast.error(err.response?.data?.message || 'Gagal menyimpan data proposal');
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <form class="tab-form" @submit.prevent="handleSubmit">
    <div class="form-grid">
      <label class="field">
        <span class="field-label">Nomor Proposal</span>
        <input v-model="form.nomorProposal" type="text" :disabled="!isAdmin || isSubmitting" />
      </label>
      <label class="field">
        <span class="field-label">Tanggal Proposal</span>
        <input v-model="form.tanggalProposal" type="date" :disabled="!isAdmin || isSubmitting" />
      </label>
      <label class="field">
        <span class="field-label">Asal Proposal</span>
        <input v-model="form.asalProposal" type="text" :disabled="!isAdmin || isSubmitting" placeholder="mis. Sekolah Negeri, Yayasan" />
      </label>
      <label class="field">
        <span class="field-label">Tanggal Persetujuan</span>
        <input
          v-model="form.tanggalPersetujuan"
          type="date"
          :min="form.tanggalProposal || undefined"
          :disabled="!isAdmin || isSubmitting"
        />
      </label>
      <label class="field">
        <span class="field-label">Nomor Persetujuan</span>
        <input v-model="form.nomorPersetujuan" type="text" :disabled="!isAdmin || isSubmitting" />
      </label>
      <label class="field">
        <span class="field-label">Tahun Persetujuan</span>
        <input
          :value="form.tahunPersetujuan"
          type="text"
          inputmode="numeric"
          maxlength="4"
          placeholder="mis. 2026"
          :disabled="!isAdmin || isSubmitting"
          @input="handleYearInput"
        />
      </label>
      <label class="field">
        <span class="field-label">Nominal Bantuan (Rp)</span>
        <input
          v-model="form.nominalBantuan"
          type="number"
          min="0"
          step="any"
          placeholder="mis. 25000000"
          :disabled="!isAdmin || isSubmitting"
          @wheel.prevent
        />
      </label>
      <label class="field field--full">
        <span class="field-label">Catatan Tambahan</span>
        <textarea v-model="form.catatanTambahan" rows="2" :disabled="!isAdmin || isSubmitting"></textarea>
      </label>
      <label class="field field--full">
        <span class="field-label">Catatan Tindak Lanjut</span>
        <textarea v-model="form.catatanTindakLanjut" rows="2" :disabled="!isAdmin || isSubmitting"></textarea>
      </label>
    </div>

    <button v-if="isAdmin" type="submit" class="btn-primary" :disabled="isSubmitting">
      {{ isSubmitting ? 'Menyimpan...' : 'Simpan Data Proposal' }}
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
