<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { publicationService } from '../services/publication.service';

const router = useRouter();
const authStore = useAuthStore();

const isAdmin = computed(() => {
  const role = authStore.user?.role;
  return authStore.isAdmin || role === 'ADMIN' || role === 'admin';
});

const loading = ref(false);
const errorMessage = ref('');
const successMessage = ref('');

const items = ref([]);
const availableYears = ref([]);
const documentTypes = ref([]);
const ringkasan = ref({
  totalSemua: 0,
  totalDokumentasi: 0,
  totalPublikasi: 0,
  totalTestimoni: 0,
});

const pagination = reactive({
  page: 1,
  limit: 12,
  total: 0,
  totalPages: 1,
});

const filters = reactive({
  search: '',
  tahun: '',
  grup: '',
  sourceType: '',
});

const hasActiveFilters = computed(() => Boolean(
  filters.search.trim() || filters.tahun || filters.grup || filters.sourceType
));

// State Modal Quick Upload (Admin)
const showModal = ref(false);
const submitting = ref(false);
const loadingPrograms = ref(false);
const programOptions = ref([]);
const modalError = ref('');
const isDragging = ref(false);
const maxSizeMb = 10;

const uploadForm = reactive({
  programId: '',
  documentTypeId: '',
  mode: 'FILE', // 'FILE' | 'LINK'
  file: null,
  externalUrl: '',
});

let searchTimer = null;
let successTimer = null;

function showSuccess(msg) {
  clearTimeout(successTimer);
  successMessage.value = msg;
  successTimer = setTimeout(() => {
    successMessage.value = '';
  }, 4000);
}

function isValidHttpUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return ['http:', 'https:'].includes(parsed.protocol) && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

async function fetchPublications(page = 1) {
  loading.value = true;
  errorMessage.value = '';
  try {
    const params = {
      page,
      limit: pagination.limit,
    };
    if (filters.search.trim()) params.search = filters.search.trim();
    if (filters.tahun) params.tahun = filters.tahun;
    if (filters.grup) params.grup = filters.grup;
    if (filters.sourceType) params.sourceType = filters.sourceType;

    const res = await publicationService.getPublications(params);
    const payload = res.data?.data || {};
    const meta = res.data?.meta || res.data?.pagination || {};

    items.value = payload.items || [];
    availableYears.value = payload.availableYears || [];
    documentTypes.value = payload.documentTypes || [];
    ringkasan.value = payload.ringkasan || {
      totalSemua: 0,
      totalDokumentasi: 0,
      totalPublikasi: 0,
      totalTestimoni: 0,
    };

    pagination.page = meta.page || page;
    pagination.total = meta.total || items.value.length;
    pagination.totalPages = meta.totalPages || 1;
  } catch (err) {
    errorMessage.value =
      err.response?.data?.message || 'Gagal memuat data publikasi & dokumentasi';
  } finally {
    loading.value = false;
  }
}

function handleSearchInput() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    fetchPublications(1);
  }, 350);
}

function handleDropdownChange() {
  clearTimeout(searchTimer);
  fetchPublications(1);
}

function resetFilters() {
  clearTimeout(searchTimer);
  filters.search = '';
  filters.tahun = '';
  filters.grup = '';
  filters.sourceType = '';
  fetchPublications(1);
}

async function handleOpenItem(item) {
  if (item.sourceType === 'LINK') {
    const rawUrl = String(item.externalUrl || '').trim();
    if (!rawUrl || !isValidHttpUrl(rawUrl)) {
      errorMessage.value = 'Link eksternal tidak valid atau belum tersedia';
      return;
    }
    window.open(rawUrl, '_blank', 'noopener,noreferrer');
    return;
  }
  try {
    await publicationService.openDocumentFile(item.id);
  } catch (err) {
    errorMessage.value =
      err.response?.data?.message || 'Gagal membuka file dokumen';
  }
}

