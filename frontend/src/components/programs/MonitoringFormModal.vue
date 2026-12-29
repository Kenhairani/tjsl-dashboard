<script setup>
import { reactive, watch, ref, onMounted } from 'vue';
import { useToast } from '../../composables/useToast';
import monitoringService from '../../services/monitoring.service';
import userService from '../../services/user.service';

const props = defineProps({
  show: { type: Boolean, default: false },
  programId: { type: [String, Number], required: true },
  editingItem: { type: Object, default: null },
  defaultPeriode: { type: String, default: 'TAHUN_1_TW_1' },
});

const emit = defineEmits(['close', 'saved']);
const toast = useToast();

const isSubmitting = ref(false);
const users = ref([]);

const form = reactive({
  periode: 'TAHUN_1_TW_1',
  tanggalMonitoring: '',
  petugasId: '',
  hasilMonitoring: '',
  catatan: '',
  tindakLanjut: '',
  dokumenPendukung: '',
});

function resetForm() {
  form.periode = props.defaultPeriode || 'TAHUN_1_TW_1';
  form.tanggalMonitoring = '';
  form.petugasId = '';
  form.hasilMonitoring = '';
  form.catatan = '';
  form.tindakLanjut = '';
  form.dokumenPendukung = '';
}

function isValidHttpUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return ['http:', 'https:'].includes(parsed.protocol) && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

watch(
  [() => props.editingItem, () => props.show, () => props.defaultPeriode],
  ([item, isOpen]) => {
    if (!isOpen) return;

    if (!item) {
      resetForm();
      return;
    }

    form.periode = item.periode || 'TAHUN_1_TW_1';
    form.tanggalMonitoring = item.tanggalMonitoring
      ? String(item.tanggalMonitoring).slice(0, 10)
      : '';
    form.petugasId = item.petugasId || '';
    form.hasilMonitoring = item.hasilMonitoring || '';
    form.catatan = item.catatan || '';
    form.tindakLanjut = item.tindakLanjut || '';
    form.dokumenPendukung = item.dokumenPendukung || '';
  },
  { immediate: true },
);

async function loadUsers() {
  try {
    const response = await userService.getUsers();
    users.value = (response.data?.data || []).filter((u) => u.isActive);
  } catch (err) {
    users.value = [];
  }
}

async function handleSubmit() {
  if (isSubmitting.value) return;

  if (!form.periode) {
    toast.error('Periode monitoring wajib dipilih');
    return;
  }

  if (!form.tanggalMonitoring) {
    toast.error('Tanggal monitoring wajib diisi');
    return;
  }

  if (!form.hasilMonitoring.trim()) {
    toast.error('Hasil monitoring wajib diisi');
    return;
  }

  const trimmedDocUrl = form.dokumenPendukung.trim();
  if (trimmedDocUrl && !isValidHttpUrl(trimmedDocUrl)) {
    toast.error('Format link dokumen pendukung tidak valid. Gunakan http:// atau https://');
    return;
  }

  isSubmitting.value = true;

  try {
    const payload = {
      ...form,
      hasilMonitoring: form.hasilMonitoring.trim(),
      catatan: form.catatan.trim(),
      tindakLanjut: form.tindakLanjut.trim(),
      dokumenPendukung: trimmedDocUrl,
      tanggalMonitoring: form.tanggalMonitoring,
      petugasId: form.petugasId ? Number(form.petugasId) : undefined,
    };

    if (props.editingItem) {
      await monitoringService.updateMonitoring(
        props.editingItem.id,
        payload,
      );
      toast.success('Data monitoring berhasil diperbarui');
    } else {
      await monitoringService.createMonitoring(
        props.programId,
        payload,
      );
      toast.success('Data monitoring berhasil ditambahkan');
    }

    resetForm();
    emit('saved');
  } catch (err) {
    const firstFieldError =
      err.response?.data?.errors?.[0]?.message ||
      err.response?.data?.data?.[0]?.message;

    toast.error(
      firstFieldError ||
        err.response?.data?.message ||
        'Gagal menyimpan data monitoring',
    );
  } finally {
    isSubmitting.value = false;
  }
}

function handleClose() {
  if (isSubmitting.value) return;
  resetForm();
  emit('close');
}

onMounted(loadUsers);
</script>

