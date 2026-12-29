<script setup>
import { reactive, ref, computed, watch } from 'vue';

const props = defineProps({
  initialData: { type: Object, default: null },
  isSubmitting: { type: Boolean, default: false },
  submitLabel: { type: String, default: 'Simpan' },
});

const emit = defineEmits(['submit']);

const form = reactive({
  tahun: String(new Date().getFullYear()),
  noSurat: '',
  jenisProgram: '',
  judulProgram: '',
  unitPelaksana: '',
  pilarPembangunan: '',
  kegiatanUtama: '',
  subKegiatanUtama: '',
  satuanUkur: '',
  jumlahOutput: '',
  pmLakiLaki: '',
  pmPerempuan: '',
  lembagaPemohon: '',
  bulanRealisasi: '',
});

const errors = reactive({});

function isEmptyValue(val) {
  return val === '' || val === null || val === undefined;
}

function handleYearInput(event) {
  form.tahun = event.target.value.replace(/\D/g, '').slice(0, 4);
}

watch(
  () => props.initialData,
  (data) => {
    if (!data) return;
    Object.keys(form).forEach((key) => {
      if (data[key] !== undefined && data[key] !== null) {
        form[key] = key === 'tahun' ? String(data[key]) : data[key];
      }
    });
  },
  { immediate: true },
);

const steps = [
  { key: 'dasar', label: 'Informasi Dasar' },
  { key: 'kegiatan', label: 'Kegiatan' },
  { key: 'manfaat', label: 'Penerima Manfaat' },
  { key: 'konfirmasi', label: 'Konfirmasi' },
];
const currentStep = ref(0);

function validateStep1() {
  let ok = true;
  const tahunNum = Number(form.tahun);
  if (!form.tahun || form.tahun.length !== 4 || !Number.isInteger(tahunNum) || tahunNum < 2000 || tahunNum > 2100) {
    errors.tahun = 'Tahun harus diisi dengan 4 digit angka yang valid (2000–2100)';
    ok = false;
  } else {
    delete errors.tahun;
  }

  if (!String(form.jenisProgram || '').trim()) {
    errors.jenisProgram = 'Jenis program wajib diisi';
    ok = false;
  } else {
    delete errors.jenisProgram;
  }

  const trimmedJudul = String(form.judulProgram || '').trim();
  if (!trimmedJudul) {
    errors.judulProgram = 'Judul program wajib diisi';
    ok = false;
  } else if (trimmedJudul.length > 500) {
    errors.judulProgram = 'Judul program maksimal 500 karakter';
    ok = false;
  } else {
    delete errors.judulProgram;
  }

  return ok;
}

function validateStep2() {
  let ok = true;
  if (!isEmptyValue(form.jumlahOutput)) {
    const val = Number(form.jumlahOutput);
    if (!Number.isFinite(val) || val < 0) {
      errors.jumlahOutput = 'Harus berupa angka valid dan tidak boleh negatif';
      ok = false;
    } else {
      delete errors.jumlahOutput;
    }
  } else {
    delete errors.jumlahOutput;
  }

  return ok;
}

function validateStep3() {
  let ok = true;
  if (!isEmptyValue(form.pmLakiLaki)) {
    const val = Number(form.pmLakiLaki);
    if (!Number.isInteger(val) || val < 0) {
      errors.pmLakiLaki = 'Harus berupa bilangan bulat dan tidak boleh negatif';
      ok = false;
    } else {
      delete errors.pmLakiLaki;
    }
  } else {
    delete errors.pmLakiLaki;
  }

  if (!isEmptyValue(form.pmPerempuan)) {
    const val = Number(form.pmPerempuan);
    if (!Number.isInteger(val) || val < 0) {
      errors.pmPerempuan = 'Harus berupa bilangan bulat dan tidak boleh negatif';
      ok = false;
    } else {
      delete errors.pmPerempuan;
    }
  } else {
    delete errors.pmPerempuan;
  }

  return ok;
}

function goNext() {
  if (props.isSubmitting) return;
  if (currentStep.value === 0 && !validateStep1()) return;
  if (currentStep.value === 1 && !validateStep2()) return;
  if (currentStep.value === 2 && !validateStep3()) return;
  if (currentStep.value < steps.length - 1) currentStep.value += 1;
}

function goBack() {
  if (props.isSubmitting) return;
  if (currentStep.value > 0) currentStep.value -= 1;
}

