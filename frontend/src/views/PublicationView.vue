<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import documentService from '../services/document.service';
import programService from '../services/program.service';
import ConfirmDialog from '../components/common/ConfirmDialog.vue';

const router = useRouter();
const authStore = useAuthStore();

const isAdmin = computed(() => {
  const role = authStore.user?.role;
  return authStore.isAdmin || role === 'ADMIN' || role === 'admin';
});

const loading = ref(false);
const loadError = ref('');
const actionError = ref('');
const successMessage = ref('');
const openingId = ref(null);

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
  filters.search.trim() || filters.tahun || filters.grup || filters.sourceType,
));

// State Modal Tambah / Edit Item (Admin)
const showModal = ref(false);
const editingItem = ref(null);
const submitting = ref(false);
const uploadProgress = ref(0);
const loadingPrograms = ref(false);
const programOptions = ref([]);
const modalError = ref('');
const isDragging = ref(false);
const maxSizeMb = 10;

// State Konfirmasi Hapus Item (Admin)
const deleteTarget = ref(null);
const deleting = ref(false);

const uploadForm = reactive({
  programId: '',
  documentTypeId: '',
  judul: '',
  mode: 'FILE', // 'FILE' | 'LINK'
  file: null,
  externalUrl: '',
});

let searchTimer = null;
let successTimer = null;
let actionErrorTimer = null;
let latestRequestId = 0;

function showSuccess(msg) {
  clearTimeout(successTimer);
  successMessage.value = msg;
  successTimer = setTimeout(() => {
    successMessage.value = '';
  }, 4000);
}

function showActionError(msg) {
  clearTimeout(actionErrorTimer);
  actionError.value = msg;
  actionErrorTimer = setTimeout(() => {
    actionError.value = '';
  }, 5000);
}

function isValidHttpUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return ['http:', 'https:'].includes(parsed.protocol) && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

function formatStoredFilename(filePath) {
  if (!filePath) return '';
  const base = String(filePath).split(/[\\/]/).pop() || filePath;
  return base.replace(/^\d+-[a-f0-9]+-/i, '') || base;
}

function getItemLabel(item) {
  if (item?.judul && String(item.judul).trim()) {
    return String(item.judul).trim();
  }
  if (item?.sourceType === 'FILE' && item?.filePath) {
    return formatStoredFilename(item.filePath);
  }
  if (item?.sourceType === 'LINK' && item?.externalUrl) {
    try {
      const parsed = new URL(item.externalUrl);
      return `${parsed.hostname}${parsed.pathname !== '/' ? parsed.pathname : ''}`;
    } catch {
      return item.externalUrl;
    }
  }
  return '';
}

function getItemId(item) {
  return item?.itemId || item?.id;
}

async function extractErrorMessage(err, fallback) {
  if (err.response?.data instanceof Blob) {
    try {
      const text = await err.response.data.text();
      const parsed = JSON.parse(text);
      if (parsed?.message) return parsed.message;
    } catch {
      // Abaikan jika bukan JSON
    }
  }

  return (
    err.response?.data?.errors?.[0]?.message ||
    err.response?.data?.data?.[0]?.message ||
    err.response?.data?.message ||
    fallback
  );
}