function goToProgram(programId) {
  router.push({
    name: 'programs.detail',
    params: { id: programId },
    query: { from: 'publications' },
  });
}

function formatDate(value) {
  if (!value) return '-';
  return new Date(value).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getBadgeClass(namaDokumen) {
  if (namaDokumen === 'PUBLIKASI' || namaDokumen === 'NARASI') return 'badge-blue';
  if (namaDokumen === 'TESTIMONI') return 'badge-amber';
  return 'badge-green';
}

async function openUploadModal() {
  modalError.value = '';
  isDragging.value = false;
  uploadForm.programId = '';
  uploadForm.documentTypeId = documentTypes.value[0]?.id || '';
  uploadForm.mode = 'FILE';
  uploadForm.file = null;
  uploadForm.externalUrl = '';
  showModal.value = true;

  if (programOptions.value.length === 0) {
    loadingPrograms.value = true;
    try {
      const res = await publicationService.getProgramsForSelect();
      programOptions.value = res.data?.data || [];
    } catch (_) {
      modalError.value = 'Gagal memuat daftar program';
    } finally {
      loadingPrograms.value = false;
    }
  }
}

function closeUploadModal() {
  if (submitting.value) return;
  showModal.value = false;
  isDragging.value = false;
}

function validateAndSetFile(file) {
  const allowedExt = ['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.doc', '.docx', '.xls', '.xlsx'];
  const lastDot = file.name.lastIndexOf('.');
  const ext = lastDot > 0 ? file.name.slice(lastDot).toLowerCase() : '';

  if (!allowedExt.includes(ext)) {
    modalError.value = 'Tipe file tidak didukung. Gunakan PDF, gambar, Word, atau Excel.';
    return;
  }
  if (file.size === 0) {
    modalError.value = 'File kosong tidak dapat diunggah';
    return;
  }
  if (file.size > maxSizeMb * 1024 * 1024) {
    modalError.value = `Ukuran file melebihi batas maksimal ${maxSizeMb}MB`;
    return;
  }

  modalError.value = '';
  uploadForm.file = file;
}

function handleFileChange(event) {
  const file = event.target.files?.[0];
  if (file) validateAndSetFile(file);
  event.target.value = '';
}

function handleDragOver() {
  if (submitting.value) return;
  isDragging.value = true;
}

function handleDrop(event) {
  isDragging.value = false;
  if (submitting.value) return;
  const file = event.dataTransfer?.files?.[0];
  if (file) validateAndSetFile(file);
}

async function submitUpload() {
  if (submitting.value) return;

  modalError.value = '';
  if (!uploadForm.programId) {
    modalError.value = 'Pilih program terlebih dahulu';
    return;
  }
  if (!uploadForm.documentTypeId) {
    modalError.value = 'Pilih jenis dokumentasi/publikasi terlebih dahulu';
    return;
  }
  if (uploadForm.mode === 'FILE' && !uploadForm.file) {
    modalError.value = 'Pilih file yang akan diunggah';
    return;
  }

  const trimmedUrl = uploadForm.externalUrl.trim();
  if (uploadForm.mode === 'LINK') {
    if (!trimmedUrl) {
      modalError.value = 'Masukkan URL link eksternal';
      return;
    }
    if (!isValidHttpUrl(trimmedUrl)) {
      modalError.value = 'Format link tidak valid. Gunakan URL lengkap dengan http:// atau https://';
      return;
    }
  }

  submitting.value = true;
  try {
    if (uploadForm.mode === 'FILE') {
      await publicationService.uploadFile(
        uploadForm.programId,
        uploadForm.documentTypeId,
        uploadForm.file
      );
    } else {
      await publicationService.uploadLink(
        uploadForm.programId,
        uploadForm.documentTypeId,
        trimmedUrl
      );
    }
    showModal.value = false;
    isDragging.value = false;
    showSuccess('Dokumentasi / publikasi berhasil disimpan');
    await fetchPublications(1);
  } catch (err) {
    modalError.value =
      err.response?.data?.message || 'Gagal menyimpan dokumentasi';
  } finally {
    submitting.value = false;
  }
}

onMounted(() => {
  fetchPublications(1);
});

onBeforeUnmount(() => {
  clearTimeout(searchTimer);
  clearTimeout(successTimer);
});
</script>

<template>
  <div class="pub-page">
    <div class="page-header">
      <div>
        <h1>Publikasi &amp; Dokumentasi</h1>
        <p>
          Galeri terpusat dokumentasi kegiatan, testimoni, narasi, dan publikasi dari seluruh program TJSL.
        </p>
      </div>
      <button
        v-if="isAdmin"
        type="button"
        class="btn-primary"
        @click="openUploadModal"
      >
        + Tambah Dokumentasi
      </button>
    </div>

    <div v-if="successMessage" class="alert alert-success">
      {{ successMessage }}
    </div>
    <div v-if="errorMessage" class="alert alert-error">
      {{ errorMessage }}
    </div>

    <!-- Ringkasan -->
    <div class="summary-grid">
      <div class="summary-card">
        <span>Total Berkas</span>
        <strong>{{ ringkasan.totalSemua }}</strong>
      </div>
      <div class="summary-card">
        <span>Dokumentasi Kegiatan</span>
        <strong>{{ ringkasan.totalDokumentasi }}</strong>
      </div>
      <div class="summary-card">
        <span>Publikasi &amp; Narasi</span>
        <strong>{{ ringkasan.totalPublikasi }}</strong>
      </div>
      <div class="summary-card">
        <span>Testimoni</span>
        <strong>{{ ringkasan.totalTestimoni }}</strong>
      </div>
    </div>

    <!-- Filter Bar -->
    <div class="filter-card">
      <div class="search-box">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="11" cy="11" r="8" />
          <path d="M21 21l-4.3-4.3" />
        </svg>
        <input
          v-model="filters.search"
          type="text"
          placeholder="Cari judul program, pemohon, atau unit pelaksana..."
          @input="handleSearchInput"
        />
      </div>

      <select
        v-model="filters.tahun"
        class="input-control"
        @change="handleDropdownChange"
      >
        <option value="">Semua Tahun</option>
        <option v-for="yr in availableYears" :key="yr" :value="yr">
          {{ yr }}
        </option>
      </select>

      <select
        v-model="filters.grup"
        class="input-control"
        @change="handleDropdownChange"
      >
        <option value="">Semua Kategori</option>
        <option value="DOKUMENTASI">Dokumentasi</option>
        <option value="PUBLIKASI">Publikasi &amp; Narasi</option>
        <option value="TESTIMONI">Testimoni</option>
      </select>

      <select
        v-model="filters.sourceType"
        class="input-control"
        @change="handleDropdownChange"
      >
        <option value="">Semua Sumber</option>
        <option value="FILE">File Upload</option>
        <option value="LINK">Link Eksternal</option>
      </select>

      <button
        type="button"
        class="btn-secondary"
        :disabled="!hasActiveFilters"
        @click="resetFilters"
      >
        Reset
      </button>
    </div>

    <!-- Content -->
    <div v-if="loading" class="state-box">
      Memuat data publikasi &amp; dokumentasi...
    </div>

    <div v-else-if="items.length === 0" class="state-box">
      <template v-if="hasActiveFilters">
        <strong>Tidak ada dokumentasi yang cocok dengan filter ini.</strong>
        <p>Coba ubah kata kunci pencarian atau klik tombol <b>Reset</b> untuk menampilkan semua berkas.</p>
      </template>
      <template v-else>
        <strong>Belum ada dokumentasi atau publikasi yang tersedia.</strong>
        <p>
          Unggah berkas dokumentasi/publikasi melalui tombol <b>+ Tambah Dokumentasi</b> atau dari halaman detail program.
        </p>
      </template>
    </div>

    <div v-else class="gallery-grid">
      <article v-for="item in items" :key="item.id" class="pub-card">
        <div class="card-top">
          <span class="badge" :class="getBadgeClass(item.documentType?.namaDokumen)">
            {{ item.documentType?.namaDokumen }}
          </span>
          <span class="source-pill" :class="item.sourceType === 'LINK' ? 'pill-link' : 'pill-file'">
            {{ item.sourceType === 'LINK' ? 'Link' : 'File' }}
          </span>
        </div>

        <h3 class="card-title" :title="item.program?.judulProgram">
          {{ item.program?.judulProgram || 'Program Tanpa Judul' }}
        </h3>

        <div class="card-meta">
          <div><b>Tahun:</b> {{ item.program?.tahun || '-' }}</div>
          <div><b>Unit:</b> {{ item.program?.unitPelaksana || '-' }}</div>
          <div><b>Pemohon:</b> {{ item.program?.lembagaPemohon || '-' }}</div>
          <div><b>Diunggah:</b> {{ formatDate(item.uploadedAt || item.updatedAt) }}</div>
        </div>

        <div class="card-actions">
          <button
            type="button"
            class="btn-primary btn-sm"
            @click="handleOpenItem(item)"
          >
            {{ item.sourceType === 'LINK' ? 'Buka Link' : 'Buka File' }}
          </button>
          <button
            type="button"
            class="btn-outline btn-sm"
            @click="goToProgram(item.programId)"
          >
            Detail Program
          </button>
        </div>
      </article>
    </div>

    <!-- Pagination -->
    <div v-if="!loading && pagination.totalPages > 1" class="pagination-bar">
      <button
        type="button"
        class="btn-secondary btn-sm"
        :disabled="pagination.page <= 1"
        @click="fetchPublications(pagination.page - 1)"
      >
        &larr; Sebelumnya
      </button>
      <span>Halaman {{ pagination.page }} dari {{ pagination.totalPages }}</span>
      <button
        type="button"
        class="btn-secondary btn-sm"
        :disabled="pagination.page >= pagination.totalPages"
        @click="fetchPublications(pagination.page + 1)"
      >
        Berikutnya &rarr;
      </button>
    </div>

    <!-- Modal Tambah Dokumentasi (Admin) -->
    <div v-if="showModal" class="modal-backdrop" @click.self="closeUploadModal">
      <div class="modal-card" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h2>Tambah Publikasi / Dokumentasi</h2>
          <button
            type="button"
            class="close-btn"
            :disabled="submitting"
            @click="closeUploadModal"
          >
            &times;
          </button>
        </div>

        <div v-if="modalError" class="alert alert-error">
          {{ modalError }}
        </div>

        <form @submit.prevent="submitUpload" class="modal-form">
          <div class="form-group">
            <label>Pilih Program TJSL</label>
            <select
              v-model="uploadForm.programId"
              class="input-control"
              :disabled="loadingPrograms || submitting"
              required
            >
              <option value="">
                {{ loadingPrograms ? 'Memuat program...' : '-- Pilih Program --' }}
              </option>
              <option v-for="prog in programOptions" :key="prog.id" :value="prog.id">
                [{{ prog.tahun }}] {{ prog.judulProgram }}
              </option>
            </select>
          </div>

          <div class="form-group">
            <label>Jenis Dokumentasi / Publikasi</label>
            <select
              v-model="uploadForm.documentTypeId"
              class="input-control"
              :disabled="submitting"
              required
            >
              <option value="">-- Pilih Jenis --</option>
              <option v-for="dt in documentTypes" :key="dt.id" :value="dt.id">
                {{ dt.namaDokumen }}
              </option>
            </select>
          </div>

          <div class="form-group">
            <label>Metode Sumber</label>
            <div class="mode-tabs">
              <button
                type="button"
                class="mode-tab"
                :class="{ active: uploadForm.mode === 'FILE' }"
                :disabled="submitting"
                @click="uploadForm.mode = 'FILE'"
              >
                Upload File
              </button>
              <button
                type="button"
                class="mode-tab"
                :class="{ active: uploadForm.mode === 'LINK' }"
                :disabled="submitting"
                @click="uploadForm.mode = 'LINK'"
              >
                Link Eksternal (Drive / IG / Berita)
              </button>
            </div>
          </div>

          <div v-if="uploadForm.mode === 'FILE'" class="form-group">
            <label>File Dokumentasi (Gambar / PDF / Dokumen)</label>
            <div
              class="dropzone"
              :class="{ dragging: isDragging, disabled: submitting }"
              @dragover.prevent="handleDragOver"
              @dragleave.prevent="isDragging = false"
              @drop.prevent="handleDrop"
            >
              <template v-if="uploadForm.file">
                <p class="file-selected">{{ uploadForm.file.name }}</p>
                <button
                  type="button"
                  class="link-btn"
                  :disabled="submitting"
                  @click="uploadForm.file = null"
                >
                  Ganti file
                </button>
              </template>
              <template v-else>
                <p>Seret file ke sini, atau</p>
                <label class="browse-btn" :class="{ disabled: submitting }">
                  Pilih File
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx"
                    :disabled="submitting"
                    @change="handleFileChange"
                    hidden
                  />
                </label>
                <span class="hint">PDF, gambar, Word, atau Excel — maksimal {{ maxSizeMb }}MB</span>
              </template>
            </div>
          </div>

          <div v-else class="form-group">
            <label>URL Link Eksternal</label>
            <input
              v-model="uploadForm.externalUrl"
              type="url"
              class="input-control"
              :disabled="submitting"
              placeholder="https://drive.google.com/... atau https://instagram.com/..."
            />
          </div>

          <div class="modal-footer">
            <button
              type="button"
              class="btn-secondary"
              :disabled="submitting"
              @click="closeUploadModal"
            >
              Batal
            </button>
            <button type="submit" class="btn-primary" :disabled="submitting">
              {{ submitting ? 'Menyimpan...' : 'Simpan' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pub-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  flex-wrap: wrap;
}

.page-header h1 {
  margin: 0;
  color: #165B46;
  font-size: 24px;
  font-weight: 800;
}

.page-header p {
  margin: 6px 0 0;
  color: #5B7F70;
  font-size: 13px;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 14px;
}

.summary-card {
  background: #ffffff;
  border: 1px solid #DFEDE5;
  border-radius: 14px;
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.summary-card span {
  font-size: 12px;
  color: #5B7F70;
  font-weight: 600;
}

.summary-card strong {
  font-size: 26px;
  color: #165B46;
  font-weight: 800;
}

.filter-card {
  background: #ffffff;
  border: 1px solid #DFEDE5;
  border-radius: 14px;
  padding: 14px;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}

.search-box {
  flex: 1 1 240px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  border: 1px solid #D3E4DA;
  border-radius: 9px;
  background: #ffffff;
  color: #5B7F70;
}

.search-box:focus-within {
  border-color: #1B7F5C;
}

.search-box input {
  border: none;
  background: transparent;
  padding: 9px 0;
  font-size: 13px;
  color: #1F3B30;
  width: 100%;
}

.search-box input:focus {
  outline: none;
}

.input-control {
  padding: 9px 12px;
  border: 1px solid #D3E4DA;
  border-radius: 9px;
  font-size: 13px;
  color: #1F3B30;
  background: #ffffff;
}

.gallery-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  gap: 16px;
}

.pub-card {
  background: #ffffff;
  border: 1px solid #DFEDE5;
  border-radius: 14px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  transition: box-shadow 0.18s ease, transform 0.18s ease;
}

.pub-card:hover {
  box-shadow: 0 10px 24px rgba(22, 91, 70, 0.08);
  transform: translateY(-2px);
}

.card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.badge {
  font-size: 10px;
  font-weight: 700;
  padding: 4px 8px;
  border-radius: 999px;
}

.badge-green {
  background: #E4F6EC;
  color: #0E6E50;
}

.badge-blue {
  background: #E6F2FF;
  color: #165B9E;
}

.badge-amber {
  background: #FFF4E0;
  color: #9A6200;
}

.source-pill {
  font-size: 10px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 6px;
}

.pill-file {
  background: #F1F5F9;
  color: #334155;
}

.pill-link {
  background: #EEF2FF;
  color: #3730A3;
}

.card-title {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: #165B46;
  line-height: 1.35;
}

.card-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: #536E63;
}

.card-actions {
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px solid #EEF5F1;
  display: flex;
  gap: 8px;
}

.btn-primary {
  background: #1B7F5C;
  color: #ffffff;
  border: 0;
  border-radius: 9px;
  padding: 9px 15px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.btn-primary:hover:not(:disabled) {
  background: #146649;
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-secondary {
  background: #EDF6F1;
  color: #165B46;
  border: 1px solid #D3E6DC;
  border-radius: 9px;
  padding: 9px 14px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.btn-secondary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-outline {
  background: #ffffff;
  color: #165B46;
  border: 1px solid #C8DED2;
  border-radius: 9px;
  padding: 8px 12px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.btn-sm {
  padding: 7px 12px;
  font-size: 12px;
  flex: 1;
}

.state-box {
  background: #ffffff;
  border: 1px dashed #C6DDD1;
  border-radius: 14px;
  padding: 36px 20px;
  text-align: center;
  color: #5B7F70;
  font-size: 13px;
}

.state-box strong {
  display: block;
  color: #165B46;
  margin-bottom: 6px;
}

.pagination-bar {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 14px;
  font-size: 13px;
  color: #165B46;
}

.alert {
  padding: 11px 14px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 500;
}

.alert-success {
  background: #E4F6EC;
  color: #0E6E50;
  border: 1px solid #BCE5CE;
}

.alert-error {
  background: #FEF2F2;
  color: #B91C1C;
  border: 1px solid #FECACA;
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 38, 29, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  z-index: 20000;
}

.modal-card {
  width: 100%;
  max-width: 480px;
  background: #ffffff;
  border-radius: 16px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.modal-header h2 {
  margin: 0;
  font-size: 17px;
  color: #165B46;
}

.close-btn {
  border: 0;
  background: transparent;
  font-size: 22px;
  color: #5B7F70;
  cursor: pointer;
}

.close-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.modal-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-group label {
  font-size: 12px;
  font-weight: 700;
  color: #165B46;
}

.mode-tabs {
  display: flex;
  gap: 8px;
}

.mode-tab {
  flex: 1;
  padding: 8px 10px;
  border: 1px solid #D3E4DA;
  border-radius: 8px;
  background: #F8FCFA;
  color: #486C5D;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.mode-tab.active {
  background: #DFF3E8;
  border-color: #2CB67D;
  color: #0E6E50;
}

.mode-tab:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.dropzone {
  border: 2px dashed #C6DDD1;
  border-radius: 12px;
  padding: 22px 16px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  background: #FBFDFC;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.dropzone.dragging {
  border-color: #1B7F5C;
  background: #EDF8F2;
}

.dropzone.disabled {
  opacity: 0.6;
}

.dropzone p {
  margin: 0;
  font-size: 13px;
  color: #5B7F70;
}

.file-selected {
  font-weight: 600;
  color: #165B46 !important;
  word-break: break-word;
}

.browse-btn {
  padding: 7px 14px;
  background: #1B7F5C;
  color: #ffffff !important;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.browse-btn:hover:not(.disabled) {
  background: #146649;
}

.browse-btn.disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.hint {
  font-size: 11px;
  color: #6B8B7D;
}

.link-btn {
  background: none;
  border: none;
  color: #1B7F5C;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  padding: 0;
}

.link-btn:hover:not(:disabled) {
  text-decoration: underline;
}

.link-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 6px;
}
</style>
