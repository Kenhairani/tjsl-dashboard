<script setup>
import { ref, reactive, onMounted, onBeforeUnmount, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useToast } from '../composables/useToast';
import programService from '../services/program.service';

import StatusBadge from '../components/common/StatusBadge.vue';
import Pagination from '../components/common/Pagination.vue';
import ConfirmDialog from '../components/common/ConfirmDialog.vue';

const router = useRouter();
const route = useRoute();
const authStore = useAuthStore();
const toast = useToast();

const programs = ref([]);
const isLoadingTable = ref(true);
const meta = reactive({ page: 1, limit: 10, total: 0, totalPages: 1 });

const filters = reactive({
  search: '',
  tahun: '',
  jenis: '',
  status: '',
  unit: typeof route.query.unit === 'string' ? route.query.unit : '',
  includeArchived: false,
});

const archiveTarget = ref(null);
let filterDebounceTimer = null;

function handleYearInput(event) {
  filters.tahun = event.target.value.replace(/\D/g, '').slice(0, 4);
}

function clearUnitFilter() {
  filters.unit = '';
  if (route.query.unit) {
    const nextQuery = { ...route.query };
    delete nextQuery.unit;
    router.replace({ query: nextQuery });
  }
}

async function loadPrograms() {
  isLoadingTable.value = true;
  try {
    const params = { page: meta.page, limit: meta.limit };
    if (filters.search.trim()) params.search = filters.search.trim();
    if (filters.tahun.trim()) params.tahun = filters.tahun.trim();
    if (filters.jenis.trim()) params.jenis = filters.jenis.trim();
    if (filters.status) params.status = filters.status;
    if (filters.unit.trim()) params.unit = filters.unit.trim();
    if (filters.includeArchived) params.includeArchived = 'true';

    const response = await programService.getPrograms(params);
    programs.value = response.data.data;
    Object.assign(meta, response.data.meta);
  } catch (err) {
    toast.error('Gagal memuat daftar program');
  } finally {
    isLoadingTable.value = false;
  }
}

watch([() => filters.search, () => filters.tahun, () => filters.jenis], () => {
  clearTimeout(filterDebounceTimer);
  filterDebounceTimer = setTimeout(() => {
    meta.page = 1;
    loadPrograms();
  }, 400);
});

watch([() => filters.status, () => filters.unit, () => filters.includeArchived], () => {
  clearTimeout(filterDebounceTimer);
  meta.page = 1;
  loadPrograms();
});

function handlePageChange(newPage) {
  meta.page = newPage;
  loadPrograms();
}

function goToDetail(id) {
  router.push({ name: 'programs.detail', params: { id } });
}

function goToEdit(id) {
  router.push({ name: 'programs.edit', params: { id } });
}

function goToCreate() {
  router.push({ name: 'programs.create' });
}

function askArchive(program) { archiveTarget.value = program; }

async function confirmArchive() {
  if (!archiveTarget.value) return;
  try {
    const archived = !archiveTarget.value.isArchived;
    await programService.archiveProgram(archiveTarget.value.id, archived);
    toast.success(`Program "${archiveTarget.value.judulProgram}" berhasil ${archived ? 'diarsipkan' : 'dipulihkan'}`);
    archiveTarget.value = null;
    loadPrograms();
  } catch (err) {
    toast.error(err.response?.data?.message || 'Gagal mengarsipkan program');
    archiveTarget.value = null;
  }
}

onMounted(loadPrograms);
onBeforeUnmount(() => clearTimeout(filterDebounceTimer));
</script>

