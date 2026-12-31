<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useToast } from '../composables/useToast';
import documentService from '../services/document.service';
import programService from '../services/program.service';
import DocumentManageModal from '../components/programs/DocumentManageModal.vue';
import ConfirmDialog from '../components/common/ConfirmDialog.vue';

const route = useRoute();
const authStore = useAuthStore();
const toast = useToast();

const program = ref(null);
const documents = ref([]);
const ringkasan = ref({ totalDokumen: 0, totalTersedia: 0, totalItems: 0 });
const isLoading = ref(true);
const loadError = ref(false);
const openingKey = ref('');

const activeDocument = ref(null);
const activeEditingItem = ref(null);
const activeModalMode = ref('add-item'); // 'add-item' | 'edit-item' | 'replace-legacy'

const deleteTarget = ref(null);
const deleteDocItemTarget = ref(null);
const deleteItemTarget = ref(null);

const categories = [
  { value: 'SURVEI', label: 'Survei' },
  { value: 'PEMBAYARAN', label: 'Pembayaran' },
  { value: 'PELAKSANAAN', label: 'Pelaksanaan' },
  { value: 'CEREMONY', label: 'Ceremony' },
  { value: 'MONITORING_TAHUN_INI', label: 'Monitoring Tahun Ini' },
  { value: 'PENGUKURAN', label: 'Pengukuran' },
  { value: 'MONITORING_TAHUN_BERIKUTNYA', label: 'Monitoring Tahun Berikutnya' },
];

const showAddItem = ref(false);
const isAddingItem = ref(false);
const newItem = ref({
  kategori: 'SURVEI',
  namaDokumen: '',
  isRequired: false,
});

const grouped = computed(() => {
  const groups = {};
  categories.forEach((category) => {
    groups[category.value] = [];
  });

  documents.value.forEach((doc) => {
    const kategori = doc.documentType?.kategori;
    if (kategori && !groups[kategori]) groups[kategori] = [];
    if (kategori) groups[kategori].push(doc);
  });

  return groups;
});

const progressPercent = computed(() => {
  if (!ringkasan.value.totalDokumen) return 0;
  return Math.round(
    (ringkasan.value.totalTersedia / ringkasan.value.totalDokumen) * 100,
  );
});

const totalLampiran = computed(() =>
  documents.value.reduce((sum, doc) => {
    const items = getDocItems(doc);
    if (items.length > 0) return sum + items.length;
    return sum + (doc.status === 'TERSEDIA' ? 1 : 0);
  }, 0),
);

function getDocItems(doc) {
  return Array.isArray(doc?.items) ? doc.items.filter(Boolean) : [];
}

function hasMultiItems(doc) {
  return getDocItems(doc).length > 0;
}

function formatStoredFilename(filePath) {
  if (!filePath) return 'File Lampiran';
  const base = String(filePath).split(/[\\/]/).pop() || filePath;
  return base.replace(/^\d+-[a-f0-9]+-/i, '') || base;
}

function getItemDisplayTitle(item) {
  if (item?.judul && String(item.judul).trim()) {
    return String(item.judul).trim();
  }
  if (item?.sourceType === 'FILE') {
    return formatStoredFilename(item.filePath);
  }
  if (item?.externalUrl) {
    try {
      const parsed = new URL(item.externalUrl);
      const pathText = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname : '';
      return `${parsed.hostname}${pathText}`;
    } catch {
      return item.externalUrl;
    }
  }
  return 'Lampiran';
}

function formatShortDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

async function extractErrorMessage(err, fallback) {
  if (err?.response?.data instanceof Blob) {
    try {
      const text = await err.response.data.text();
      const parsed = JSON.parse(text);
      if (parsed?.message) return parsed.message;
    } catch {
      // Abaikan jika bukan JSON
    }
  }
  return (
    err?.response?.data?.errors?.[0]?.message ||
    err?.response?.data?.data?.[0]?.message ||
    err?.response?.data?.message ||
    fallback
  );
}

function closeActionMenu(event) {
  event?.currentTarget?.closest('details')?.removeAttribute('open');
}

async function loadData() {
  isLoading.value = true;
  loadError.value = false;
  try {
    const [programRes, documentsRes] = await Promise.all([
      programService.getProgramById(route.params.id),
      documentService.getProgramDocuments(route.params.id),
    ]);

    program.value = programRes.data.data;
    documents.value = documentsRes.data.data.documents || [];
    ringkasan.value = documentsRes.data.data.ringkasan || {
      totalDokumen: 0,
      totalTersedia: 0,
      totalItems: 0,
    };
  } catch (err) {
    console.error('Gagal memuat data dokumen:', err);
    loadError.value = true;
    toast.error(await extractErrorMessage(err, 'Gagal memuat data dokumen'));
  } finally {
    isLoading.value = false;
  }
}

