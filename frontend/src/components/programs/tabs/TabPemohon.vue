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
  namaPemohon: '',
  alamat: '',
  npwp: '',
  telepon: '',
  penanggungJawab: '',
  nik: '',
  jabatanPj: '',
});

function handleNikInput(event) {
  const cleaned = event.target.value.replace(/\D/g, '').slice(0, 16);
  form.nik = cleaned;
  event.target.value = cleaned;
}

function handlePhoneInput(event) {
  const cleaned = event.target.value.replace(/[^0-9+\-\s]/g, '').slice(0, 20);
  form.telepon = cleaned;
  event.target.value = cleaned;
}

function handleNpwpInput(event) {
  const cleaned = event.target.value.replace(/\D/g, '').slice(0, 16);
  form.npwp = cleaned;
  event.target.value = cleaned;
}

watch(
  () => props.program,
  (p) => {
    const source = p?.applicant || {};
    Object.keys(form).forEach((key) => {
      const value = source[key] != null ? String(source[key]) : '';
      form[key] = key === 'npwp' ? value.replace(/\D/g, '').slice(0, 16) : value;
    });
  },
  { immediate: true },
);

async function handleSubmit() {
  if (!props.isAdmin || isSubmitting.value) return;

  const payload = Object.fromEntries(
    Object.entries(form).map(([k, v]) => [k, String(v).trim()]),
  );

  if (payload.nik && !/^\d{16}$/.test(payload.nik)) {
    toast.error('NIK harus terdiri dari 16 digit angka');
    return;
  }

  if (payload.telepon) {
    const digits = payload.telepon.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 15) {
      toast.error('Nomor telepon harus terdiri dari 8–15 digit angka');
      return;
    }
  }

  payload.npwp = payload.npwp.replace(/\D/g, '');
  if (payload.npwp && !/^\d{15,16}$/.test(payload.npwp)) {
    toast.error('NPWP harus terdiri dari 15 atau 16 digit angka tanpa titik/strip');
    return;
  }

  isSubmitting.value = true;
  try {
    await programDetailService.saveApplicant(props.program.id, payload);
    toast.success('Data pemohon berhasil disimpan');
    emit('saved');
  } catch (err) {
    toast.error(err.response?.data?.message || 'Gagal menyimpan data pemohon');
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <form class="tab-form" @submit.prevent="handleSubmit">
    <div class="form-grid">
      <label class="field field--full">
        <span class="field-label">Nama Pemohon</span>
        <input v-model="form.namaPemohon" type="text" :disabled="!isAdmin || isSubmitting" />
      </label>
      <label class="field field--full">
        <span class="field-label">Alamat</span>
        <textarea v-model="form.alamat" rows="2" :disabled="!isAdmin || isSubmitting"></textarea>
      </label>
      <label class="field">
        <span class="field-label">NPWP</span>
        <input
          :value="form.npwp"
          type="text"
          inputmode="numeric"
          placeholder="15 atau 16 digit angka"
          :disabled="!isAdmin || isSubmitting"
          @input="handleNpwpInput"
        />
      </label>
      <label class="field">
        <span class="field-label">Telepon</span>
        <input
          :value="form.telepon"
          type="text"
          inputmode="tel"
          maxlength="20"
          placeholder="mis. 081234567890"
          :disabled="!isAdmin || isSubmitting"
          @input="handlePhoneInput"
        />
      </label>
      <label class="field">
        <span class="field-label">Penanggung Jawab</span>
        <input v-model="form.penanggungJawab" type="text" :disabled="!isAdmin || isSubmitting" />
      </label>
      <label class="field">
        <span class="field-label">NIK</span>
        <input
          :value="form.nik"
          type="text"
          inputmode="numeric"
          maxlength="16"
          placeholder="16 digit angka"
          :disabled="!isAdmin || isSubmitting"
          @input="handleNikInput"
        />
      </label>
      <label class="field">
        <span class="field-label">Jabatan PJ</span>
        <input v-model="form.jabatanPj" type="text" :disabled="!isAdmin || isSubmitting" />
      </label>
    </div>

    <button v-if="isAdmin" type="submit" class="btn-primary" :disabled="isSubmitting">
      {{ isSubmitting ? 'Menyimpan...' : 'Simpan Data Pemohon' }}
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