<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>Program TJSL</h2>
        <p class="page-subtitle">Kelola program aktif TJSL. Program yang diarsipkan tetap tersimpan dan tidak dihapus permanen.</p>
      </div>
      <button v-if="authStore.isAdmin" class="btn-primary" @click="goToCreate">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14" /></svg>
        Tambah Program
      </button>
    </header>

    <section class="table-card">
      <div class="table-toolbar">
        <div class="search-box">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.3-4.3" /></svg>
          <input v-model="filters.search" type="text" placeholder="Cari judul program, no surat, atau lembaga pemohon..." />
        </div>
        <input
          :value="filters.tahun"
          type="text"
          inputmode="numeric"
          maxlength="4"
          class="filter-input"
          placeholder="Tahun"
          @input="handleYearInput"
        />
        <input v-model="filters.jenis" type="text" class="filter-input" placeholder="Jenis Program" />
        <div v-if="filters.unit" class="unit-filter">
          <span>Unit: {{ filters.unit }}</span>
          <button type="button" title="Hapus filter unit" @click="clearUnitFilter">×</button>
        </div>
        <select v-model="filters.status" class="filter-input">
          <option value="">Semua Status</option>
          <option value="LENGKAP">Lengkap</option>
          <option value="BELUM_LENGKAP">Belum Lengkap</option>
        </select>
        <label class="archive-toggle"><input v-model="filters.includeArchived" type="checkbox" /> Tampilkan arsip</label>
      </div>

      <!-- Tampilan Tabel (Desktop) -->
      <div class="table-wrapper desktop-only">
        <table>
          <thead>
            <tr>
              <th>No</th><th>Tahun</th><th>No Surat</th><th>Jenis</th>
              <th>Judul Program</th><th>Unit Pelaksana</th><th>Status</th>
              <th>Status Pengajuan</th><th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="isLoadingTable">
              <td colspan="9" class="empty-state">Memuat data...</td>
            </tr>
            <tr v-else-if="programs.length === 0">
              <td colspan="9">
                <div class="empty-state-block">
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 6h16M4 12h16M4 18h10" /></svg>
                  <p class="empty-title">Belum Ada Program TJSL</p>
                  <p class="empty-desc">Belum ada program yang sesuai dengan pencarian/filter yang dipilih.</p>
                  <button v-if="authStore.isAdmin" class="btn-primary" @click="goToCreate">+ Tambah Program</button>
                </div>
              </td>
            </tr>
            <tr v-for="(program, index) in programs" :key="program.id">
              <td>{{ (meta.page - 1) * meta.limit + index + 1 }}</td>
              <td>{{ program.tahun }}</td>
              <td>{{ program.noSurat || '-' }}</td>
              <td>{{ program.jenisProgram }}</td>
              <td class="col-judul">{{ program.judulProgram }}</td>
              <td>{{ program.unitPelaksana || '-' }}</td>
              <td><StatusBadge :status="program.statusProgram" /></td>
              <td>{{ program.statusPengajuan }}</td>
              <td>
                <div class="row-actions">
                  <button class="icon-btn" title="Lihat Detail" @click="goToDetail(program.id)">
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7Z" /><circle cx="12" cy="12" r="3" />
                    </svg>
                  </button>
                  <template v-if="authStore.isAdmin">
                    <button class="icon-btn" title="Edit Program" @click="goToEdit(program.id)">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                      </svg>
                    </button>
                    <button class="icon-btn icon-btn--danger" :title="program.isArchived ? 'Pulihkan Program' : 'Arsipkan Program'" @click="askArchive(program)">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M3 6h18" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path v-if="!program.isArchived" d="M10 11v6M14 11v6" /><path v-else d="M5 12h14M12 5v14" />
                      </svg>
                    </button>
                  </template>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Tampilan Kartu (Mobile) -->
      <div class="mobile-cards mobile-only">
        <div v-if="isLoadingTable" class="empty-state">Memuat data...</div>
        <div v-else-if="programs.length === 0" class="empty-state-block">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 6h16M4 12h16M4 18h10" /></svg>
          <p class="empty-title">Belum Ada Program TJSL</p>
          <p class="empty-desc">Belum ada program yang sesuai dengan pencarian/filter yang dipilih.</p>
          <button v-if="authStore.isAdmin" class="btn-primary" @click="goToCreate">+ Tambah Program</button>
        </div>
        <article
          v-else
          v-for="(program, index) in programs"
          :key="`m-${program.id}`"
          class="program-card"
        >
          <div class="program-card-top">
            <span class="program-card-meta">
              #{{ (meta.page - 1) * meta.limit + index + 1 }} · {{ program.tahun }} · {{ program.jenisProgram }}
            </span>
            <StatusBadge :status="program.statusProgram" />
          </div>

          <h3 class="program-card-title">{{ program.judulProgram }}</h3>

          <dl class="program-card-grid">
            <div>
              <dt>No Surat</dt>
              <dd>{{ program.noSurat || '-' }}</dd>
            </div>
            <div>
              <dt>Unit Pelaksana</dt>
              <dd>{{ program.unitPelaksana || '-' }}</dd>
            </div>
            <div class="full-span">
              <dt>Status Pengajuan</dt>
              <dd>{{ program.statusPengajuan }}</dd>
            </div>
          </dl>

          <div class="program-card-actions">
            <button class="card-action-btn" @click="goToDetail(program.id)">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7Z" /><circle cx="12" cy="12" r="3" />
              </svg>
              Detail
            </button>
            <template v-if="authStore.isAdmin">
              <button class="card-action-btn" @click="goToEdit(program.id)">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
                Edit
              </button>
              <button class="card-action-btn card-action-btn--danger" @click="askArchive(program)">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M3 6h18" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                </svg>
                {{ program.isArchived ? 'Pulihkan' : 'Arsipkan' }}
              </button>
            </template>
          </div>
        </article>
      </div>

      <Pagination :page="meta.page" :total-pages="meta.totalPages" :total="meta.total" @change="handlePageChange" />
    </section>

    <ConfirmDialog
      :show="!!archiveTarget"
      :title="archiveTarget?.isArchived ? 'Pulihkan Program' : 'Arsipkan Program'"
      :message="`Program &quot;${archiveTarget?.judulProgram}&quot; akan ${archiveTarget?.isArchived ? 'dipulihkan ke daftar aktif' : 'dipindahkan ke arsip. Data dan dokumen tetap tersimpan'}.`"
      :confirm-label="archiveTarget?.isArchived ? 'Pulihkan Program' : 'Arsipkan Program'"
      @confirm="confirmArchive"
      @cancel="archiveTarget = null"
    />
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.page-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-4);
  flex-wrap: wrap;
}

