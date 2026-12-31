<script setup>
import { ref, computed, watch } from 'vue';
import { useToast } from '../../composables/useToast';
import documentService from '../../services/document.service';

const props = defineProps({
  show: { type: Boolean, default: false },
  document: { type: Object, default: null },
  editingItem: { type: Object, default: null },
  mode: {
    type: String,
    default: 'add-item', // 'add-item' | 'edit-item' | 'replace-legacy'
  },
  programId: { type: [String, Number], required: true },
});

const emit = defineEmits(['close', 'saved']);
const toast = useToast();

const sourceMode = ref('file'); // 'file' | 'link'
const judul = ref('');
const selectedFile = ref(null);
const linkUrl = ref('');
const isDragging = ref(false);
const isSubmitting = ref(false);
const uploadProgress = ref(0);

const maxSizeMb = 10;

const isEditItemMode = computed(
  () => props.mode === 'edit-item' && Boolean(props.editingItem),
);
const isReplaceLegacyMode = computed(() => props.mode === 'replace-legacy');
const isMultiItemMode = computed(() => !isReplaceLegacyMode.value);

const modalTitle = computed(() => {
  if (isEditItemMode.value) return 'Edit Lampiran Dokumen';
  if (isReplaceLegacyMode.value) return 'Ganti Dokumen';
  if (props.document?.status === 'TERSEDIA') return 'Tambah File / Link Dokumen';
  return 'Upload Dokumen';
});

const submitLabel = computed(() => {
  if (isSubmitting.value) return 'Menyimpan...';
  if (isEditItemMode.value) return 'Simpan Perubahan';
  if (isReplaceLegacyMode.value) return 'Ganti Dokumen';
  return 'Simpan';
});

const currentFileName = computed(() => {
  if (isEditItemMode.value && props.editingItem?.sourceType === 'FILE') {
    return formatStoredFilename(props.editingItem.filePath);
  }
  if (isReplaceLegacyMode.value && props.document?.sourceType === 'FILE') {
    return formatStoredFilename(props.document.filePath);
  }
  return '';
});

function formatStoredFilename(filePath) {
  if (!filePath) return '';
  const base = String(filePath).split(/[\\/]/).pop() || filePath;
  return base.replace(/^\d+-[a-f0-9]+-/i, '') || base;
}

function resetState() {
  sourceMode.value = 'file';
  judul.value = '';
  selectedFile.value = null;
  linkUrl.value = '';
  isDragging.value = false;
  uploadProgress.value = 0;
}

watch(
  () => [props.show, props.document, props.editingItem, props.mode],
  ([isOpen, doc, item, modalMode]) => {
    if (!isOpen) {
      resetState();
      return;
    }

    resetState();

    if (modalMode === 'edit-item' && item) {
      judul.value = item.judul || '';
      if (item.sourceType === 'LINK') {
        sourceMode.value = 'link';
        linkUrl.value = item.externalUrl || '';
      } else {
        sourceMode.value = 'file';
      }
      return;
    }

    if (
      modalMode === 'replace-legacy' &&
      doc?.status === 'TERSEDIA' &&
      doc?.sourceType === 'LINK' &&
      doc?.externalUrl
    ) {
      sourceMode.value = 'link';
      linkUrl.value = doc.externalUrl;
    }
  },
  { immediate: true },
);

function setSourceMode(nextMode) {
  if (isSubmitting.value || sourceMode.value === nextMode) return;
  sourceMode.value = nextMode;
  isDragging.value = false;
}

function handleClose() {
  if (isSubmitting.value) return;
  resetState();
  emit('close');
}

function handleFileSelect(event) {
  const file = event.target.files?.[0];
  if (file) validateAndSetFile(file);
  event.target.value = '';
}

function handleDragOver() {
  if (isSubmitting.value) return;
  isDragging.value = true;
}

function handleDragLeave(event) {
  if (!event.currentTarget?.contains(event.relatedTarget)) {
    isDragging.value = false;
  }
}

function handleDrop(event) {
  isDragging.value = false;
  if (isSubmitting.value) return;
  const file = event.dataTransfer?.files?.[0];
  if (file) validateAndSetFile(file);
}

function validateAndSetFile(file) {
  const allowedExt = ['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.doc', '.docx', '.xls', '.xlsx'];
  const lastDot = file.name.lastIndexOf('.');
  const ext = lastDot > 0 ? file.name.slice(lastDot).toLowerCase() : '';

  if (!allowedExt.includes(ext)) {
    toast.error('Tipe file tidak didukung. Gunakan PDF, gambar, Word, atau Excel.');
    return;
  }
  if (file.size === 0) {
    toast.error('File kosong tidak dapat diupload');
    return;
  }
  if (file.size > maxSizeMb * 1024 * 1024) {
    toast.error(`Ukuran file melebihi batas maksimal ${maxSizeMb}MB`);
    return;
  }
  selectedFile.value = file;
}

function isValidHttpUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return ['http:', 'https:'].includes(parsed.protocol) && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