function openAddItem(kategori) {
  newItem.value = {
    kategori,
    namaDokumen: '',
    isRequired: false,
  };
  showAddItem.value = true;
}

function closeAddItem() {
  if (!isAddingItem.value) showAddItem.value = false;
}

async function addDocumentType() {
  const namaDokumen = newItem.value.namaDokumen.trim();

  if (!namaDokumen) {
    toast.error('Nama item dokumen wajib diisi');
    return;
  }

  if (namaDokumen.length > 200) {
    toast.error('Nama item dokumen maksimal 200 karakter');
    return;
  }

  isAddingItem.value = true;

  try {
    await documentService.createDocumentType({
      programId: Number(route.params.id),
      kategori: newItem.value.kategori,
      namaDokumen,
      isRequired: newItem.value.isRequired,
    });

    const category = categories.find(
      (item) => item.value === newItem.value.kategori,
    );

    toast.success(
      `Item "${namaDokumen}" berhasil ditambahkan ke kategori ${category?.label || newItem.value.kategori}`,
    );

    showAddItem.value = false;
    newItem.value = {
      kategori: 'SURVEI',
      namaDokumen: '',
      isRequired: false,
    };

    await loadData();
  } catch (err) {
    console.error('Gagal menambahkan item dokumen:', err);
    toast.error(await extractErrorMessage(err, 'Gagal menambahkan item dokumen'));
  } finally {
    isAddingItem.value = false;
  }
}

function openAddDocItem(doc, event) {
  closeActionMenu(event);
  activeDocument.value = doc;
  activeEditingItem.value = null;
  activeModalMode.value = 'add-item';
}

function openEditDocItem(doc, item) {
  activeDocument.value = doc;
  activeEditingItem.value = item;
  activeModalMode.value = 'edit-item';
}

function openReplaceLegacy(doc, event) {
  closeActionMenu(event);
  activeDocument.value = doc;
  activeEditingItem.value = null;
  activeModalMode.value = 'replace-legacy';
}

function closeManageModal() {
  activeDocument.value = null;
  activeEditingItem.value = null;
  activeModalMode.value = 'add-item';
}

async function handleSaved() {
  closeManageModal();
  await loadData();
}

async function openBlobInNewTab(blobPromise, key) {
  if (openingKey.value === key) return;
  openingKey.value = key;
  try {
    const response = await blobPromise();
    const blob = response.data instanceof Blob ? response.data : new Blob([response.data]);
    const url = URL.createObjectURL(blob);
    const tab = window.open(url, '_blank', 'noopener,noreferrer');

    if (!tab) {
      URL.revokeObjectURL(url);
      toast.error(
        'Browser memblokir tab baru. Izinkan pop-up untuk membuka dokumen.',
      );
      return;
    }

    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (err) {
    console.error('Gagal membuka dokumen:', err);
    toast.error(await extractErrorMessage(err, 'Gagal membuka dokumen'));
  } finally {
    if (openingKey.value === key) {
      openingKey.value = '';
    }
  }
}

async function openDocumentLink(doc) {
  if (doc.sourceType !== 'FILE') {
    const rawUrl = String(doc.externalUrl || '').trim();
    if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
      toast.error('Link dokumen tidak valid atau belum tersedia');
      return;
    }
    window.open(rawUrl, '_blank', 'noopener,noreferrer');
    return;
  }

  await openBlobInNewTab(() => documentService.getFile(doc.id), `doc-${doc.id}`);
}

async function openDocumentItem(item) {
  if (!item) return;

  if (item.sourceType === 'LINK') {
    const rawUrl = String(item.externalUrl || '').trim();
    if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
      toast.error('Link dokumen tidak valid atau belum tersedia');
      return;
    }
    window.open(rawUrl, '_blank', 'noopener,noreferrer');
    return;
  }

  await openBlobInNewTab(
    () => documentService.getItemFile(item.id),
    `item-${item.id}`,
  );
}

function askDelete(doc, event) {
  closeActionMenu(event);
  deleteTarget.value = doc;
}

function askDeleteDocItem(doc, item) {
  deleteDocItemTarget.value = { doc, item };
}

function askDeleteItem(doc) {
  deleteItemTarget.value = doc;
}