.page-header h2 {
  font-size: var(--text-xl);
}

.page-subtitle {
  margin: var(--space-1) 0 0;
  color: var(--color-ink-500);
  font-size: var(--text-sm);
}

.btn-primary {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-5);
  background: var(--color-primary-700);
  color: white;
  border: none;
  border-radius: var(--radius-md);
  font-size: var(--text-sm);
  font-weight: 600;
  white-space: nowrap;
}

.btn-primary:hover {
  background: var(--color-primary-800);
}

.table-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--space-5);
}

.table-toolbar {
  display: flex;
  gap: var(--space-3);
  flex-wrap: wrap;
  margin-bottom: var(--space-5);
}

.search-box {
  flex: 2;
  min-width: 220px;
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: 0 var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface-muted);
  color: var(--color-ink-500);
}

.search-box input {
  border: none;
  background: none;
  padding: var(--space-3) 0;
  font-size: var(--text-sm);
  width: 100%;
  color: var(--color-ink-900);
}

.search-box input:focus {
  outline: none;
}

.archive-toggle {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 0 6px;
  font-size: 11px;
  color: var(--color-ink-600);
  white-space: nowrap;
}

.archive-toggle input {
  accent-color: var(--color-primary-600);
}

.unit-filter {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 38px;
  max-width: 260px;
  padding: 0 8px 0 12px;
  border: 1px solid #BFE8D2;
  border-radius: var(--radius-md);
  background: #F0FAF4;
  color: var(--color-primary-700);
  font-size: var(--text-sm);
  font-weight: 600;
}

.unit-filter span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.unit-filter button {
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
}

.unit-filter button:hover {
  background: rgba(44, 182, 125, .10);
}