async function handleSubmit() {
  if (isSubmitting.value || !props.document) return;

  const trimmedJudul = judul.value.trim();
  const trimmedUrl = linkUrl.value.trim();

  if (isMultiItemMode.value && trimmedJudul.length > 200) {
    toast.error('Judul/keterangan maksimal 200 karakter');
    return;
  }

  if (sourceMode.value === 'file') {
    const canKeepExistingFile =
      isEditItemMode.value && props.editingItem?.sourceType === 'FILE';

    if (!selectedFile.value && !canKeepExistingFile) {
      toast.error('Pilih file terlebih dahulu');
      return;
    }
  } else {
    if (!trimmedUrl) {
      toast.error('Link tidak boleh kosong');
      return;
    }
    if (!isValidHttpUrl(trimmedUrl)) {
      toast.error('Format link tidak valid. Gunakan URL lengkap dengan http:// atau https://');
      return;
    }
    if (trimmedUrl.length > 2000) {
      toast.error('Link terlalu panjang (maksimal 2000 karakter)');
      return;
    }
  }

  isSubmitting.value = true;
  uploadProgress.value = 0;

  const onProgress = (pct) => {
    uploadProgress.value = pct;
  };

  try {
    if (isEditItemMode.value) {
      if (sourceMode.value === 'file') {
        if (selectedFile.value) {
          await documentService.updateItemFile(
            props.editingItem.id,
            selectedFile.value,
            trimmedJudul,
            onProgress,
          );
        } else {
          await documentService.updateItemJudul(props.editingItem.id, trimmedJudul);
        }
      } else {
        await documentService.updateItemLink(
          props.editingItem.id,
          trimmedUrl,
          trimmedJudul,
        );
      }

      toast.success('Lampiran dokumen berhasil diperbarui');
    } else if (isReplaceLegacyMode.value) {
      if (sourceMode.value === 'file') {
        await documentService.replaceWithFile(
          props.document.id,
          selectedFile.value,
          onProgress,
        );
      } else {
        await documentService.replaceWithLink(props.document.id, trimmedUrl);
      }

      toast.success(
        `Dokumen "${props.document.documentType?.namaDokumen || 'Dokumen'}" berhasil diganti`,
      );
    } else {
      if (sourceMode.value === 'file') {
        await documentService.addItemFile(
          props.document.id,
          selectedFile.value,
          trimmedJudul,
          onProgress,
        );
      } else {
        await documentService.addItemLink(
          props.document.id,
          trimmedUrl,
          trimmedJudul,
        );
      }

      toast.success(
        `Lampiran pada "${props.document.documentType?.namaDokumen || 'Dokumen'}" berhasil ditambahkan`,
      );
    }

    resetState();
    emit('saved');
  } catch (err) {
    const firstFieldError =
      err.response?.data?.errors?.[0]?.message ||
      err.response?.data?.data?.[0]?.message;

    toast.error(
      firstFieldError ||
        err.response?.data?.message ||
        'Gagal menyimpan dokumen',
    );
  } finally {
    isSubmitting.value = false;
    uploadProgress.value = 0;
  }
}
</script>

<template>
  <Teleport to="body">
    <div v-if="show && document" class="overlay" @click.self="handleClose">
      <form class="modal" role="dialog" aria-modal="true" @submit.prevent="handleSubmit">
        <div class="modal-header">
          <div>
            <h3>{{ modalTitle }}</h3>
            <span class="doc-name">{{ document.documentType?.namaDokumen }}</span>
          </div>

          <button
            type="button"
            class="close-btn"
            aria-label="Tutup"
            :disabled="isSubmitting"
            @click="handleClose"
          >
            ×
          </button>
        </div>

        <label v-if="isMultiItemMode" class="field">
          <span class="field-label">
            Judul / Keterangan Lampiran
          </span>
          <input
            v-model="judul"
            type="text"
            maxlength="200"
            placeholder="Contoh: Foto Kegiatan Hari 1, Berita Media, Link Drive..."
            :disabled="isSubmitting"
          />
        </label>

        <div class="mode-toggle">
          <button
            type="button"
            class="toggle-btn"
            :class="{ active: sourceMode === 'file' }"
            :disabled="isSubmitting"
            @click="setSourceMode('file')"
          >
            Upload File
          </button>
          <button
            type="button"
            class="toggle-btn"
            :class="{ active: sourceMode === 'link' }"
            :disabled="isSubmitting"
            @click="setSourceMode('link')"
          >
            Upload Link
          </button>
        </div>

        <div v-if="sourceMode === 'file'" class="file-mode">
          <p v-if="currentFileName && !selectedFile" class="current-file-note">
            File saat ini: <strong>{{ currentFileName }}</strong>
            <span v-if="isEditItemMode">
              (biarkan kosong jika hanya ingin mengubah judul)
            </span>
          </p>

          <div
            class="dropzone"
            :class="{ dragging: isDragging, disabled: isSubmitting }"
            @dragover.prevent="handleDragOver"
            @dragleave.prevent="handleDragLeave"
            @drop.prevent="handleDrop"
          >
            <template v-if="selectedFile">
              <p class="file-selected">{{ selectedFile.name }}</p>
              <button
                type="button"
                class="link-btn"
                :disabled="isSubmitting"
                @click="selectedFile = null"
              >
                Ganti file
              </button>
            </template>
            <template v-else>
              <p>Seret file ke sini, atau</p>
              <label class="browse-btn" :class="{ disabled: isSubmitting }">
                Pilih File
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx"
                  :disabled="isSubmitting"
                  @change="handleFileSelect"
                  hidden
                />
              </label>
              <span class="hint">PDF, gambar, Word, atau Excel — maksimal {{ maxSizeMb }}MB</span>
            </template>
          </div>

          <div v-if="isSubmitting && uploadProgress > 0" class="progress-wrap">
            <div class="progress-track">
              <div class="progress-fill" :style="{ width: `${uploadProgress}%` }"></div>
            </div>
            <span class="progress-text">Mengunggah {{ uploadProgress }}%</span>
          </div>
        </div>

        <div v-else class="link-mode">
          <label class="field">
            <span class="field-label">Link Google Drive / URL Eksternal</span>
            <input
              v-model="linkUrl"
              type="url"
              placeholder="https://drive.google.com/..."
              :disabled="isSubmitting"
            />
            <span class="hint">Pastikan akses link sudah disetel "Anyone with the link can view"</span>
          </label>
        </div>

        <div class="modal-actions">
          <button
            type="button"
            class="btn-secondary"
            :disabled="isSubmitting"
            @click="handleClose"
          >
            Batal
          </button>
          <button type="submit" class="btn-primary" :disabled="isSubmitting">
            {{ submitLabel }}
          </button>
        </div>
      </form>
    </div>
  </Teleport>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  background: rgba(17, 65, 48, 0.40);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 110000;
  padding: var(--space-4);
}

