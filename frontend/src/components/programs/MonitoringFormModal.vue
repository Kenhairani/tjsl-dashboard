<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { useToast } from '../../composables/useToast';
import monitoringService from '../../services/monitoring.service';

const props = defineProps({
  show: { type: Boolean, default: false },
  programId: { type: [String, Number], required: true },
  editingItem: { type: Object, default: null },
  defaultPeriode: { type: String, default: 'TAHUN_1_TW_1' },
  usedPeriodes: { type: Array, default: () => [] },
});

const emit = defineEmits(['close', 'saved']);
const toast = useToast();

const MAX_FILE_SIZE_MB = 10;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

const GENERAL_ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx';
const KEUANGAN_ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp,.xls,.xlsx';

const GENERAL_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

const KEUANGAN_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

const PERIODE_GROUPS = Array.from({ length: 5 }, (_, yearIdx) => {
  const tahun = yearIdx + 1;
  return {
    label: `Keberlanjutan Tahun ke-${tahun} (Per 3 Bulan)`,
    options: Array.from({ length: 4 }, (_, twIdx) => {
      const tw = twIdx + 1;
      const startMonth = yearIdx * 12 + twIdx * 3 + 1;
      const endMonth = startMonth + 2;
      return {
        value: `TAHUN_${tahun}_TW_${tw}`,
        label: `Tahun ke-${tahun} · Triwulan ${tw} (Bulan ${startMonth}–${endMonth})`,
      };
    }),
  };
});

const ALL_PERIODE_VALUES = PERIODE_GROUPS.flatMap((group) =>
  group.options.map((opt) => opt.value),
);

const VALID_PERIODES = new Set(ALL_PERIODE_VALUES);

const occupiedPeriodes = computed(() => {
  const currentEditingPeriode = String(props.editingItem?.periode || '').trim().toUpperCase();
  const occupied = new Set();

  for (const periode of props.usedPeriodes || []) {
    const cleaned = String(periode || '').trim().toUpperCase();
    if (cleaned && cleaned !== currentEditingPeriode) {
      occupied.add(cleaned);
    }
  }

  return occupied;
});

function isPeriodeOccupied(periodeValue) {
  return occupiedPeriodes.value.has(String(periodeValue || '').trim().toUpperCase());
}

const isSubmitting = ref(false);
const openingFileField = ref('');

const outcomeInputRef = ref(null);
const keuanganInputRef = ref(null);
const pendukungInputRef = ref(null);

const form = reactive({
  periode: 'TAHUN_1_TW_1',
  tanggalMonitoring: '',
  statusKeberlanjutan: '',
  output: '',
  outcome: '',
  fileOutcome: null,
  omset: '',
  catatanKeuangan: '',
  fileKeuangan: null,
  kendala: '',
  tindakLanjut: '',
  dokumenPendukungType: 'FILE',
  dokumenPendukungFile: null,
  dokumenPendukung: '',
});

const existingFiles = reactive({
  outcome: '',
  keuangan: '',
  pendukung: '',
});

const removeFlags = reactive({
  fileOutcome: false,
  fileKeuangan: false,
  dokumenPendukung: false,
});

const omsetPreview = computed(() => {
  const raw = String(form.omset ?? '').trim();
  if (!raw) return '';
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) return '';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(num);
});

function formatStoredFilename(filePath) {
  if (!filePath) return '';
  const base = String(filePath).split(/[\\/]/).pop() || filePath;
  return base.replace(/^\d+-[a-f0-9]+-/i, '') || base;
}