async function confirmDeleteDocItem() {
  if (!deleteDocItemTarget.value) return;

  const { item } = deleteDocItemTarget.value;
  const label = getItemDisplayTitle(item);

  try {
    await documentService.deleteDocumentItem(item.id);
    toast.success(`Lampiran "${label}" berhasil dihapus`);
    deleteDocItemTarget.value = null;
    await loadData();
  } catch (err) {
    console.error('Gagal menghapus lampiran:', err);
    toast.error(await extractErrorMessage(err, 'Gagal menghapus lampiran'));
    deleteDocItemTarget.value = null;
  }
}

async function confirmDeleteItem() {
  if (!deleteItemTarget.value) return;

  const doc = deleteItemTarget.value;
  const itemName = doc.documentType?.namaDokumen || 'Item dokumen';

  if (!doc.documentType?.id) {
    toast.error('Data item dokumen tidak valid');
    deleteItemTarget.value = null;
    return;
  }

  try {
    await documentService.deleteDocumentType(
      doc.documentType.id,
      Number(route.params.id),
    );
    toast.success(`Item dokumen "${itemName}" berhasil dihapus dari program ini`);
    deleteItemTarget.value = null;
    await loadData();
  } catch (err) {
    console.error('Gagal menghapus item dokumen:', err);
    toast.error(await extractErrorMessage(err, 'Gagal menghapus item dokumen'));
    deleteItemTarget.value = null;
  }
}

async function confirmDelete() {
  if (!deleteTarget.value) return;

  const doc = deleteTarget.value;

  try {
    await documentService.deleteDocument(doc.id);
    toast.success(
      `Dokumen "${doc.documentType?.namaDokumen || 'Dokumen'}" berhasil dihapus`,
    );
    deleteTarget.value = null;
    await loadData();
  } catch (err) {
    console.error('Gagal menghapus dokumen:', err);
    toast.error(await extractErrorMessage(err, 'Gagal menghapus dokumen'));
    deleteTarget.value = null;
  }
}

onMounted(loadData);
</script>