<template>
  <Teleport to="body">
    <div
      v-if="show"
      class="monitoring-modal-overlay"
      @click.self="handleClose"
    >
      <form
        class="monitoring-modal"
        role="dialog"
        aria-modal="true"
        @submit.prevent="handleSubmit"
      >
        <div class="modal-header">
          <div>
            <h3>
              {{
                editingItem
                  ? 'Edit Data Monitoring'
                  : 'Tambah Data Monitoring'
              }}
            </h3>

            <p>
              Catat perkembangan &amp; keberlanjutan program TJSL per 3 bulan (Triwulan)
            </p>
          </div>

          <button
            type="button"
            class="close-button"
            :disabled="isSubmitting"
            @click="handleClose"
            aria-label="Tutup"
          >
            ×
          </button>
        </div>

        <div class="modal-body">
          <div class="form-grid">
            <label class="field">
              <span class="field-label">
                Periode Monitoring <span class="required">*</span>
              </span>

              <select
                v-model="form.periode"
                :disabled="isSubmitting"
              >
                <optgroup label="Keberlanjutan Tahun ke-1 (Per 3 Bulan)">
                  <option value="TAHUN_1_TW_1">
                    Tahun ke-1 · Triwulan 1 (Bulan 1–3)
                  </option>
                  <option value="TAHUN_1_TW_2">
                    Tahun ke-1 · Triwulan 2 (Bulan 4–6)
                  </option>
                  <option value="TAHUN_1_TW_3">
                    Tahun ke-1 · Triwulan 3 (Bulan 7–9)
                  </option>
                  <option value="TAHUN_1_TW_4">
                    Tahun ke-1 · Triwulan 4 (Bulan 10–12)
                  </option>
                </optgroup>
                <optgroup label="Keberlanjutan Tahun ke-2 (Per 3 Bulan)">
                  <option value="TAHUN_2_TW_1">
                    Tahun ke-2 · Triwulan 1 (Bulan 13–15)
                  </option>
                  <option value="TAHUN_2_TW_2">
                    Tahun ke-2 · Triwulan 2 (Bulan 16–18)
                  </option>
                  <option value="TAHUN_2_TW_3">
                    Tahun ke-2 · Triwulan 3 (Bulan 19–21)
                  </option>
                  <option value="TAHUN_2_TW_4">
                    Tahun ke-2 · Triwulan 4 (Bulan 22–24)
                  </option>
                </optgroup>
                <optgroup label="Periode Umum">
                  <option value="TAHUN_INI">
                    Monitoring Tahun Ini
                  </option>
                  <option value="TAHUN_BERIKUTNYA">
                    Monitoring Tahun Berikutnya
                  </option>
                </optgroup>
              </select>
            </label>

            <label class="field">
              <span class="field-label">
                Tanggal Monitoring <span class="required">*</span>
              </span>

              <input
                v-model="form.tanggalMonitoring"
                type="date"
                :disabled="isSubmitting"
              />
            </label>

            <label class="field field--full">
              <span class="field-label">
                Petugas
                <span class="optional">(Opsional)</span>
              </span>

              <select
                v-model="form.petugasId"
                :disabled="isSubmitting"
              >
                <option value="">
                  — Default: saya sendiri —
                </option>

                <option
                  v-for="u in users"
                  :key="u.id"
                  :value="u.id"
                >
                  {{ u.name }}
                </option>
              </select>
            </label>

            <label class="field field--full">
              <span class="field-label">
                Hasil Monitoring <span class="required">*</span>
              </span>

              <textarea
                v-model="form.hasilMonitoring"
                rows="3"
                placeholder="Tuliskan kondisi &amp; hasil perkembangan program..."
                :disabled="isSubmitting"
              ></textarea>
            </label>

            <label class="field field--full">
              <span class="field-label">
                Catatan
                <span class="optional">(Opsional)</span>
              </span>

              <textarea
                v-model="form.catatan"
                rows="3"
                placeholder="Tuliskan kendala atau catatan lapangan jika ada..."
                :disabled="isSubmitting"
              ></textarea>
            </label>

            <label class="field field--full">
              <span class="field-label">
                Tindak Lanjut
                <span class="optional">(Opsional)</span>
              </span>

              <textarea
                v-model="form.tindakLanjut"
                rows="3"
                placeholder="Tuliskan rencana tindak lanjut..."
                :disabled="isSubmitting"
              ></textarea>
            </label>

            <label class="field field--full">
              <span class="field-label">
                Dokumen Pendukung
                <span class="optional">(Opsional · Link Drive / Laporan)</span>
              </span>

              <input
                v-model="form.dokumenPendukung"
                type="url"
                placeholder="https://..."
                :disabled="isSubmitting"
              />
            </label>
          </div>
        </div>

        <div class="modal-footer">
          <button
            type="button"
            class="btn-secondary"
            :disabled="isSubmitting"
            @click="handleClose"
          >
            Batal
          </button>

          <button
            type="submit"
            class="btn-primary"
            :disabled="isSubmitting"
          >
            {{
              isSubmitting
                ? 'Menyimpan...'
                : 'Simpan'
            }}
          </button>
        </div>
      </form>
    </div>
  </Teleport>
</template>

<style scoped>
.monitoring-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 110000;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 24px;
  background: rgba(17, 65, 48, 0.40);
  overflow-y: auto;
  box-sizing: border-box;
  backdrop-filter: blur(3px);
}

.monitoring-modal {
  width: 100%;
  max-width: 680px;
  max-height: calc(100vh - 48px);
  margin: 0 auto;
  background: var(--color-surface, #ffffff);
  border-radius: 16px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.18);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-sizing: border-box;
  animation: modalSlideDown 0.2s ease-out;
}