function goToStep(idx) {
  if (props.isSubmitting) return;
  if (idx < currentStep.value) currentStep.value = idx;
}

const summaryRows = computed(() => [
  { label: 'Tahun', value: form.tahun },
  { label: 'No Surat', value: String(form.noSurat || '').trim() || '-' },
  { label: 'Jenis Program', value: String(form.jenisProgram || '').trim() },
  { label: 'Judul Program', value: String(form.judulProgram || '').trim() },
  { label: 'Unit Pelaksana', value: String(form.unitPelaksana || '').trim() || '-' },
  { label: 'Lembaga Pemohon', value: String(form.lembagaPemohon || '').trim() || '-' },
  { label: 'Pilar Pembangunan', value: String(form.pilarPembangunan || '').trim() || '-' },
  { label: 'Kegiatan Utama', value: String(form.kegiatanUtama || '').trim() || '-' },
  { label: 'Sub Kegiatan Utama', value: String(form.subKegiatanUtama || '').trim() || '-' },
  { label: 'Satuan Ukur', value: String(form.satuanUkur || '').trim() || '-' },
  { label: 'Jumlah Output', value: isEmptyValue(form.jumlahOutput) ? '-' : String(form.jumlahOutput) },
  { label: 'Bulan Realisasi', value: String(form.bulanRealisasi || '').trim() || '-' },
  { label: 'PM Laki-laki', value: isEmptyValue(form.pmLakiLaki) ? '0' : String(form.pmLakiLaki) },
  { label: 'PM Perempuan', value: isEmptyValue(form.pmPerempuan) ? '0' : String(form.pmPerempuan) },
]);

function handleSubmit() {
  if (props.isSubmitting) return;

  if (currentStep.value < steps.length - 1) {
    goNext();
    return;
  }

  if (!validateStep1()) {
    currentStep.value = 0;
    return;
  }
  if (!validateStep2()) {
    currentStep.value = 1;
    return;
  }
  if (!validateStep3()) {
    currentStep.value = 2;
    return;
  }

  const payload = { ...form };
  const textKeys = [
    'noSurat',
    'jenisProgram',
    'judulProgram',
    'unitPelaksana',
    'pilarPembangunan',
    'kegiatanUtama',
    'subKegiatanUtama',
    'satuanUkur',
    'lembagaPemohon',
    'bulanRealisasi',
  ];
  textKeys.forEach((key) => {
    payload[key] = typeof payload[key] === 'string' ? payload[key].trim() : payload[key];
  });

  ['jumlahOutput', 'pmLakiLaki', 'pmPerempuan'].forEach((key) => {
    payload[key] = isEmptyValue(payload[key]) ? null : Number(payload[key]);
  });
  payload.tahun = Number(payload.tahun);

  emit('submit', payload);
}
</script>