<template>
  <div class="page">
    <p v-if="isLoading" class="state-text">Memuat data dokumen...</p>

    <template v-else-if="program">
      <header class="page-header">
        <router-link
          :to="`/programs/${route.params.id}`"
          class="breadcrumb"
        >
          ← Kembali ke Detail Program
        </router-link>

        <div class="title-row">
          <div>
            <h1>Dokumen — {{ program.judulProgram }}</h1>
            <p class="page-subtitle">
              Kelola checklist dokumen program. Setiap jenis dokumen mendukung unggah banyak file maupun link eksternal.
            </p>
          </div>
        </div>
      </header>

      <div class="progress-card">
        <div class="progress-info">
          <span class="progress-count">
            {{ ringkasan.totalTersedia }} / {{ ringkasan.totalDokumen }} Dokumen
            <span v-if="totalLampiran > ringkasan.totalTersedia" class="progress-sub">
              · {{ totalLampiran }} total file/link
            </span>
          </span>
          <span class="progress-percent">{{ progressPercent }}%</span>
        </div>

        <div class="progress-track">
          <div
            class="progress-fill"
            :style="{ width: `${progressPercent}%` }"
          ></div>
        </div>
      </div>

      <section
        v-for="category in categories"
        :key="category.value"
        class="category-section"
      >
        <div class="category-header">
          <div>
            <h3>{{ category.label }}</h3>
            <span class="category-count">
              {{ grouped[category.value].length }} item dokumen
            </span>
          </div>

          <button
            v-if="authStore.isAdmin"
            type="button"
            class="category-add-btn"
            @click="openAddItem(category.value)"
          >
            ＋ Tambah Item
          </button>
        </div>

        <div
          v-if="!grouped[category.value].length"
          class="category-empty"
        >
          Belum ada item dokumen pada kategori ini.
        </div>

        <div v-else class="doc-table">
          <div
            v-for="doc in grouped[category.value]"
            :key="doc.id"
            class="doc-row"
            :class="{ 'doc-row--multi': hasMultiItems(doc) }"
          >
            <div class="doc-row-main">
              <div class="doc-info">
                <span class="doc-name">
                  {{ doc.documentType?.namaDokumen }}
                </span>

                <span
                  class="doc-status"
                  :class="
                    doc.status === 'TERSEDIA'
                      ? 'status--ok'
                      : 'status--missing'
                  "
                >
                  {{ doc.status === 'TERSEDIA' ? 'Tersedia' : 'Belum Ada' }}
                </span>

                <span
                  v-if="hasMultiItems(doc)"
                  class="item-count-pill"
                >
                  {{ getDocItems(doc).length }} file/link
                </span>

                <span
                  v-if="doc.documentType?.isRequired"
                  class="required-badge"
                >
                  Wajib
                </span>
              </div>

              <div class="doc-actions">
                <!-- Mode Multi-Dokumen (sudah memiliki DocumentItem) -->
                <template v-if="hasMultiItems(doc)">
                  <button
                    v-if="authStore.isAdmin"
                    type="button"
                    class="action-btn action-btn--primary"
                    @click="openAddDocItem(doc)"
                  >
                    ＋ Tambah File / Link
                  </button>

                  <template v-if="authStore.isAdmin">
                    <details class="action-menu">
                      <summary class="action-btn action-btn--secondary">
                        Kelola <span aria-hidden="true">⌄</span>
                      </summary>
                      <div class="action-menu-panel">
                        <button type="button" @click="openAddDocItem(doc, $event)">
                          <strong>Tambah Lampiran Baru</strong>
                          <small>Tambahkan file atau link tanpa menimpa yang lama</small>
                        </button>
                        <button type="button" class="menu-danger" @click="askDelete(doc, $event)">
                          <strong>Hapus Semua Lampiran</strong>
                          <small>Menghapus seluruh file/link pada dokumen ini</small>
                        </button>
                      </div>
                    </details>

                    <button
                      v-if="doc.documentType?.programId === Number(route.params.id)"
                      type="button"
                      class="icon-action icon-action--danger"
                      title="Hapus item dokumen khusus program ini"
                      aria-label="Hapus item dokumen khusus program ini"
                      @click="askDeleteItem(doc)"
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M3 6h18" />
                        <path d="M8 6V4h8v2" />
                        <path d="M19 6l-1 14H6L5 6" />
                        <path d="M10 11v5M14 11v5" />
                      </svg>
                    </button>
                  </template>
                </template>

                <!-- Mode Single-Slot Lama yang sudah TERSEDIA -->
                <template v-else-if="doc.status === 'TERSEDIA'">
                  <button
                    type="button"
                    class="action-btn action-btn--primary"
                    :disabled="openingKey === `doc-${doc.id}`"
                    @click="openDocumentLink(doc)"
                  >
                    <span aria-hidden="true">↗</span>
                    {{ openingKey === `doc-${doc.id}` ? 'Membuka...' : 'Lihat' }}
                  </button>

                  <template v-if="authStore.isAdmin">
                    <details class="action-menu">
                      <summary class="action-btn action-btn--secondary">
                        Kelola <span aria-hidden="true">⌄</span>
                      </summary>
                      <div class="action-menu-panel">
                        <button type="button" @click="openAddDocItem(doc, $event)">
                          <strong>＋ Tambah File / Link Lain</strong>
                          <small>Simpan lebih dari satu lampiran pada dokumen ini</small>
                        </button>
                        <button type="button" @click="openReplaceLegacy(doc, $event)">
                          <strong>Ganti Dokumen</strong>
                          <small>Ganti file atau link yang tersimpan saat ini</small>
                        </button>
                        <button type="button" class="menu-danger" @click="askDelete(doc, $event)">
                          <strong>Hapus File</strong>
                          <small>Hanya menghapus file dari program ini</small>
                        </button>
                      </div>
                    </details>

                    <button
                      v-if="doc.documentType?.programId === Number(route.params.id)"
                      type="button"
                      class="icon-action icon-action--danger"
                      title="Hapus item dokumen khusus program ini"
                      aria-label="Hapus item dokumen khusus program ini"
                      @click="askDeleteItem(doc)"
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M3 6h18" />
                        <path d="M8 6V4h8v2" />
                        <path d="M19 6l-1 14H6L5 6" />
                        <path d="M10 11v5M14 11v5" />
                      </svg>
                    </button>
                  </template>
                </template>

                <!-- Status BELUM ADA -->
                <template v-else>
                  <button
                    v-if="authStore.isAdmin"
                    type="button"
                    class="action-btn action-btn--primary"
                    @click="openAddDocItem(doc)"
                  >
                    ＋ Upload Dokumen
                  </button>

                  <span v-else class="text-muted">
                    Dokumen belum tersedia
                  </span>

                  <button
                    v-if="authStore.isAdmin && doc.documentType?.programId === Number(route.params.id)"
                    type="button"
                    class="icon-action icon-action--danger"
                    title="Hapus item dokumen khusus program ini"
                    aria-label="Hapus item dokumen khusus program ini"
                    @click="askDeleteItem(doc)"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M3 6h18" />
                      <path d="M8 6V4h8v2" />
                      <path d="M19 6l-1 14H6L5 6" />
                      <path d="M10 11v5M14 11v5" />
                    </svg>
                  </button>
                </template>
              </div>
            </div>

            <!-- Daftar Item Multi-Dokumen -->
            <div v-if="hasMultiItems(doc)" class="doc-items-list">
              <div
                v-for="item in getDocItems(doc)"
                :key="item.id"
                class="doc-item-row"
              >
                <div class="doc-item-meta">
                  <span
                    class="item-source-badge"
                    :class="item.sourceType === 'LINK' ? 'item-source--link' : 'item-source--file'"
                  >
                    {{ item.sourceType === 'LINK' ? 'Link' : 'File' }}
                  </span>

                  <div class="doc-item-text">
                    <span class="doc-item-title" :title="getItemDisplayTitle(item)">
                      {{ getItemDisplayTitle(item) }}
                    </span>
                    <span class="doc-item-sub">
                      <template v-if="item.judul && item.sourceType === 'FILE' && item.filePath">
                        {{ formatStoredFilename(item.filePath) }}
                      </template>
                      <template v-else-if="item.judul && item.sourceType === 'LINK' && item.externalUrl">
                        {{ item.externalUrl }}
                      </template>
                      <template v-if="(item.judul && (item.filePath || item.externalUrl)) && formatShortDate(item.uploadedAt)">
                        ·
                      </template>
                      <template v-if="formatShortDate(item.uploadedAt)">
                        {{ formatShortDate(item.uploadedAt) }}
                      </template>
                      <template v-if="item.uploadedBy?.name">
                        · {{ item.uploadedBy.name }}
                      </template>
                    </span>
                  </div>
                </div>

                <div class="doc-item-actions">
                  <button
                    type="button"
                    class="item-btn item-btn--primary"
                    :disabled="openingKey === `item-${item.id}`"
                    @click="openDocumentItem(item)"
                  >
                    {{
                      openingKey === `item-${item.id}`
                        ? 'Membuka...'
                        : item.sourceType === 'LINK'
                          ? 'Buka Link ↗'
                          : 'Lihat ↗'
                    }}
                  </button>

                  <template v-if="authStore.isAdmin">
                    <button
                      type="button"
                      class="item-btn"
                      @click="openEditDocItem(doc, item)"
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      class="item-btn item-btn--danger"
                      @click="askDeleteDocItem(doc, item)"
                    >
                      Hapus
                    </button>
                  </template>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </template>

    <div v-else class="error-state">
      <p>{{ loadError ? 'Gagal memuat data dokumen program.' : 'Data program tidak ditemukan.' }}</p>
      <div class="error-actions">
        <router-link :to="`/programs/${route.params.id}`" class="cancel-btn">
          ← Kembali ke Detail Program
        </router-link>
        <button type="button" class="save-btn" @click="loadData">
          Coba Lagi
        </button>
      </div>
    </div>

    <Teleport to="body">
      <div
        v-if="showAddItem"
        class="overlay"
        @click.self="closeAddItem"
      >
        <div
          class="add-modal"
          role="dialog"
          aria-modal="true"
        >
          <div class="modal-header">
            <div>
              <span class="modal-eyebrow">DOKUMEN PROGRAM</span>
              <h3>Tambah Item Dokumen Baru</h3>
              <p>
                Tambahkan item dokumen khusus untuk program yang sedang dibuka.
              </p>
            </div>

            <button
              type="button"
              class="close-btn"
              :disabled="isAddingItem"
              aria-label="Tutup"
              @click="closeAddItem"
            >
              ×
            </button>
          </div>

          <form @submit.prevent="addDocumentType">
            <label class="field">
              <span class="field-label">
                Nama Dokumen <b>*</b>
              </span>

              <input
                v-model="newItem.namaDokumen"
                type="text"
                maxlength="200"
                placeholder="Contoh: Surat Rekomendasi Tambahan"
                :disabled="isAddingItem"
                autocomplete="off"
                autofocus
              />

              <span class="field-help">
                Maksimal 200 karakter.
              </span>
            </label>

            <label class="field">
              <span class="field-label">
                Kategori <b>*</b>
              </span>

              <select
                v-model="newItem.kategori"
                :disabled="isAddingItem"
              >
                <option
                  v-for="category in categories"
                  :key="category.value"
                  :value="category.value"
                >
                  {{ category.label }}
                </option>
              </select>
            </label>

            <label class="required-toggle">
              <input
                v-model="newItem.isRequired"
                type="checkbox"
                :disabled="isAddingItem"
              />

              <span>
                <strong>Dokumen wajib</strong>
                <small>
                  Penanda administratif. Tidak memengaruhi perhitungan status kelengkapan.
                </small>
              </span>
            </label>

            <div class="info-box">
              <div class="info-icon">i</div>
              <div>
                <strong>Item hanya berlaku untuk program ini</strong>
                <span>
                  Item akan ditambahkan sebagai checklist "Belum Ada" hanya
                  pada program yang sedang dibuka. Program lain tidak berubah.
                </span>
              </div>
            </div>

            <div class="modal-actions">
              <button
                type="button"
                class="cancel-btn"
                :disabled="isAddingItem"
                @click="closeAddItem"
              >
                Batal
              </button>

              <button
                type="submit"
                class="save-btn"
                :disabled="isAddingItem"
              >
                {{ isAddingItem ? 'Menyimpan...' : 'Simpan Item' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <DocumentManageModal
      :show="!!activeDocument"
      :document="activeDocument"
      :editing-item="activeEditingItem"
      :mode="activeModalMode"
      :program-id="route.params.id"
      @close="closeManageModal"
      @saved="handleSaved"
    />

    <ConfirmDialog
      :show="!!deleteDocItemTarget"
      title="Hapus Lampiran"
      :message="
        `Yakin ingin menghapus lampiran &quot;${
          deleteDocItemTarget ? getItemDisplayTitle(deleteDocItemTarget.item) : ''
        }&quot; dari dokumen &quot;${
          deleteDocItemTarget?.doc?.documentType?.namaDokumen || 'Dokumen'
        }&quot;?`
      "
      confirm-label="Ya, Hapus"
      danger
      @confirm="confirmDeleteDocItem"
      @cancel="deleteDocItemTarget = null"
    />

    <ConfirmDialog
      :show="!!deleteTarget"
      title="Hapus Semua Lampiran Dokumen"
      :message="
        `Yakin ingin menghapus seluruh file/link pada dokumen &quot;${
          deleteTarget?.documentType?.namaDokumen || 'Dokumen'
        }&quot;? File akan terhapus permanen dan status checklist kembali ke Belum Ada.`
      "
      confirm-label="Ya, Hapus Semua"
      danger
      @confirm="confirmDelete"
      @cancel="deleteTarget = null"
    />

    <ConfirmDialog
      :show="!!deleteItemTarget"
      title="Hapus Item Dokumen"
      :message="
        `Item &quot;${
          deleteItemTarget?.documentType?.namaDokumen || 'Dokumen'
        }&quot; akan dihapus hanya dari program ini beserta seluruh file/checklist item tersebut. Program lain tidak berubah.`
      "
      confirm-label="Ya, Hapus Item"
      danger
      @confirm="confirmDeleteItem"
      @cancel="deleteItemTarget = null"
    />
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.state-text {
  color: var(--color-ink-500);
  padding: var(--space-5);
}

.error-state {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: var(--space-6);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-4);
  text-align: center;
  color: var(--color-ink-500);
}

.error-state p {
  margin: 0;
  font-size: var(--text-sm);
}

.error-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: center;
}