.filter-input {
  flex: 1;
  min-width: 140px;
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  font-size: var(--text-sm);
  font-family: var(--font-body);
  background: var(--color-surface-muted);
}

.filter-input:focus {
  outline: none;
  border-color: var(--color-primary-500);
  background: var(--color-surface);
}

.table-wrapper {
  overflow-x: auto;
}

.mobile-only {
  display: none;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--text-sm);
}

th {
  text-align: left;
  padding: var(--space-3);
  border-bottom: 1px solid var(--color-border);
  color: var(--color-ink-500);
  font-weight: 600;
  font-size: var(--text-xs);
  letter-spacing: 0.02em;
  white-space: nowrap;
}

td {
  padding: var(--space-3);
  color: var(--color-ink-900);
  vertical-align: top;
  border-bottom: 1px solid var(--color-surface-muted);
}

tbody tr:hover {
  background: var(--color-surface-muted);
}

.col-judul {
  min-width: 220px;
  max-width: 320px;
}

.empty-state {
  text-align: center;
  padding: var(--space-8);
  color: var(--color-ink-500);
}

.empty-state-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-8) var(--space-4);
  color: var(--color-ink-500);
}

.empty-title {
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--color-ink-700);
  margin: 0;
}

.empty-desc {
  font-size: var(--text-sm);
  margin: 0;
  text-align: center;
}

.row-actions {
  display: flex;
  gap: var(--space-1);
  white-space: nowrap;
}

.icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  background: none;
  border: none;
  color: var(--color-ink-500);
  border-radius: var(--radius-sm);
  flex-shrink: 0;
}

.icon-btn:hover {
  background: var(--color-primary-100);
  color: var(--color-primary-700);
}

.icon-btn--danger:hover {
  background: var(--color-danger-100);
  color: var(--color-danger-600);
}

/* Mobile Card Styles */
.mobile-cards {
  flex-direction: column;
  gap: 12px;
}

.program-card {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 14px;
  background: var(--color-surface);
  display: flex;
  flex-direction: column;
  gap: 10px;
  text-align: left;
}

.program-card-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.program-card-meta {
  font-size: var(--text-xs);
  font-weight: 600;
  color: var(--color-ink-500);
}

.program-card-title {
  margin: 0;
  font-size: var(--text-base);
  font-weight: 700;
  color: var(--color-ink-900);
  line-height: 1.4;
  word-break: break-word;
}

.program-card-grid {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 12px;
  padding-top: 8px;
  border-top: 1px solid var(--color-surface-muted);
}

.program-card-grid .full-span {
  grid-column: 1 / -1;
}

.program-card-grid dt {
  font-size: 11px;
  font-weight: 600;
  color: var(--color-ink-500);
  margin-bottom: 2px;
}

.program-card-grid dd {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-ink-900);
  word-break: break-word;
}

.program-card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--color-surface-muted);
}

.card-action-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface-muted);
  color: var(--color-ink-700);
  font-size: var(--text-xs);
  font-weight: 600;
  cursor: pointer;
}

.card-action-btn:hover {
  background: var(--color-primary-100);
  border-color: var(--color-primary-300);
  color: var(--color-primary-700);
}

.card-action-btn--danger {
  color: var(--color-danger-600);
}

.card-action-btn--danger:hover {
  background: var(--color-danger-100);
  border-color: var(--color-danger-200);
}

@media (max-width: 768px) {
  .desktop-only {
    display: none;
  }

  .mobile-only {
    display: flex;
  }

  .table-card {
    padding: var(--space-4);
  }

  .table-toolbar {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
  }

  .search-box {
    grid-column: 1 / -1;
    min-width: 0;
  }

  .filter-input {
    min-width: 0;
    width: 100%;
    box-sizing: border-box;
  }

  .unit-filter {
    grid-column: 1 / -1;
    max-width: none;
  }

  .archive-toggle {
    grid-column: 1 / -1;
    padding: 4px 2px;
  }
}

@media (max-width: 480px) {
  .table-toolbar {
    grid-template-columns: 1fr;
  }
}
</style>
