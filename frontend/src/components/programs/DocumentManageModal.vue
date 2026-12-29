<script setup>
import { ref, computed, watch } from 'vue';
import { useToast } from '../../composables/useToast';
import documentService from '../../services/document.service';

const props = defineProps({
  show: { type: Boolean, default: false },
  document: { type: Object, default: null },
  programId: { type: [String, Number], required: true },
});

const emit = defineEmits(['close', 'saved']);
const toast = useToast();

const mode = ref('file');
const selectedFile = ref(null);
const linkUrl = ref('');
const isDragging = ref(false);
const isSubmitting = ref(false);
const uploadProgress = ref(0);

const isReplaceMode = computed(() => props.document?.status === 'TERSEDIA');
const maxSizeMb = 10;

function resetState() {
  mode.value = 'file';
  selectedFile.value = null;
  linkUrl.value = '';
  isDragging.value = false;
  uploadProgress.value = 0;
}

watch(
  () => [props.show, props.document],
  ([isOpen, doc]) => {
    if (!isOpen) {
      resetState();
      return;
    }

    resetState();
    if (doc?.status === 'TERSEDIA' && doc?.sourceType !== 'FILE' && doc?.externalUrl) {
      mode.value = 'link';
      linkUrl.value = doc.externalUrl;
    }
  },
);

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

function handleDrop(event) {
  isDragging.value = false;
  if (isSubmitting.value) return;
  const file = event.dataTransfer.files?.[0];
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

  if (mode.value === 'file' && !selectedFile.value) {
    toast.error('Pilih file terlebih dahulu');
    return;
  }

  const trimmedUrl = linkUrl.value.trim();
  if (mode.value === 'link') {
    if (!trimmedUrl) {
      toast.error('Link tidak boleh kosong');
      return;
    }
    if (!isValidHttpUrl(trimmedUrl)) {
      toast.error('Format link tidak valid. Gunakan URL lengkap dengan http:// atau https://');
      return;
    }
  }

  isSubmitting.value = true;
  uploadProgress.value = 0;

  try {
    if (mode.value === 'file') {
      const onProgress = (pct) => { uploadProgress.value = pct; };
      if (isReplaceMode.value) {
        await documentService.replaceWithFile(props.document.id, selectedFile.value, onProgress);
      } else {
        await documentService.uploadFile(props.programId, props.document.documentTypeId, selectedFile.value, onProgress);
      }
    } else if (isReplaceMode.value) {
      await documentService.replaceWithLink(props.document.id, trimmedUrl);
    } else {
      await documentService.uploadLink(props.programId, props.document.documentTypeId, trimmedUrl);
    }

    toast.success(`Dokumen "${props.document.documentType?.namaDokumen || 'Dokumen'}" berhasil disimpan`);
    resetState();
    emit('saved');
  } catch (err) {
    toast.error(err.response?.data?.message || 'Gagal menyimpan dokumen');
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <Teleport to="body">
    <div v-if="show && document" class="overlay" @click.self="handleClose">
      <div class="modal" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h3>{{ isReplaceMode ? 'Ganti Dokumen' : 'Upload Dokumen' }}</h3>
          <span class="doc-name">{{ document.documentType?.namaDokumen }}</span>
        </div>

        <div class="mode-toggle">
          <button
            type="button"
            class="toggle-btn"
            :class="{ active: mode === 'file' }"
            :disabled="isSubmitting"
            @click="mode = 'file'"
          >
            Upload File
          </button>
          <button
            type="button"
            class="toggle-btn"
            :class="{ active: mode === 'link' }"
            :disabled="isSubmitting"
            @click="mode = 'link'"
          >
            Upload Link
          </button>
        </div>

        <div v-if="mode === 'file'" class="file-mode">
          <div
            class="dropzone"
            :class="{ dragging: isDragging, disabled: isSubmitting }"
            @dragover.prevent="handleDragOver"
            @dragleave.prevent="isDragging = false"
            @drop.prevent="handleDrop"
          >
            <template v-if="selectedFile">
              <p class="file-selected">{{ selectedFile.name }}</p>
              <button type="button" class="link-btn" :disabled="isSubmitting" @click="selectedFile = null">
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

          <div v-if="isSubmitting && uploadProgress > 0" class="progress-track">
            <div class="progress-fill" :style="{ width: `${uploadProgress}%` }"></div>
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
          <button type="button" class="btn-secondary" :disabled="isSubmitting" @click="handleClose">Batal</button>
          <button type="button" class="btn-primary" :disabled="isSubmitting" @click="handleSubmit">
            {{ isSubmitting ? 'Menyimpan...' : 'Simpan' }}
          </button>
        </div>
      </div>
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
  max-width: 460px;
  width: 100%;
  box-shadow: var(--shadow-lg);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.modal-header h3 {
  font-size: var(--text-lg);
}

.doc-name {
  font-size: var(--text-sm);
  color: var(--color-ink-500);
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

.progress-track {
  height: 6px;
  background: var(--color-ink-100);
  border-radius: 999px;
  overflow: hidden;
  margin-top: var(--space-2);
}

.progress-fill {
  height: 100%;
  background: var(--color-primary-600);
  transition: width 0.2s ease;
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