.error-actions a {
  text-decoration: none;
}

.page-header {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-4);
}

.breadcrumb {
  font-size: var(--text-sm);
  color: var(--color-primary-600);
  font-weight: 500;
  text-decoration: none;
}

.breadcrumb:hover {
  text-decoration: underline;
}

.page-header h1 {
  margin-top: var(--space-2);
  font-size: var(--text-2xl);
}

.page-subtitle {
  margin-top: var(--space-2);
  color: var(--color-ink-500);
  font-size: var(--text-sm);
  line-height: 1.6;
}

.progress-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: var(--space-5);
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.progress-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 600;
}

.progress-count {
  color: var(--color-ink-900);
}

.progress-sub {
  font-weight: 500;
  font-size: var(--text-sm);
  color: var(--color-ink-500);
}

.progress-percent {
  color: var(--color-primary-600);
}

.progress-track {
  height: 10px;
  background: var(--color-ink-100);
  border-radius: 999px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: var(--color-success-600);
  transition: width 0.3s ease;
}

.category-section {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: var(--space-5);
}

.category-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  margin-bottom: var(--space-4);
}

.category-header h3 {
  margin: 0;
  font-size: var(--text-base);
  color: var(--color-ink-900);
}

.category-count {
  display: block;
  margin-top: 4px;
  color: var(--color-ink-500);
  font-size: var(--text-xs);
}