<template>
  <div class="program-wizard">
    <nav class="wizard-steps">
      <button
        v-for="(step, idx) in steps"
        :key="step.key"
        type="button"
        class="wizard-step"
        :class="{ active: idx === currentStep, done: idx < currentStep }"
        :disabled="isSubmitting || idx > currentStep"
        @click="goToStep(idx)"
      >
        <span class="step-circle">
          <svg v-if="idx < currentStep" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3"><path d="M20 6 9 17l-5-5" /></svg>
          <template v-else>{{ idx + 1 }}</template>
        </span>
        <span class="step-name">{{ step.label }}</span>
      </button>
    </nav>

    <form class="wizard-form" @submit.prevent="handleSubmit" novalidate>
      <div v-show="currentStep === 0" class="form-section">
        <div class="form-grid">
          <label class="field">
            <span class="field-label">Tahun <span class="required">*</span></span>
            <input
              :value="form.tahun"
              type="text"
              inputmode="numeric"
              maxlength="4"
              placeholder="mis. 2026"
              :disabled="isSubmitting"
              @input="handleYearInput"
            />
            <span v-if="errors.tahun" class="field-error">{{ errors.tahun }}</span>
          </label>
          <label class="field">
            <span class="field-label">No Surat</span>
            <input v-model="form.noSurat" type="text" :disabled="isSubmitting" placeholder="Opsional" />
          </label>
          <label class="field">
            <span class="field-label">Jenis Program <span class="required">*</span></span>
            <input v-model="form.jenisProgram" type="text" :disabled="isSubmitting" placeholder="mis. Pendidikan, Lingkungan, UMKM" />
            <span v-if="errors.jenisProgram" class="field-error">{{ errors.jenisProgram }}</span>
          </label>
          <label class="field field--full">
            <span class="field-label">Judul Program <span class="required">*</span></span>
            <input v-model="form.judulProgram" type="text" :disabled="isSubmitting" />
            <span v-if="errors.judulProgram" class="field-error">{{ errors.judulProgram }}</span>
          </label>
          <label class="field">
            <span class="field-label">Unit Pelaksana</span>
            <input v-model="form.unitPelaksana" type="text" :disabled="isSubmitting" placeholder="mis. UPT BTA" />
          </label>
          <label class="field">
            <span class="field-label">Lembaga Pemohon</span>
            <input v-model="form.lembagaPemohon" type="text" :disabled="isSubmitting" />
          </label>
        </div>
      </div>

      <div v-show="currentStep === 1" class="form-section">
        <div class="form-grid">
          <label class="field">
            <span class="field-label">Pilar Pembangunan</span>
            <input v-model="form.pilarPembangunan" type="text" :disabled="isSubmitting" />
          </label>
          <label class="field">
            <span class="field-label">Kegiatan Utama</span>
            <input v-model="form.kegiatanUtama" type="text" :disabled="isSubmitting" />
          </label>
          <label class="field">
            <span class="field-label">Sub Kegiatan Utama</span>
            <input v-model="form.subKegiatanUtama" type="text" :disabled="isSubmitting" />
          </label>
          <label class="field">
            <span class="field-label">Satuan Ukur</span>
            <input v-model="form.satuanUkur" type="text" :disabled="isSubmitting" placeholder="mis. Paket, Unit" />
          </label>
          <label class="field">
            <span class="field-label">Jumlah Output</span>
            <input
              v-model="form.jumlahOutput"
              type="number"
              min="0"
              step="any"
              :disabled="isSubmitting"
              @wheel.prevent
            />
            <span v-if="errors.jumlahOutput" class="field-error">{{ errors.jumlahOutput }}</span>
          </label>
          <label class="field">
            <span class="field-label">Bulan Realisasi</span>
            <input v-model="form.bulanRealisasi" type="text" :disabled="isSubmitting" placeholder="mis. Juni" />
          </label>
        </div>
      </div>

      <div v-show="currentStep === 2" class="form-section">
        <div class="form-grid">
          <label class="field">
            <span class="field-label">PM Laki-laki</span>
            <input
              v-model="form.pmLakiLaki"
              type="number"
              min="0"
              step="1"
              :disabled="isSubmitting"
              @wheel.prevent
            />
            <span v-if="errors.pmLakiLaki" class="field-error">{{ errors.pmLakiLaki }}</span>
          </label>
          <label class="field">
            <span class="field-label">PM Perempuan</span>
            <input
              v-model="form.pmPerempuan"
              type="number"
              min="0"
              step="1"
              :disabled="isSubmitting"
              @wheel.prevent
            />
            <span v-if="errors.pmPerempuan" class="field-error">{{ errors.pmPerempuan }}</span>
          </label>
        </div>
      </div>

      <div v-show="currentStep === 3" class="form-section">
        <p class="confirm-intro">Periksa kembali data di bawah sebelum menyimpan.</p>
        <dl class="summary-list">
          <div v-for="row in summaryRows" :key="row.label" class="summary-row">
            <dt>{{ row.label }}</dt>
            <dd>{{ row.value }}</dd>
          </div>
        </dl>
      </div>

      <p class="form-note">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink:0">
          <circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" />
        </svg>
        Data Pemohon, Proposal, Persetujuan, Permohonan, Evaluasi Dampak, dan Tanda Tangan
        diisi terpisah lewat halaman Detail Program setelah program ini disimpan.
      </p>

      <div class="wizard-actions">
        <button
          v-if="currentStep > 0"
          type="button"
          class="btn-secondary"
          :disabled="isSubmitting"
          @click="goBack"
        >
          ← Sebelumnya
        </button>
        <button
          v-if="currentStep < steps.length - 1"
          type="button"
          class="btn-primary btn-next"
          :disabled="isSubmitting"
          @click="goNext"
        >
          Lanjut →
        </button>
        <button
          v-else
          type="submit"
          class="btn-primary btn-next"
          :disabled="isSubmitting"
        >
          {{ isSubmitting ? 'Menyimpan...' : submitLabel }}
        </button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.program-wizard {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.wizard-steps {
  display: flex;
  gap: var(--space-2);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--space-3);
  overflow-x: auto;
}

