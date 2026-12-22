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
  nomorProposal: '', tanggalProposal: '', asalProposal: '', tanggalPersetujuan: '',
  catatanTambahan: '', catatanTindakLanjut: '', nominalBantuan: '',
  nomorPersetujuan: '', tahunPersetujuan: '',
});

function toDateInputValue(value) {
  if (!value) return '';
  return String(value).slice(0, 10);
}

watch(
  () => props.program,
  (p) => {
    const source = p.proposal || {};
    form.nomorProposal = source.nomorProposal || '';
    form.tanggalProposal = toDateInputValue(source.tanggalProposal);
    form.asalProposal = source.asalProposal || '';
    form.tanggalPersetujuan = toDateInputValue(source.tanggalPersetujuan);
    form.catatanTambahan = source.catatanTambahan || '';
    form.catatanTindakLanjut = source.catatanTindakLanjut || '';
    form.nominalBantuan = source.nominalBantuan || '';
    form.nomorPersetujuan = source.nomorPersetujuan || '';
    form.tahunPersetujuan = source.tahunPersetujuan || '';
  },
  { immediate: true },
);

async function handleSubmit() {
  isSubmitting.value = true;
  try {
    await programDetailService.saveProposal(props.program.id, form);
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
        <input v-model="form.tanggalPersetujuan" type="date" :disabled="!isAdmin || isSubmitting" />
      </label>
      <label class="field">
        <span class="field-label">Nomor Persetujuan</span>
        <input v-model="form.nomorPersetujuan" type="text" :disabled="!isAdmin || isSubmitting" />
      </label>
      <label class="field">
        <span class="field-label">Tahun Persetujuan</span>
        <input v-model="form.tahunPersetujuan" type="number" :disabled="!isAdmin || isSubmitting" />
      </label>
      <label class="field">
        <span class="field-label">Nominal Bantuan (Rp)</span>
        <input v-model="form.nominalBantuan" type="number" :disabled="!isAdmin || isSubmitting" />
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
}

.btn-primary:hover:not(:disabled) {
  background: var(--color-primary-700);
}

.btn-primary:disabled {
  background: var(--color-ink-300);
  cursor: not-allowed;
}
</style>