.category-add-btn {
  border: 1px solid var(--color-primary-600);
  background: transparent;
  color: var(--color-primary-600);
  border-radius: var(--radius-md);
  padding: 8px 14px;
  font-weight: 700;
  font-size: var(--text-xs);
  cursor: pointer;
  white-space: nowrap;
}

.category-add-btn:hover {
  background: var(--color-primary-50, rgba(0, 102, 204, 0.06));
}

.category-empty {
  padding: 18px;
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-md);
  color: var(--color-ink-500);
  font-size: var(--text-sm);
  text-align: center;
}

.doc-table {
  display: flex;
  flex-direction: column;
}

.doc-row {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-3) 0;
  border-bottom: 1px solid var(--color-border);
}

.doc-row:last-child {
  border-bottom: none;
}

.doc-row-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  flex-wrap: wrap;
}

.doc-info {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.doc-name {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-ink-900);
}

.doc-status {
  font-size: var(--text-xs);
  font-weight: 600;
  padding: var(--space-1) var(--space-2);
  border-radius: 999px;
}

.status--ok {
  background: var(--color-success-100);
  color: var(--color-success-600);
}

.status--missing {
  background: var(--color-ink-100);
  color: var(--color-ink-500);
}

.item-count-pill {
  font-size: 11px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--color-primary-50, #f0f9ff);
  color: var(--color-primary-700, #0d68ad);
}

.required-badge {
  font-size: var(--text-xs);
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 999px;
  background: rgba(245, 158, 11, 0.12);
  color: #b45309;
}

.doc-actions {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
}

.doc-items-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-radius: var(--radius-md);
  background: var(--color-surface-muted, #f8fafc);
  border: 1px solid var(--color-border);
}

.doc-item-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 10px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 9px;
}