@keyframes modalSlideDown {
  from {
    opacity: 0;
    transform: translateY(-12px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.modal-header {
  flex: 0 0 auto;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  padding: 22px 24px 18px;
  border-bottom: 1px solid var(--color-border, #e5e7eb);
  background: #ffffff;
}

.modal-header h3 {
  margin: 0;
  font-size: 20px;
  line-height: 1.35;
  font-weight: 700;
  color: var(--color-ink-900, #172b4d);
}

.modal-header p {
  margin: 6px 0 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--color-ink-500, #6b7280);
}

.close-button {
  flex: 0 0 auto;
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: #64748b;
  font-size: 25px;
  line-height: 1;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}

.close-button:hover {
  background: #f1f5f9;
  color: #1e293b;
}

.close-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.modal-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 22px 24px;
  box-sizing: border-box;
}

.modal-body::-webkit-scrollbar {
  width: 7px;
}

.modal-body::-webkit-scrollbar-track {
  background: transparent;
}

.modal-body::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 10px;
}

.modal-body::-webkit-scrollbar-thumb:hover {
  background: #94a3b8;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px 18px;
}

.field {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.field--full {
  grid-column: 1 / -1;
}

.field-label {
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--color-ink-700, #334155);
}

.required {
  color: var(--color-danger-600, #dc2626);
  margin-left: 2px;
}

.optional {
  font-weight: 400;
  color: var(--color-ink-500, #64748b);
}

.field input,
.field select,
.field textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 12px 13px;
  border: 1px solid var(--color-border, #d7dee8);
  border-radius: 9px;
  background: #ffffff;
  color: var(--color-ink-900, #172b4d);
  font-family: var(--font-body, Inter, system-ui, sans-serif);
  font-size: 14px;
  line-height: 1.5;
  outline: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
}

.field input::placeholder,
.field textarea::placeholder {
  color: #94a3b8;
}

.field input:focus,
.field select:focus,
.field textarea:focus {
  border-color: var(--color-primary-600, #147dcc);
  box-shadow: 0 0 0 3px rgba(20, 125, 204, 0.10);
}

.field textarea {
  min-height: 84px;
  resize: vertical;
}

.field input:disabled,
.field select:disabled,
.field textarea:disabled {
  background: #f8fafc;
  color: #64748b;
  cursor: not-allowed;
}

.modal-footer {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 16px 24px 20px;
  border-top: 1px solid var(--color-border, #e5e7eb);
  background: #ffffff;
}

.btn-secondary {
  min-width: 82px;
  padding: 10px 18px;
  border: 1px solid var(--color-border, #d7dee8);
  border-radius: 9px;
  background: #ffffff;
  color: var(--color-ink-700, #334155);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease;
}

.btn-secondary:hover {
  background: #f8fafc;
  border-color: #cbd5e1;
}

.btn-secondary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-primary {
  min-width: 92px;
  padding: 10px 20px;
  border: none;
  border-radius: 9px;
  background: var(--color-primary-600, #147dcc);
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 4px 10px rgba(20, 125, 204, 0.18);
  transition: background 0.2s ease, transform 0.15s ease, box-shadow 0.2s ease;
}

.btn-primary:hover:not(:disabled) {
  background: var(--color-primary-700, #0d68ad);
  box-shadow: 0 6px 14px rgba(20, 125, 204, 0.22);
  transform: translateY(-1px);
}

.btn-primary:active:not(:disabled) {
  transform: translateY(0);
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  box-shadow: none;
}

@media (max-width: 768px) {
  .monitoring-modal-overlay {
    padding: 16px;
  }
  .monitoring-modal {
    max-height: calc(100vh - 32px);
  }
  .modal-header {
    padding: 20px;
  }
  .modal-body {
    padding: 20px;
  }
  .modal-footer {
    padding: 15px 20px 18px;
  }
}

@media (max-width: 640px) {
  .monitoring-modal-overlay {
    padding: 10px;
  }
  .monitoring-modal {
    max-height: calc(100vh - 20px);
    border-radius: 14px;
  }
  .modal-header {
    padding: 18px;
    gap: 12px;
  }
  .modal-header h3 {
    font-size: 18px;
  }
  .modal-header p {
    font-size: 12px;
  }
  .modal-body {
    padding: 18px;
  }
  .form-grid {
    grid-template-columns: 1fr;
    gap: 16px;
  }
  .field--full {
    grid-column: 1;
  }
  .modal-footer {
    padding: 14px 18px 16px;
  }
  .btn-secondary,
  .btn-primary {
    flex: 1;
    min-width: 0;
  }
}

@media (max-width: 400px) {
  .monitoring-modal-overlay {
    padding: 6px;
  }
  .monitoring-modal {
    max-height: calc(100vh - 12px);
  }
  .modal-header {
    padding: 15px;
  }
  .modal-body {
    padding: 15px;
  }
  .modal-footer {
    padding: 12px 15px 14px;
  }
}
</style>