async function fetchPublications(page = 1) {
  const requestId = ++latestRequestId;
  const targetPage = Math.max(1, Number(page) || 1);

  loading.value = true;
  loadError.value = '';

  try {
    const params = {
      page: targetPage,
      limit: pagination.limit,
    };
    if (filters.search.trim()) params.search = filters.search.trim();
    if (filters.tahun) params.tahun = filters.tahun;
    if (filters.grup) params.grup = filters.grup;
    if (filters.sourceType) params.sourceType = filters.sourceType;

    const res = await documentService.getPublications(params);
    if (requestId !== latestRequestId) return;

    const payload = res.data?.data || {};
    const meta = res.data?.meta || res.data?.pagination || {};
    const rows = Array.isArray(payload.items) ? payload.items.filter(Boolean) : [];
    const nextTotal = Number(meta.total ?? rows.length) || 0;
    const nextTotalPages = Math.max(1, Number(meta.totalPages) || 1);
    const nextPage = Math.max(1, Number(meta.page ?? targetPage) || 1);

    items.value = rows;
    availableYears.value = Array.isArray(payload.availableYears) ? payload.availableYears : [];
    documentTypes.value = Array.isArray(payload.documentTypes) ? payload.documentTypes : [];
    ringkasan.value = {
      totalSemua: Number(payload.ringkasan?.totalSemua) || 0,
      totalDokumentasi: Number(payload.ringkasan?.totalDokumentasi) || 0,
      totalPublikasi: Number(payload.ringkasan?.totalPublikasi) || 0,
      totalTestimoni: Number(payload.ringkasan?.totalTestimoni) || 0,
    };

    pagination.page = nextPage;
    pagination.total = nextTotal;
    pagination.totalPages = nextTotalPages;
  } catch (err) {
    if (requestId !== latestRequestId) return;
    items.value = [];
    loadError.value = await extractErrorMessage(
      err,
      'Gagal memuat data publikasi & dokumentasi',
    );
  } finally {
    if (requestId === latestRequestId) {
      loading.value = false;
    }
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
  if (!hasActiveFilters.value) return;
  clearTimeout(searchTimer);
  filters.search = '';
  filters.tahun = '';
  filters.grup = '';
  filters.sourceType = '';
  fetchPublications(1);
}

function goToPage(nextPage) {
  if (loading.value) return;
  const pageNum = Number(nextPage);
  if (
    !Number.isInteger(pageNum) ||
    pageNum < 1 ||
    pageNum > pagination.totalPages ||
    pageNum === pagination.page
  ) {
    return;
  }
  clearTimeout(searchTimer);
  fetchPublications(pageNum);
}

async function handleOpenItem(item) {
  if (!item) return;

  if (item.sourceType === 'LINK') {
    const rawUrl = String(item.externalUrl || '').trim();
    if (!rawUrl || !isValidHttpUrl(rawUrl)) {
      showActionError('Link eksternal tidak valid atau belum tersedia');
      return;
    }
    window.open(rawUrl, '_blank', 'noopener,noreferrer');
    return;
  }

  const targetItemId = getItemId(item);
  if (!targetItemId || openingId.value === targetItemId) return;

  openingId.value = targetItemId;
  try {
    const response = await documentService.getItemFile(targetItemId);
    const blob = response.data instanceof Blob ? response.data : new Blob([response.data]);
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (err) {
    showActionError(await extractErrorMessage(err, 'Gagal membuka file dokumen'));
  } finally {
    if (openingId.value === targetItemId) {
      openingId.value = null;
    }
  }
}

function goToProgram(programId) {
  if (!programId) return;
  router.push({
    name: 'programs.detail',
    params: { id: programId },
    query: { from: 'publications' },
  });
}

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('id-ID', {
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

function resetUploadForm() {
  uploadForm.programId = '';
  uploadForm.documentTypeId = documentTypes.value[0]?.id || '';
  uploadForm.judul = '';
  uploadForm.mode = 'FILE';
  uploadForm.file = null;
  uploadForm.externalUrl = '';
  uploadProgress.value = 0;
  modalError.value = '';
  isDragging.value = false;
}

function setUploadMode(mode) {
  if (submitting.value || uploadForm.mode === mode) return;
  uploadForm.mode = mode;
  modalError.value = '';
  isDragging.value = false;
}

async function ensureProgramOptionsLoaded() {
  if (programOptions.value.length > 0) return;
  loadingPrograms.value = true;
  try {
    const res = await programService.getPrograms({ limit: 100 });
    programOptions.value = Array.isArray(res.data?.data) ? res.data.data : [];
  } catch {
    modalError.value = 'Gagal memuat daftar program';
  } finally {
    loadingPrograms.value = false;
  }
}

async function openUploadModal() {
  if (!isAdmin.value) return;
  editingItem.value = null;
  resetUploadForm();
  showModal.value = true;
  await ensureProgramOptionsLoaded();
}

function openEditModal(item) {
  if (!isAdmin.value || !item) return;
  editingItem.value = item;
  resetUploadForm();
  uploadForm.programId = item.programId || item.program?.id || '';
  uploadForm.documentTypeId = item.documentTypeId || item.documentType?.id || '';
  uploadForm.judul = item.judul || '';
  uploadForm.mode = item.sourceType === 'LINK' ? 'LINK' : 'FILE';
  uploadForm.externalUrl = item.externalUrl || '';
  showModal.value = true;
}

function closeUploadModal() {
  if (submitting.value) return;
  showModal.value = false;
  editingItem.value = null;
  resetUploadForm();
}

function validateAndSetFile(file) {
  const allowedExt = ['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.doc', '.docx', '.xls', '.xlsx'];
  const fileName = String(file?.name || '');
  const lastDot = fileName.lastIndexOf('.');
  const ext = lastDot > 0 ? fileName.slice(lastDot).toLowerCase() : '';

  if (!allowedExt.includes(ext)) {
    modalError.value = 'Tipe file tidak didukung. Gunakan PDF, gambar, Word, atau Excel.';
    return;
  }
  if (!file.size) {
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

function handleDragLeave(event) {
  if (!event.currentTarget?.contains(event.relatedTarget)) {
    isDragging.value = false;
  }
}

function handleDrop(event) {
  isDragging.value = false;
  if (submitting.value) return;
  const file = event.dataTransfer?.files?.[0];
  if (file) validateAndSetFile(file);
}

async function resolveDocumentId(programId, documentTypeId) {
  const res = await documentService.getProgramDocuments(programId);
  const docs = Array.isArray(res.data?.data?.documents) ? res.data.data.documents : [];
  const matched = docs.find(
    (doc) => Number(doc.documentTypeId) === Number(documentTypeId),
  );
  return matched?.id || null;
}

async function submitUpload() {
  if (!isAdmin.value || submitting.value) return;

  modalError.value = '';
  const trimmedJudul = uploadForm.judul.trim();
  const trimmedUrl = uploadForm.externalUrl.trim();

  if (trimmedJudul.length > 200) {
    modalError.value = 'Judul/keterangan maksimal 200 karakter';
    return;
  }

  if (!editingItem.value) {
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
  } else if (
    uploadForm.mode === 'FILE' &&
    !uploadForm.file &&
    editingItem.value.sourceType !== 'FILE'
  ) {
    modalError.value = 'Pilih file baru untuk mengubah sumber item ke File';
    return;
  }

  if (uploadForm.mode === 'LINK') {
    if (!trimmedUrl) {
      modalError.value = 'Masukkan URL link eksternal';
      return;
    }
    if (!isValidHttpUrl(trimmedUrl)) {
      modalError.value = 'Format link tidak valid. Gunakan URL lengkap dengan http:// atau https://';
      return;
    }
    if (trimmedUrl.length > 2000) {
      modalError.value = 'URL link terlalu panjang (maksimal 2000 karakter)';
      return;
    }
  }

  submitting.value = true;
  uploadProgress.value = 0;

  try {
    if (editingItem.value) {
      const targetItemId = getItemId(editingItem.value);

      if (uploadForm.mode === 'FILE') {
        if (uploadForm.file) {
          await documentService.updateItemFile(
            targetItemId,
            uploadForm.file,
            trimmedJudul,
            (pct) => { uploadProgress.value = pct; },
          );
        } else {
          await documentService.updateItemJudul(targetItemId, trimmedJudul);
        }
      } else {
        await documentService.updateItemLink(targetItemId, trimmedUrl, trimmedJudul);
      }

      showModal.value = false;
      editingItem.value = null;
      resetUploadForm();
      showSuccess('Item dokumentasi / publikasi berhasil diperbarui');
      await fetchPublications(pagination.page);
    } else {
      const documentId = await resolveDocumentId(
        uploadForm.programId,
        uploadForm.documentTypeId,
      );

      if (!documentId) {
        modalError.value = 'Checklist dokumen untuk program ini tidak ditemukan';
        return;
      }

      if (uploadForm.mode === 'FILE') {
        await documentService.addItemFile(
          documentId,
          uploadForm.file,
          trimmedJudul,
          (pct) => { uploadProgress.value = pct; },
        );
      } else {
        await documentService.addItemLink(documentId, trimmedUrl, trimmedJudul);
      }

      showModal.value = false;
      resetUploadForm();
      showSuccess('Dokumentasi / publikasi berhasil ditambahkan');
      await fetchPublications(1);
    }
  } catch (err) {
    modalError.value = await extractErrorMessage(
      err,
      'Gagal menyimpan dokumentasi',
    );
  } finally {
    submitting.value = false;
    uploadProgress.value = 0;
  }
}

function askDeleteItem(item) {
  if (!isAdmin.value || !item) return;
  deleteTarget.value = item;
}

async function confirmDeleteItem() {
  if (!deleteTarget.value || deleting.value) return;

  deleting.value = true;
  const targetItemId = getItemId(deleteTarget.value);

  try {
    await documentService.deleteDocumentItem(targetItemId);
    deleteTarget.value = null;
    showSuccess('Item dokumentasi / publikasi berhasil dihapus');

    const nextPage = items.value.length <= 1 && pagination.page > 1
      ? pagination.page - 1
      : pagination.page;
    await fetchPublications(nextPage);
  } catch (err) {
    deleteTarget.value = null;
    showActionError(await extractErrorMessage(err, 'Gagal menghapus item dokumentasi'));
  } finally {
    deleting.value = false;
  }
}

onMounted(() => {
  fetchPublications(1);
});

onBeforeUnmount(() => {
  clearTimeout(searchTimer);
  clearTimeout(successTimer);
  clearTimeout(actionErrorTimer);
  latestRequestId += 1;
});
</script>

<template>
  <div class="pub-page">
    <div class="page-header">
      <div>
        <h1>Publikasi &amp; Dokumentasi</h1>
        <p>
          Galeri terpusat dokumentasi kegiatan, testimoni, narasi, dan publikasi dari seluruh program TJSL (mendukung banyak file &amp; link per program).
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
    <div v-if="actionError" class="alert alert-error">
      {{ actionError }}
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
          placeholder="Cari judul dokumentasi, judul program, pemohon, atau unit..."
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

    <div v-else-if="loadError" class="state-box state-box--error">
      <strong>Gagal memuat data publikasi &amp; dokumentasi.</strong>
      <p>{{ loadError }}</p>
      <button type="button" class="btn-secondary" @click="fetchPublications(pagination.page)">
        Coba Lagi
      </button>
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
      <article v-for="(item, index) in items" :key="getItemId(item) ?? index" class="pub-card">
        <div class="card-top">
          <span class="badge" :class="getBadgeClass(item.documentType?.namaDokumen)">
            {{ item.documentType?.namaDokumen || 'DOKUMEN' }}
          </span>
          <span class="source-pill" :class="item.sourceType === 'LINK' ? 'pill-link' : 'pill-file'">
            {{ item.sourceType === 'LINK' ? 'Link' : 'File' }}
          </span>
        </div>

        <div class="card-heading">
          <h3 class="card-title" :title="item.program?.judulProgram">
            {{ item.program?.judulProgram || 'Program Tanpa Judul' }}
          </h3>
          <p
            v-if="getItemLabel(item)"
            class="card-item-label"
            :title="getItemLabel(item)"
          >
            {{ getItemLabel(item) }}
          </p>
        </div>

        <div class="card-meta">
          <div><b>Tahun:</b> {{ item.program?.tahun || '-' }}</div>
          <div><b>Unit:</b> {{ item.program?.unitPelaksana || '-' }}</div>
          <div><b>Pemohon:</b> {{ item.program?.lembagaPemohon || '-' }}</div>
          <div>
            <b>Diunggah:</b> {{ formatDate(item.uploadedAt || item.updatedAt) }}
            <template v-if="item.uploadedBy?.name">
              · {{ item.uploadedBy.name }}
            </template>
          </div>
        </div>

        <div class="card-actions">
          <button
            type="button"
            class="btn-primary btn-sm"
            :disabled="openingId === getItemId(item)"
            @click="handleOpenItem(item)"
          >
            {{
              openingId === getItemId(item)
                ? 'Membuka...'
                : item.sourceType === 'LINK'
                  ? 'Buka Link'
                  : 'Buka File'
            }}
          </button>
          <button
            type="button"
            class="btn-outline btn-sm"
            :disabled="!item.programId"
            @click="goToProgram(item.programId)"
          >
            Detail Program
          </button>
        </div>

        <div v-if="isAdmin" class="card-admin-actions">
          <button
            type="button"
            class="link-btn"
            @click="openEditModal(item)"
          >
            Edit Item
          </button>
          <button
            type="button"
            class="link-btn link-btn--danger"
            @click="askDeleteItem(item)"
          >
            Hapus
          </button>
        </div>
      </article>
    </div>

    <!-- Pagination -->
    <div v-if="!loading && !loadError && pagination.totalPages > 1" class="pagination-bar">
      <button
        type="button"
        class="btn-secondary btn-sm"
        :disabled="pagination.page <= 1"
        @click="goToPage(pagination.page - 1)"
      >
        &larr; Sebelumnya
      </button>
      <span>Halaman {{ pagination.page }} dari {{ pagination.totalPages }}</span>
      <button
        type="button"
        class="btn-secondary btn-sm"
        :disabled="pagination.page >= pagination.totalPages"
        @click="goToPage(pagination.page + 1)"
      >
        Berikutnya &rarr;
      </button>
    </div>

    <!-- Modal Tambah / Edit Dokumentasi (Admin) -->
    <Teleport to="body">
      <div v-if="showModal" class="modal-backdrop" @click.self="closeUploadModal">
        <div class="modal-card" role="dialog" aria-modal="true">
          <div class="modal-header">
            <h2>
              {{
                editingItem
                  ? 'Edit Item Publikasi / Dokumentasi'
                  : 'Tambah Publikasi / Dokumentasi'
              }}
            </h2>
            <button
              type="button"
              class="close-btn"
              aria-label="Tutup"
              :disabled="submitting"
              @click="closeUploadModal"
            >
              &times;
            </button>
          </div>

          <div v-if="modalError" class="alert alert-error">
            {{ modalError }}
          </div>

          <form novalidate class="modal-form" @submit.prevent="submitUpload">
            <template v-if="editingItem">
              <div class="edit-context">
                <div><b>Program:</b> {{ editingItem.program?.judulProgram || '-' }}</div>
                <div><b>Jenis:</b> {{ editingItem.documentType?.namaDokumen || '-' }}</div>
              </div>
            </template>

            <template v-else>
              <div class="form-group">
                <label>Pilih Program TJSL</label>
                <select
                  v-model="uploadForm.programId"
                  class="input-control"
                  :disabled="loadingPrograms || submitting"
                >
                  <option value="">
                    {{ loadingPrograms ? 'Memuat program...' : '-- Pilih Program --' }}
                  </option>
                  <option v-for="prog in programOptions" :key="prog.id" :value="prog.id">
                    [{{ prog.tahun || '-' }}] {{ prog.judulProgram || '-' }}
                  </option>
                </select>
              </div>

              <div class="form-group">
                <label>Jenis Dokumentasi / Publikasi</label>
                <select
                  v-model="uploadForm.documentTypeId"
                  class="input-control"
                  :disabled="submitting"
                >
                  <option value="">-- Pilih Jenis --</option>
                  <option v-for="dt in documentTypes" :key="dt.id" :value="dt.id">
                    {{ dt.namaDokumen }}
                  </option>
                </select>
              </div>
            </template>

            <div class="form-group">
              <label>Judul / Keterangan Item</label>
              <input
                v-model="uploadForm.judul"
                type="text"
                maxlength="200"
                class="input-control"
                :disabled="submitting"
                placeholder="Contoh: Foto Penyerahan Bantuan, Liputan Media Online, Video Testimoni..."
              />
            </div>

            <div class="form-group">
              <label>Metode Sumber</label>
              <div class="mode-tabs">
                <button
                  type="button"
                  class="mode-tab"
                  :class="{ active: uploadForm.mode === 'FILE' }"
                  :disabled="submitting"
                  @click="setUploadMode('FILE')"
                >
                  Upload File
                </button>
                <button
                  type="button"
                  class="mode-tab"
                  :class="{ active: uploadForm.mode === 'LINK' }"
                  :disabled="submitting"
                  @click="setUploadMode('LINK')"
                >
                  Link Eksternal (Drive / IG / Berita)
                </button>
              </div>
            </div>

            <div v-if="uploadForm.mode === 'FILE'" class="form-group">
              <label>
                {{
                  editingItem?.sourceType === 'FILE'
                    ? 'Ganti File Dokumentasi'
                    : 'File Dokumentasi (Gambar / PDF / Dokumen)'
                }}
              </label>

              <p
                v-if="editingItem?.sourceType === 'FILE' && editingItem?.filePath && !uploadForm.file"
                class="current-file-note"
              >
                File saat ini: <strong>{{ formatStoredFilename(editingItem.filePath) }}</strong>
              </p>

              <div
                class="dropzone"
                :class="{ dragging: isDragging, disabled: submitting }"
                @dragover.prevent="handleDragOver"
                @dragleave.prevent="handleDragLeave"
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

              <div v-if="submitting && uploadProgress > 0" class="progress-wrap">
                <div class="progress-bar">
                  <div class="progress-fill" :style="{ width: `${uploadProgress}%` }"></div>
                </div>
                <span class="progress-text">Mengunggah {{ uploadProgress }}%</span>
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
                {{
                  submitting
                    ? 'Menyimpan...'
                    : editingItem
                      ? 'Simpan Perubahan'
                      : 'Simpan'
                }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <ConfirmDialog
      :show="!!deleteTarget"
      title="Hapus Item Dokumentasi"
      :message="`Yakin ingin menghapus item ${deleteTarget?.judul ? `&quot;${deleteTarget.judul}&quot;` : 'dokumentasi ini'}? Tindakan ini tidak bisa dibatalkan.`"
      confirm-label="Ya, Hapus"
      danger
      @confirm="confirmDeleteItem"
      @cancel="deleteTarget = null"
    />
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
  box-sizing: border-box;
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
  flex-shrink: 0;
}

.pill-file {
  background: #F1F5F9;
  color: #334155;
}

.pill-link {
  background: #EEF2FF;
  color: #3730A3;
}

.card-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.card-title {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: #165B46;
  line-height: 1.35;
  word-break: break-word;
}

.card-item-label {
  margin: 0;
  font-size: 12.5px;
  font-weight: 600;
  color: #1B7F5C;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: #536E63;
  word-break: break-word;
}

.card-actions {
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px solid #EEF5F1;
  display: flex;
  gap: 8px;
}

.card-admin-actions {
  display: flex;
  justify-content: flex-end;
  gap: 14px;
  padding-top: 6px;
  border-top: 1px dashed #E5F0EA;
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

.btn-outline:disabled {
  opacity: 0.5;
  cursor: not-allowed;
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

.state-box--error {
  border-color: #FECACA;
}

.state-box--error strong {
  color: #B91C1C;
}

.state-box--error .btn-secondary {
  margin-top: 10px;
}

.pagination-bar {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 14px;
  font-size: 13px;
  color: #165B46;
  flex-wrap: wrap;
}

.pagination-bar .btn-sm {
  flex: 0 0 auto;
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
  overflow-y: auto;
  box-sizing: border-box;
}

.modal-card {
  width: 100%;
  max-width: 490px;
  max-height: calc(100vh - 32px);
  overflow-y: auto;
  background: #ffffff;
  border-radius: 16px;
  padding: 20px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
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

.edit-context {
  background: #F4FAF7;
  border: 1px solid #D3E6DC;
  border-radius: 10px;
  padding: 10px 12px;
  font-size: 12.5px;
  color: #1F3B30;
  display: flex;
  flex-direction: column;
  gap: 4px;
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

.current-file-note {
  margin: 0;
  font-size: 12px;
  color: #486C5D;
  word-break: break-word;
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

.progress-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.progress-bar {
  height: 6px;
  border-radius: 999px;
  background: #E4F0EA;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: #1B7F5C;
  transition: width 0.2s ease;
}

.progress-text {
  font-size: 11px;
  color: #486C5D;
  font-weight: 600;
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

.link-btn--danger {
  color: #B91C1C;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 6px;
}

@media (max-width: 640px) {
  .filter-card {
    display: grid;
    grid-template-columns: 1fr;
  }

  .mode-tabs {
    flex-direction: column;
  }
}
</style>