.doc-item-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex: 1;
}

.item-source-badge {
  flex: 0 0 auto;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  padding: 3px 7px;
  border-radius: 6px;
}

.item-source--file {
  background: #f1f5f9;
  color: #334155;
}

.item-source--link {
  background: #eef2ff;
  color: #3730a3;
}

.doc-item-text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.doc-item-title {
  font-size: var(--text-xs);
  font-weight: 600;
  color: var(--color-ink-900);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.doc-item-sub {
  font-size: 11px;
  color: var(--color-ink-500);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.doc-item-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.item-btn {
  padding: 5px 10px;
  border: 1px solid var(--color-border);
  border-radius: 7px;
  background: var(--color-surface);
  color: var(--color-ink-700);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}

.item-btn:hover:not(:disabled) {
  background: var(--color-ink-100);
}

.item-btn--primary {
  border-color: var(--color-primary-200, #bae6fd);
  background: var(--color-primary-50, #f0f9ff);
  color: var(--color-primary-700, #0d68ad);
}

.item-btn--primary:hover:not(:disabled) {
  background: var(--color-primary-100, #e0f2fe);
}

.item-btn--danger {
  border-color: rgba(220, 38, 38, 0.25);
  color: var(--color-danger-600);
  background: rgba(220, 38, 38, 0.04);
}

.item-btn--danger:hover:not(:disabled) {
  background: rgba(220, 38, 38, 0.12);
}

.action-btn {
  min-height: 36px;
  border-radius: 9px;
  padding: 8px 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: var(--text-xs);
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
  text-decoration: none;
}

.action-btn--primary {
  border: 1px solid var(--color-primary-600);
  background: var(--color-primary-600);
  color: white;
}

.action-btn--primary:hover:not(:disabled) {
  filter: brightness(0.96);
}

.action-btn--secondary {
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-ink-700);
  list-style: none;
}

.action-btn--secondary::-webkit-details-marker {
  display: none;
}

.action-btn--secondary:hover {
  background: var(--color-ink-100);
}

.action-menu {
  position: relative;
}

.action-menu summary {
  list-style: none;
}

.action-menu summary::-webkit-details-marker {
  display: none;
}

.action-menu-panel {
  position: absolute;
  right: 0;
  top: calc(100% + 7px);
  z-index: 30;
  width: 255px;
  padding: 6px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
  box-shadow: 0 14px 30px rgba(15, 23, 42, 0.14);
}

.action-menu-panel button {
  width: 100%;
  border: 0;
  background: transparent;
  padding: 10px;
  border-radius: 8px;
  text-align: left;
  cursor: pointer;
  font-family: inherit;
}

.action-menu-panel button:hover {
  background: var(--color-ink-100);
}

.action-menu-panel strong,
.action-menu-panel small {
  display: block;
}

.action-menu-panel strong {
  color: var(--color-ink-900);
  font-size: var(--text-xs);
}

.action-menu-panel small {
  margin-top: 3px;
  color: var(--color-ink-500);
  font-size: 11px;
  line-height: 1.35;
}

.action-menu-panel .menu-danger strong {
  color: var(--color-danger-600);
}

.icon-action {
  width: 36px;
  height: 36px;
  border: 1px solid var(--color-border);
  border-radius: 9px;
  background: var(--color-surface);
  color: var(--color-ink-500);
  cursor: pointer;
  font-size: 18px;
  line-height: 1;
}

.icon-action svg {
  width: 17px;
  height: 17px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.icon-action:hover {
  background: var(--color-ink-100);
}

.icon-action--danger:hover {
  border-color: rgba(220, 38, 38, 0.25);
  color: var(--color-danger-600);
  background: rgba(220, 38, 38, 0.06);
}

.text-muted {
  font-size: var(--text-sm);
  color: var(--color-ink-500);
}

.overlay {
  position: fixed;
  inset: 0;
  z-index: 110000;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(17, 65, 48, 0.40);
}

.add-modal {
  width: min(560px, 100%);
  max-height: calc(100vh - 48px);
  overflow-y: auto;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: 0 24px 60px rgba(15, 23, 42, 0.2);
  padding: 24px;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 22px;
}

.modal-eyebrow {
  display: inline-block;
  margin-bottom: 6px;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: var(--color-primary-600);
}

.modal-header h3 {
  margin: 0;
  font-size: 20px;
  color: var(--color-ink-900);
}

.modal-header p {
  margin: 6px 0 0;
  color: var(--color-ink-500);
  font-size: var(--text-sm);
  line-height: 1.5;
}

.close-btn {
  width: 36px;
  height: 36px;
  border: 0;
  background: transparent;
  border-radius: 8px;
  font-size: 28px;
  color: var(--color-ink-500);
  cursor: pointer;
  line-height: 1;
}

.close-btn:hover {
  background: var(--color-ink-100);
}

.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 16px;
}

.field-label {
  font-size: var(--text-sm);
  font-weight: 700;
  color: var(--color-ink-900);
}

.field-label b {
  color: var(--color-danger-600);
}

.field input,
.field select {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 11px 12px;
  background: var(--color-surface);
  color: var(--color-ink-900);
  font: inherit;
}

.field input:focus,
.field select:focus {
  outline: none;
  border-color: var(--color-primary-600);
}

.field-help {
  font-size: 11px;
  color: var(--color-ink-500);
}

.required-toggle {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  margin: 4px 0 18px;
  cursor: pointer;
}

.required-toggle input {
  margin-top: 3px;
}

.required-toggle span {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: var(--text-sm);
}

.required-toggle small {
  color: var(--color-ink-500);
  line-height: 1.4;
}

.info-box {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 13px 14px;
  border-radius: var(--radius-md);
  background: var(--color-ink-100);
  color: var(--color-ink-700);
  font-size: var(--text-xs);
  line-height: 1.5;
  margin-bottom: 20px;
}

.info-box > div:last-child {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.info-box strong {
  color: var(--color-ink-900);
}

.info-icon {
  width: 20px;
  height: 20px;
  flex: 0 0 20px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--color-primary-600);
  color: white;
  font-size: 11px;
  font-weight: 800;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.cancel-btn,
.save-btn {
  border-radius: var(--radius-md);
  padding: 10px 16px;
  font-weight: 700;
  cursor: pointer;
  font: inherit;
}

.cancel-btn {
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-ink-700);
}

.cancel-btn:hover {
  background: var(--color-ink-100);
}

.save-btn {
  border: 1px solid var(--color-primary-600);
  background: var(--color-primary-600);
  color: white;
}

.save-btn:hover {
  filter: brightness(0.96);
}

button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

@media (max-width: 700px) {
  .progress-card,
  .category-section {
    padding: var(--space-4);
  }

  .category-header {
    align-items: flex-start;
    flex-direction: column;
  }

  .category-add-btn {
    width: 100%;
  }

  .doc-row-main {
    align-items: flex-start;
    flex-direction: column;
  }

  .doc-name {
    word-break: break-word;
  }

  .doc-actions {
    width: 100%;
    justify-content: flex-start;
  }

  .doc-item-row {
    flex-direction: column;
    align-items: flex-start;
  }

  .doc-item-meta {
    width: 100%;
  }

  .doc-item-actions {
    width: 100%;
    justify-content: flex-end;
  }

  .action-menu-panel {
    left: 0;
    right: auto;
    width: min(255px, calc(100vw - 64px));
  }

  .overlay {
    padding: 12px;
  }

  .add-modal {
    max-height: calc(100vh - 24px);
    padding: 18px;
  }

  .modal-actions {
    flex-direction: column-reverse;
  }

  .cancel-btn,
  .save-btn {
    width: 100%;
  }
}
</style>