.modal {
  background: var(--color-surface);
  border-radius: var(--radius-lg);
  padding: var(--space-6);
  max-width: 480px;
  width: 100%;
  max-height: calc(100vh - 32px);
  overflow-y: auto;
  box-shadow: var(--shadow-lg);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  box-sizing: border-box;
}

.modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
}

.modal-header h3 {
  margin: 0;
  font-size: var(--text-lg);
}

.doc-name {
  display: block;
  margin-top: 4px;
  font-size: var(--text-sm);
  color: var(--color-ink-500);
  word-break: break-word;
}

.close-btn {
  flex: 0 0 auto;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--color-ink-500);
  font-size: 24px;
  line-height: 1;
  cursor: pointer;
}

.close-btn:hover:not(:disabled) {
  background: var(--color-ink-100);
}

.close-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.mode-toggle {
  display: flex;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  overflow: hidden;
}

.toggle-btn {
  flex: 1;
  padding: var(--space-2);
  background: var(--color-surface);
  border: none;
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-ink-500);
  cursor: pointer;
}

.toggle-btn.active {
  background: var(--color-primary-600);
  color: white;
}

.toggle-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.current-file-note {
  margin: 0 0 var(--space-2);
  font-size: var(--text-xs);
  color: var(--color-ink-600, #475569);
  line-height: 1.45;
  word-break: break-word;
}

.dropzone {
  border: 2px dashed var(--color-border);
  border-radius: var(--radius-md);
  padding: var(--space-6);
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.dropzone.dragging {
  border-color: var(--color-primary-500);
  background: var(--color-primary-50);
}

.dropzone.disabled {
  opacity: 0.6;
}

.dropzone p {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-ink-500);
}

.file-selected {
  font-weight: 600;
  color: var(--color-ink-900) !important;
  word-break: break-word;
}

.browse-btn {
  padding: var(--space-2) var(--space-4);
  background: var(--color-primary-600);
  color: white;
  border-radius: var(--radius-sm);
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}

.browse-btn.disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.hint {
  font-size: var(--text-xs);
  color: var(--color-ink-500);
}

.link-btn {
  background: none;
  border: none;
  color: var(--color-primary-600);
  font-size: var(--text-sm);
  font-weight: 500;
  cursor: pointer;
}

.link-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.progress-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: var(--space-2);
}

.progress-track {
  height: 6px;
  background: var(--color-ink-100);
  border-radius: 999px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: var(--color-primary-600);
  transition: width 0.2s ease;
}

.progress-text {
  font-size: var(--text-xs);
  font-weight: 600;
  color: var(--color-ink-600, #475569);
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
  width: 100%;
  box-sizing: border-box;
  padding: var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  font-size: var(--text-sm);
}

.field input:focus {
  outline: none;
  border-color: var(--color-primary-600);
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-3);
}

.btn-secondary {
  padding: var(--space-2) var(--space-4);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-ink-700);
  border-radius: var(--radius-sm);
  font-size: var(--text-sm);
  font-weight: 500;
  cursor: pointer;
}

.btn-primary {
  padding: var(--space-2) var(--space-4);
  border: none;
  background: var(--color-primary-600);
  color: white;
  border-radius: var(--radius-sm);
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}

.btn-primary:disabled,
.btn-secondary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>