.wizard-step {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  background: none;
  border: none;
  border-radius: var(--radius-md);
  white-space: nowrap;
  cursor: pointer;
}

.wizard-step:not(:disabled):hover {
  background: var(--color-surface-muted);
}

.wizard-step:disabled {
  cursor: default;
}

.step-circle {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 2px solid var(--color-ink-300);
  color: var(--color-ink-500);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--text-xs);
  font-weight: 700;
  flex-shrink: 0;
}

.wizard-step.active .step-circle {
  border-color: var(--color-primary-600);
  color: var(--color-primary-700);
}

.wizard-step.done .step-circle {
  background: var(--color-success-600);
  border-color: var(--color-success-600);
}

.step-name {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-ink-500);
}

.wizard-step.active .step-name {
  color: var(--color-primary-900);
}

.wizard-step.done .step-name {
  color: var(--color-ink-700);
}

.wizard-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.form-section {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--space-6);
  background: var(--color-surface);
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--space-4) var(--space-5);
}

.field {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
}

.field--full {
  grid-column: 1 / -1;
}

.field-label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-ink-700);
}

.required {
  color: var(--color-danger-600);
}

.field input {
  width: 100%;
  box-sizing: border-box;
  padding: var(--space-3) var(--space-4);
  border: 1.5px solid var(--color-border);
  border-radius: var(--radius-md);
  font-size: var(--text-sm);
  font-family: var(--font-body);
  background: var(--color-surface-muted);
}

.field input[type='number']::-webkit-outer-spin-button,
.field input[type='number']::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.field input[type='number'] {
  -moz-appearance: textfield;
}

.field input:focus {
  border-color: var(--color-primary-500);
  outline: none;
  background: var(--color-surface);
  box-shadow: 0 0 0 3px var(--color-primary-100);
}

.field input:disabled {
  opacity: 0.6;
}

.field-error {
  font-size: var(--text-xs);
  color: var(--color-danger-600);
}

.confirm-intro {
  font-size: var(--text-sm);
  color: var(--color-ink-500);
  margin: 0 0 var(--space-4);
}

.summary-list {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: var(--space-4) var(--space-6);
}

.summary-row {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-bottom: var(--space-3);
  border-bottom: 1px solid var(--color-surface-muted);
}

.summary-row dt {
  font-size: var(--text-xs);
  color: var(--color-ink-500);
  font-weight: 600;
}

.summary-row dd {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-ink-900);
  word-break: break-word;
}

.form-note {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  font-size: var(--text-sm);
  color: var(--color-primary-900);
  background: var(--color-primary-50);
  border: 1px solid var(--color-primary-100);
  padding: var(--space-4) var(--space-5);
  border-radius: var(--radius-md);
  margin: 0;
  line-height: 1.5;
}

.wizard-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-3);
}

.btn-next {
  margin-left: auto;
}

.btn-primary {
  padding: var(--space-3) var(--space-6);
  background: var(--color-primary-700);
  color: white;
  border: none;
  border-radius: var(--radius-md);
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}

.btn-primary:hover:not(:disabled) {
  background: var(--color-primary-800);
}

.btn-primary:disabled {
  background: var(--color-ink-300);
  cursor: not-allowed;
}

.btn-secondary {
  padding: var(--space-3) var(--space-6);
  background: var(--color-surface);
  color: var(--color-ink-700);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}

.btn-secondary:hover:not(:disabled) {
  border-color: var(--color-ink-300);
  background: var(--color-surface-muted);
}

.btn-secondary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

@media (max-width: 640px) {
  .wizard-steps {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    padding: 10px;
    overflow-x: visible;
  }

  .wizard-step {
    padding: 8px 10px;
    white-space: normal;
    text-align: left;
    border: 1px solid var(--color-surface-muted);
    background: var(--color-surface-muted);
  }

  .wizard-step.active {
    border-color: var(--color-primary-500);
    background: var(--color-primary-50, #f0faf4);
  }

  .step-name {
    font-size: 12px;
    line-height: 1.25;
  }

  .form-section {
    padding: var(--space-4);
  }

  .form-grid,
  .summary-list {
    grid-template-columns: 1fr;
  }

  .form-note {
    padding: var(--space-3) var(--space-4);
  }

  .wizard-actions {
    flex-wrap: wrap;
  }

  .wizard-actions button {
    flex: 1;
    text-align: center;
  }

  .btn-next {
    margin-left: 0;
  }
}
</style>