function formatFileSize(bytes) {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function clearFileInputElement(inputRef) {
  if (inputRef?.value) {
    inputRef.value.value = '';
  }
}

function resolveDefaultPeriode(value, allowOccupied = false) {
  const cleaned = String(value || '').trim().toUpperCase();
  if (VALID_PERIODES.has(cleaned) && (allowOccupied || !isPeriodeOccupied(cleaned))) {
    return cleaned;
  }
  const firstAvailable = ALL_PERIODE_VALUES.find((opt) => !isPeriodeOccupied(opt));
  return firstAvailable || (VALID_PERIODES.has(cleaned) ? cleaned : 'TAHUN_1_TW_1');
}

function resetForm() {
  form.periode = resolveDefaultPeriode(props.defaultPeriode, false);
  form.tanggalMonitoring = '';
  form.statusKeberlanjutan = '';
  form.output = '';
  form.outcome = '';
  form.fileOutcome = null;
  form.omset = '';
  form.catatanKeuangan = '';
  form.fileKeuangan = null;
  form.kendala = '';
  form.tindakLanjut = '';
  form.dokumenPendukungType = 'FILE';
  form.dokumenPendukungFile = null;
  form.dokumenPendukung = '';

  existingFiles.outcome = '';
  existingFiles.keuangan = '';
  existingFiles.pendukung = '';

  removeFlags.fileOutcome = false;
  removeFlags.fileKeuangan = false;
  removeFlags.dokumenPendukung = false;

  clearFileInputElement(outcomeInputRef);
  clearFileInputElement(keuanganInputRef);
  clearFileInputElement(pendukungInputRef);
}

function isValidHttpUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return ['http:', 'https:'].includes(parsed.protocol) && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

function handleFileChange(slot, event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const isKeuangan = slot === 'keuangan';
  const allowedMimes = isKeuangan ? KEUANGAN_MIME_TYPES : GENERAL_MIME_TYPES;

  if (file.type && !allowedMimes.has(file.type)) {
    toast.error(
      isKeuangan
        ? 'File laporan keuangan hanya mendukung PDF, gambar (JPG/PNG/WEBP), atau Excel.'
        : 'Tipe file tidak didukung. Gunakan PDF, gambar (JPG/PNG/WEBP), Word, atau Excel.',
    );
    event.target.value = '';
    return;
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    toast.error(`Ukuran file terlalu besar. Maksimal ${MAX_FILE_SIZE_MB} MB per file.`);
    event.target.value = '';
    return;
  }

  if (slot === 'outcome') {
    form.fileOutcome = file;
    removeFlags.fileOutcome = false;
  } else if (slot === 'keuangan') {
    form.fileKeuangan = file;
    removeFlags.fileKeuangan = false;
  } else if (slot === 'pendukung') {
    form.dokumenPendukungType = 'FILE';
    form.dokumenPendukungFile = file;
    removeFlags.dokumenPendukung = false;
  }
}

function clearSelectedFile(slot) {
  if (slot === 'outcome') {
    form.fileOutcome = null;
    clearFileInputElement(outcomeInputRef);
  } else if (slot === 'keuangan') {
    form.fileKeuangan = null;
    clearFileInputElement(keuanganInputRef);
  } else if (slot === 'pendukung') {
    form.dokumenPendukungFile = null;
    clearFileInputElement(pendukungInputRef);
  }
}

function toggleRemoveExistingFile(slot) {
  if (slot === 'outcome') {
    removeFlags.fileOutcome = !removeFlags.fileOutcome;
  } else if (slot === 'keuangan') {
    removeFlags.fileKeuangan = !removeFlags.fileKeuangan;
  } else if (slot === 'pendukung') {
    removeFlags.dokumenPendukung = !removeFlags.dokumenPendukung;
  }
}

function setPendukungMode(mode) {
  if (isSubmitting.value || form.dokumenPendukungType === mode) return;
  form.dokumenPendukungType = mode;
  removeFlags.dokumenPendukung = false;
}

async function openExistingFile(field) {
  if (!props.editingItem?.id || openingFileField.value) return;
  openingFileField.value = field;

  try {
    const response = await monitoringService.getMonitoringFile(props.editingItem.id, field);
    const blob = response.data instanceof Blob ? response.data : new Blob([response.data]);
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (err) {
    toast.error(err.response?.data?.message || 'Gagal membuka file lampiran');
  } finally {
    openingFileField.value = '';
  }
}

watch(
  [() => props.editingItem, () => props.show, () => props.defaultPeriode],
  ([item, isOpen]) => {
    if (!isOpen) return;

    resetForm();
    if (!item) return;

    form.periode = resolveDefaultPeriode(item.periode, true);
    form.tanggalMonitoring = item.tanggalMonitoring
      ? String(item.tanggalMonitoring).slice(0, 10)
      : '';
    form.statusKeberlanjutan = item.statusKeberlanjutan || '';
    form.output = item.output || '';
    form.outcome = item.outcome || '';
    form.omset = item.omset !== null && item.omset !== undefined ? String(item.omset) : '';
    form.catatanKeuangan = item.catatanKeuangan || '';
    form.kendala = item.kendala || '';
    form.tindakLanjut = item.tindakLanjut || '';

    existingFiles.outcome = item.fileOutcome || '';
    existingFiles.keuangan = item.fileKeuangan || '';
    existingFiles.pendukung = item.dokumenPendukungFile || '';

    if (item.dokumenPendukungType === 'LINK' || (!item.dokumenPendukungFile && item.dokumenPendukung)) {
      form.dokumenPendukungType = 'LINK';
      form.dokumenPendukung = item.dokumenPendukung || '';
    } else {
      form.dokumenPendukungType = 'FILE';
      form.dokumenPendukung = '';
    }
  },
  { immediate: true },
);

async function handleSubmit() {
  if (isSubmitting.value) return;

  const selectedPeriode = String(form.periode || '').trim().toUpperCase();
  if (!selectedPeriode) {
    toast.error('Periode monitoring wajib dipilih');
    return;
  }

  if (isPeriodeOccupied(selectedPeriode)) {
    toast.error(
      props.editingItem
        ? 'Periode tersebut sudah memiliki data monitoring. Pilih periode lain yang masih kosong.'
        : 'Data monitoring untuk periode ini sudah ada. Silakan edit data pada periode tersebut.',
    );
    return;
  }

  if (!form.tanggalMonitoring) {
    toast.error('Tanggal monitoring wajib diisi');
    return;
  }

  const trimmedStatus = form.statusKeberlanjutan.trim();
  if (!trimmedStatus) {
    toast.error('Status keberlanjutan wajib diisi');
    return;
  }
  if (trimmedStatus.length > 200) {
    toast.error('Status keberlanjutan maksimal 200 karakter');
    return;
  }

  const trimmedOutput = form.output.trim();
  if (!trimmedOutput) {
    toast.error('Output program wajib diisi');
    return;
  }

  const trimmedOutcome = form.outcome.trim();
  if (!trimmedOutcome) {
    toast.error('Outcome program wajib diisi');
    return;
  }

  const rawOmset = String(form.omset ?? '').trim();
  if (rawOmset !== '') {
    const parsedOmset = Number(rawOmset);
    if (!Number.isFinite(parsedOmset) || parsedOmset < 0) {
      toast.error('Omset harus berupa angka valid dan tidak boleh negatif');
      return;
    }
  }

  const trimmedDocUrl = form.dokumenPendukung.trim();
  if (form.dokumenPendukungType === 'LINK' && trimmedDocUrl) {
    if (!isValidHttpUrl(trimmedDocUrl)) {
      toast.error('Format link dokumen pendukung tidak valid. Gunakan http:// atau https://');
      return;
    }
    if (trimmedDocUrl.length > 2000) {
      toast.error('Link dokumen pendukung maksimal 2000 karakter');
      return;
    }
  }

  isSubmitting.value = true;

  try {
    const payload = {
      periode: selectedPeriode,
      tanggalMonitoring: form.tanggalMonitoring,
      statusKeberlanjutan: trimmedStatus,
      output: trimmedOutput,
      outcome: trimmedOutcome,
      omset: rawOmset,
      catatanKeuangan: form.catatanKeuangan.trim(),
      kendala: form.kendala.trim(),
      tindakLanjut: form.tindakLanjut.trim(),
    };

    if (form.fileOutcome) {
      payload.fileOutcome = form.fileOutcome;
    } else if (props.editingItem && removeFlags.fileOutcome) {
      payload.removeFileOutcome = true;
    }

    if (form.fileKeuangan) {
      payload.fileKeuangan = form.fileKeuangan;
    } else if (props.editingItem && removeFlags.fileKeuangan) {
      payload.removeFileKeuangan = true;
    }

    if (props.editingItem && removeFlags.dokumenPendukung && !form.dokumenPendukungFile) {
      payload.removeDokumenPendukung = true;
    } else if (form.dokumenPendukungType === 'FILE') {
      if (form.dokumenPendukungFile) {
        payload.dokumenPendukungType = 'FILE';
        payload.dokumenPendukungFile = form.dokumenPendukungFile;
      } else if (props.editingItem && existingFiles.pendukung) {
        payload.dokumenPendukungType = 'FILE';
      } else if (props.editingItem) {
        payload.dokumenPendukungType = '';
      }
    } else if (form.dokumenPendukungType === 'LINK') {
      if (trimmedDocUrl) {
        payload.dokumenPendukungType = 'LINK';
        payload.dokumenPendukung = trimmedDocUrl;
      } else if (props.editingItem) {
        payload.dokumenPendukungType = 'LINK';
        payload.dokumenPendukung = '';
      }
    }

    if (props.editingItem) {
      await monitoringService.updateMonitoring(props.editingItem.id, payload);
      toast.success('Data monitoring berhasil diperbarui');
    } else {
      await monitoringService.createMonitoring(props.programId, payload);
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
        novalidate
        @submit.prevent="handleSubmit"
      >
        <div class="modal-header">
          <div>
            <h3>
              {{
                editingItem
                  ? 'Edit Data Monitoring Keberlanjutan'
                  : 'Tambah Data Monitoring Keberlanjutan'
              }}
            </h3>

            <p>
              Catat capaian, keuangan, dan keberlanjutan program TJSL hingga Tahun ke-5 (per Triwulan)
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
          <!-- Bagian 1: Informasi Dasar -->
          <div class="form-section">
            <h4 class="section-title">Informasi Periode &amp; Status</h4>

            <div class="form-grid">
              <label class="field">
                <span class="field-label">
                  Periode Monitoring <span class="required">*</span>
                </span>

                <select v-model="form.periode" :disabled="isSubmitting">
                  <optgroup
                    v-for="group in PERIODE_GROUPS"
                    :key="group.label"
                    :label="group.label"
                  >
                    <option
                      v-for="opt in group.options"
                      :key="opt.value"
                      :value="opt.value"
                      :disabled="isPeriodeOccupied(opt.value)"
                    >
                      {{ opt.label }}{{ isPeriodeOccupied(opt.value) ? ' — Sudah diisi' : '' }}
                    </option>
                  </optgroup>
                </select>

                <span v-if="occupiedPeriodes.size > 0" class="field-hint">
                  Periode yang sudah diisi tidak dapat dipilih kembali untuk mencegah data ganda.
                </span>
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
                  Status Keberlanjutan <span class="required">*</span>
                </span>

                <input
                  v-model="form.statusKeberlanjutan"
                  type="text"
                  maxlength="200"
                  placeholder="Contoh: Berjalan aktif, Berkembang mandiri, Perlu pendampingan..."
                  :disabled="isSubmitting"
                />
              </label>
            </div>
          </div>

          <!-- Bagian 2: Capaian Program -->
          <div class="form-section">
            <h4 class="section-title">Capaian Program (Output &amp; Outcome)</h4>

            <div class="form-grid">
              <label class="field field--full">
                <span class="field-label">
                  Output Program <span class="required">*</span>
                </span>

                <textarea
                  v-model="form.output"
                  rows="3"
                  placeholder="Tuliskan hasil nyata/keluaran langsung dari program (misal jumlah sarana terpasang, produk dihasilkan, penerima dilatih)..."
                  :disabled="isSubmitting"
                ></textarea>
              </label>

              <label class="field field--full">
                <span class="field-label">
                  Outcome / Dampak Program <span class="required">*</span>
                </span>

                <textarea
                  v-model="form.outcome"
                  rows="3"
                  placeholder="Tuliskan dampak atau perubahan keberlanjutan yang dirasakan penerima manfaat..."
                  :disabled="isSubmitting"
                ></textarea>
              </label>

              <div class="field field--full">
                <span class="field-label">
                  File Laporan Output / Outcome
                </span>

                <div
                  v-if="existingFiles.outcome && !form.fileOutcome"
                  class="file-chip"
                  :class="{ 'file-chip--removed': removeFlags.fileOutcome }"
                >
                  <div class="file-chip-info">
                    <span class="file-chip-badge">Tersimpan</span>
                    <span class="file-chip-name">
                      {{ formatStoredFilename(existingFiles.outcome) }}
                    </span>
                  </div>
                  <div class="file-chip-actions">
                    <button
                      v-if="!removeFlags.fileOutcome"
                      type="button"
                      class="chip-btn chip-btn--link"
                      :disabled="isSubmitting || openingFileField === 'outcome'"
                      @click="openExistingFile('outcome')"
                    >
                      {{ openingFileField === 'outcome' ? 'Membuka...' : 'Lihat' }}
                    </button>
                    <button
                      type="button"
                      class="chip-btn"
                      :class="removeFlags.fileOutcome ? 'chip-btn--link' : 'chip-btn--danger'"
                      :disabled="isSubmitting"
                      @click="toggleRemoveExistingFile('outcome')"
                    >
                      {{ removeFlags.fileOutcome ? 'Batalkan Hapus' : 'Hapus' }}
                    </button>
                  </div>
                </div>

                <div v-if="form.fileOutcome" class="file-chip file-chip--new">
                  <div class="file-chip-info">
                    <span class="file-chip-badge file-chip-badge--new">File Baru</span>
                    <span class="file-chip-name">
                      {{ form.fileOutcome.name }} ({{ formatFileSize(form.fileOutcome.size) }})
                    </span>
                  </div>
                  <button
                    type="button"
                    class="chip-btn chip-btn--danger"
                    :disabled="isSubmitting"
                    @click="clearSelectedFile('outcome')"
                  >
                    Batal Pilih
                  </button>
                </div>

                <input
                  ref="outcomeInputRef"
                  type="file"
                  class="file-input"
                  :accept="GENERAL_ACCEPT"
                  :disabled="isSubmitting"
                  @change="handleFileChange('outcome', $event)"
                />

                <span class="field-hint">
                  Mendukung PDF, gambar (JPG/PNG/WEBP), Word, atau Excel · Maksimal {{ MAX_FILE_SIZE_MB }} MB
                </span>
              </div>
            </div>
          </div>

          <!-- Bagian 3: Usaha & Keuangan -->
          <div class="form-section">
            <h4 class="section-title">Usaha &amp; Keuangan</h4>

            <div class="form-grid">
              <label class="field field--full">
                <span class="field-label">
                  Omset (Rp)
                </span>

                <input
                  v-model="form.omset"
                  type="number"
                  min="0"
                  step="any"
                  inputmode="numeric"
                  placeholder="Contoh: 15000000"
                  :disabled="isSubmitting"
                />

                <span v-if="omsetPreview" class="field-hint">
                  Terbaca: <strong>{{ omsetPreview }}</strong>
                </span>
                <span v-else class="field-hint">
                  Isi angka tanpa titik atau koma.
                </span>
              </label>

              <label class="field field--full">
                <span class="field-label">
                  Catatan Keuangan
                </span>

                <textarea
                  v-model="form.catatanKeuangan"
                  rows="3"
                  placeholder="Tuliskan ringkasan kondisi kas, laba/rugi, modal bergulir, atau catatan keuangan mitra..."
                  :disabled="isSubmitting"
                ></textarea>
              </label>

              <div class="field field--full">
                <span class="field-label">
                  File Laporan Keuangan
                </span>

                <div
                  v-if="existingFiles.keuangan && !form.fileKeuangan"
                  class="file-chip"
                  :class="{ 'file-chip--removed': removeFlags.fileKeuangan }"
                >
                  <div class="file-chip-info">
                    <span class="file-chip-badge">Tersimpan</span>
                    <span class="file-chip-name">
                      {{ formatStoredFilename(existingFiles.keuangan) }}
                    </span>
                  </div>
                  <div class="file-chip-actions">
                    <button
                      v-if="!removeFlags.fileKeuangan"
                      type="button"
                      class="chip-btn chip-btn--link"
                      :disabled="isSubmitting || openingFileField === 'keuangan'"
                      @click="openExistingFile('keuangan')"
                    >
                      {{ openingFileField === 'keuangan' ? 'Membuka...' : 'Lihat' }}
                    </button>
                    <button
                      type="button"
                      class="chip-btn"
                      :class="removeFlags.fileKeuangan ? 'chip-btn--link' : 'chip-btn--danger'"
                      :disabled="isSubmitting"
                      @click="toggleRemoveExistingFile('keuangan')"
                    >
                      {{ removeFlags.fileKeuangan ? 'Batalkan Hapus' : 'Hapus' }}
                    </button>
                  </div>
                </div>

                <div v-if="form.fileKeuangan" class="file-chip file-chip--new">
                  <div class="file-chip-info">
                    <span class="file-chip-badge file-chip-badge--new">File Baru</span>
                    <span class="file-chip-name">
                      {{ form.fileKeuangan.name }} ({{ formatFileSize(form.fileKeuangan.size) }})
                    </span>
                  </div>
                  <button
                    type="button"
                    class="chip-btn chip-btn--danger"
                    :disabled="isSubmitting"
                    @click="clearSelectedFile('keuangan')"
                  >
                    Batal Pilih
                  </button>
                </div>

                <input
                  ref="keuanganInputRef"
                  type="file"
                  class="file-input"
                  :accept="KEUANGAN_ACCEPT"
                  :disabled="isSubmitting"
                  @change="handleFileChange('keuangan', $event)"
                />

                <span class="field-hint">
                  Mendukung PDF, gambar (JPG/PNG/WEBP), atau Excel · Maksimal {{ MAX_FILE_SIZE_MB }} MB
                </span>
              </div>
            </div>
          </div>

          <!-- Bagian 4: Evaluasi & Bukti Pendukung -->
          <div class="form-section form-section--last">
            <h4 class="section-title">Evaluasi &amp; Bukti Pendukung</h4>

            <div class="form-grid">
              <label class="field field--full">
                <span class="field-label">
                  Kendala di Lapangan
                </span>

                <textarea
                  v-model="form.kendala"
                  rows="3"
                  placeholder="Tuliskan hambatan operasional, pemasaran, SDM, atau kendala lainnya..."
                  :disabled="isSubmitting"
                ></textarea>
              </label>

              <label class="field field--full">
                <span class="field-label">
                  Tindak Lanjut / Rekomendasi
                </span>

                <textarea
                  v-model="form.tindakLanjut"
                  rows="3"
                  placeholder="Tuliskan rencana tindak lanjut, pendampingan, atau rekomendasi perbaikan..."
                  :disabled="isSubmitting"
                ></textarea>
              </label>

              <div class="field field--full">
                <div class="pendukung-header">
                  <span class="field-label">
                    Dokumen / Foto Pendukung
                  </span>

                  <div class="mode-toggle" role="tablist" aria-label="Metode Dokumen Pendukung">
                    <button
                      type="button"
                      role="tab"
                      class="mode-btn"
                      :class="{ 'mode-btn--active': form.dokumenPendukungType === 'FILE' }"
                      :aria-selected="form.dokumenPendukungType === 'FILE'"
                      :disabled="isSubmitting"
                      @click="setPendukungMode('FILE')"
                    >
                      Upload File
                    </button>
                    <button
                      type="button"
                      role="tab"
                      class="mode-btn"
                      :class="{ 'mode-btn--active': form.dokumenPendukungType === 'LINK' }"
                      :aria-selected="form.dokumenPendukungType === 'LINK'"
                      :disabled="isSubmitting"
                      @click="setPendukungMode('LINK')"
                    >
                      Link Eksternal
                    </button>
                  </div>
                </div>

                <template v-if="form.dokumenPendukungType === 'FILE'">
                  <div
                    v-if="existingFiles.pendukung && !form.dokumenPendukungFile"
                    class="file-chip"
                    :class="{ 'file-chip--removed': removeFlags.dokumenPendukung }"
                  >
                    <div class="file-chip-info">
                      <span class="file-chip-badge">Tersimpan</span>
                      <span class="file-chip-name">
                        {{ formatStoredFilename(existingFiles.pendukung) }}
                      </span>
                    </div>
                    <div class="file-chip-actions">
                      <button
                        v-if="!removeFlags.dokumenPendukung"
                        type="button"
                        class="chip-btn chip-btn--link"
                        :disabled="isSubmitting || openingFileField === 'pendukung'"
                        @click="openExistingFile('pendukung')"
                      >
                        {{ openingFileField === 'pendukung' ? 'Membuka...' : 'Lihat' }}
                      </button>
                      <button
                        type="button"
                        class="chip-btn"
                        :class="removeFlags.dokumenPendukung ? 'chip-btn--link' : 'chip-btn--danger'"
                        :disabled="isSubmitting"
                        @click="toggleRemoveExistingFile('pendukung')"
                      >
                        {{ removeFlags.dokumenPendukung ? 'Batalkan Hapus' : 'Hapus' }}
                      </button>
                    </div>
                  </div>

                  <div v-if="form.dokumenPendukungFile" class="file-chip file-chip--new">
                    <div class="file-chip-info">
                      <span class="file-chip-badge file-chip-badge--new">File Baru</span>
                      <span class="file-chip-name">
                        {{ form.dokumenPendukungFile.name }} ({{ formatFileSize(form.dokumenPendukungFile.size) }})
                      </span>
                    </div>
                    <button
                      type="button"
                      class="chip-btn chip-btn--danger"
                      :disabled="isSubmitting"
                      @click="clearSelectedFile('pendukung')"
                    >
                      Batal Pilih
                    </button>
                  </div>

                  <input
                    ref="pendukungInputRef"
                    type="file"
                    class="file-input"
                    :accept="GENERAL_ACCEPT"
                    :disabled="isSubmitting"
                    @change="handleFileChange('pendukung', $event)"
                  />

                  <span class="field-hint">
                    Mendukung PDF, gambar (JPG/PNG/WEBP), Word, atau Excel · Maksimal {{ MAX_FILE_SIZE_MB }} MB
                  </span>
                </template>

                <template v-else>
                  <input
                    v-model="form.dokumenPendukung"
                    type="url"
                    placeholder="https://drive.google.com/..."
                    :disabled="isSubmitting"
                  />
                  <span class="field-hint">
                    Masukkan URL link Google Drive, folder foto, atau laporan eksternal (http:// atau https://).
                  </span>
                </template>
              </div>
            </div>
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
            {{ isSubmitting ? 'Menyimpan...' : 'Simpan' }}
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
  max-width: 760px;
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

.form-section {
  padding-bottom: 20px;
  margin-bottom: 20px;
  border-bottom: 1px dashed var(--color-border, #e2e8f0);
}

.form-section--last {
  padding-bottom: 0;
  margin-bottom: 0;
  border-bottom: none;
}

.section-title {
  margin: 0 0 14px;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-primary-700, #0d68ad);
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 18px;
}

.field {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 7px;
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

.field-hint {
  font-size: 12px;
  line-height: 1.4;
  color: var(--color-ink-500, #64748b);
}

.field-hint strong {
  color: var(--color-ink-900, #172b4d);
}

.field input:not([type='file']),
.field select,
.field textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 11px 13px;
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

.field input:not([type='file']):focus,
.field select:focus,
.field textarea:focus {
  border-color: var(--color-primary-600, #147dcc);
  box-shadow: 0 0 0 3px rgba(20, 125, 204, 0.10);
}

.field textarea {
  min-height: 82px;
  resize: vertical;
}

.field input:disabled,
.field select:disabled,
.field textarea:disabled {
  background: #f8fafc;
  color: #64748b;
  cursor: not-allowed;
}

.file-input {
  width: 100%;
  box-sizing: border-box;
  padding: 9px 11px;
  border: 1px dashed var(--color-border, #cbd5e1);
  border-radius: 9px;
  background: #f8fafc;
  color: var(--color-ink-700, #334155);
  font-size: 13px;
  cursor: pointer;
  transition: border-color 0.2s ease, background 0.2s ease;
}

.file-input:hover:not(:disabled) {
  border-color: var(--color-primary-600, #147dcc);
  background: #f0f9ff;
}

.file-chip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 12px;
  border: 1px solid #dbeafe;
  border-radius: 9px;
  background: #f8fafc;
}

.file-chip--new {
  border-color: #bbf7d0;
  background: #f0fdf4;
}

.file-chip--removed {
  border-color: #fecaca;
  background: #fef2f2;
}

.file-chip--removed .file-chip-name {
  text-decoration: line-through;
  color: #991b1b;
}

.file-chip-info {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}

.file-chip-badge {
  flex: 0 0 auto;
  padding: 2px 8px;
  border-radius: 999px;
  background: #e2e8f0;
  color: #334155;
  font-size: 11px;
  font-weight: 600;
}

.file-chip-badge--new {
  background: #dcfce7;
  color: #166534;
}

.file-chip-name {
  font-size: 13px;
  color: var(--color-ink-900, #172b4d);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-chip-actions {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 6px;
}

.chip-btn {
  padding: 4px 10px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}

.chip-btn--link {
  color: var(--color-primary-700, #0d68ad);
  background: #e0f2fe;
}

.chip-btn--link:hover:not(:disabled) {
  background: #bae6fd;
}

.chip-btn--danger {
  color: #b91c1c;
  background: #fee2e2;
}

.chip-btn--danger:hover:not(:disabled) {
  background: #fecaca;
}

.chip-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.pendukung-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.mode-toggle {
  display: inline-flex;
  padding: 3px;
  border: 1px solid var(--color-border, #d7dee8);
  border-radius: 9px;
  background: #f1f5f9;
}

.mode-btn {
  padding: 6px 12px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--color-ink-600, #475569);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
}

.mode-btn--active {
  background: #ffffff;
  color: var(--color-primary-700, #0d68ad);
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.12);
}

.mode-btn:disabled {
  opacity: 0.6;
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
  .file-chip {
    flex-direction: column;
    align-items: flex-start;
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
