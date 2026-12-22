<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useToast } from '../composables/useToast';
import programService from '../services/program.service';
import monitoringService from '../services/monitoring.service';
import { formatDate } from '../utils/format';
import MonitoringFormModal from '../components/programs/MonitoringFormModal.vue';
import ConfirmDialog from '../components/common/ConfirmDialog.vue';

const route = useRoute();
const authStore = useAuthStore();
const toast = useToast();

const programs = ref([]);
const isLoading = ref(false);
const searchQuery = ref('');

const selectedProgram = ref(null);
const showFormModal = ref(false);
const editingItem = ref(null);
const deleteTarget = ref(null);

const monitoringsByProgram = ref({});
const loadingMonitoring = ref({});

const periodeLabel = {
  TAHUN_INI: 'Monitoring Tahun Ini',
  TAHUN_BERIKUTNYA: 'Monitoring Tahun Berikutnya',
};

const filteredPrograms = computed(() => {
  const query = searchQuery.value.trim().toLowerCase();

  if (!query) {
    return programs.value;
  }

  return programs.value.filter((program) => {
    const title = String(program.judulProgram || '').toLowerCase();
    const jenis = String(program.jenisProgram || '').toLowerCase();
    const tahun = String(program.tahun || '').toLowerCase();

    return (
      title.includes(query) ||
      jenis.includes(query) ||
      tahun.includes(query)
    );
  });
});

async function loadPrograms() {
  isLoading.value = true;

  try {
    const response = await programService.getPrograms({
      limit: 100,
    });

    programs.value = response.data.data || [];

    await loadAllMonitorings();

    const programId = route.query.programId;

    if (programId) {
      const program = programs.value.find(
        (item) => String(item.id) === String(programId),
      );

      if (program) {
        selectedProgram.value = program;
        showFormModal.value = false;
        editingItem.value = null;

        await loadMonitorings(program);
      }
    }
  } catch (err) {
    programs.value = [];
    toast.error('Gagal memuat daftar program');
  } finally {
    isLoading.value = false;
  }
}

async function loadAllMonitorings() {
  const monitoringMap = {};

  await Promise.all(
    programs.value.map(async (program) => {
      try {
        const response = await monitoringService.getProgramMonitorings(program.id);

        monitoringMap[program.id] = response.data.data || [];
      } catch (err) {
        monitoringMap[program.id] = [];
      }
    }),
  );

  monitoringsByProgram.value = monitoringMap;
}

async function loadMonitorings(program) {
  if (!program) return;

  loadingMonitoring.value = {
    ...loadingMonitoring.value,
    [program.id]: true,
  };

  try {
    const response = await monitoringService.getProgramMonitorings(program.id);

    monitoringsByProgram.value = {
      ...monitoringsByProgram.value,
      [program.id]: response.data.data || [],
    };
  } catch (err) {
    toast.error('Gagal memuat data monitoring');
  } finally {
    loadingMonitoring.value = {
      ...loadingMonitoring.value,
      [program.id]: false,
    };
  }
}

function getMonitorings(program) {
  return monitoringsByProgram.value[program.id] || [];
}

function isLoadingMonitoring(program) {
  return !!loadingMonitoring.value[program.id];
}

function openAddForm(program) {
  selectedProgram.value = program;
  editingItem.value = null;
  showFormModal.value = true;
}

function openEditForm(program, item) {
  selectedProgram.value = program;
  editingItem.value = item;
  showFormModal.value = true;
}

function closeForm() {
  showFormModal.value = false;
  editingItem.value = null;
}

async function handleSaved() {
  showFormModal.value = false;
  editingItem.value = null;

  if (selectedProgram.value) {
    await loadMonitorings(selectedProgram.value);
  }
}

function askDelete(program, item) {
  selectedProgram.value = program;
  deleteTarget.value = item;
}

async function confirmDelete() {
  if (!deleteTarget.value) return;

  try {
    await monitoringService.deleteMonitoring(deleteTarget.value.id);

    toast.success('Data monitoring berhasil dihapus');

    const program = selectedProgram.value;
    deleteTarget.value = null;

    if (program) {
      await loadMonitorings(program);
    }
  } catch (err) {
    toast.error(
      err.response?.data?.message || 'Gagal menghapus data monitoring',
    );

    deleteTarget.value = null;
  }
}

onMounted(loadPrograms);
</script>

<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h1>Monitoring</h1>
        <p class="page-subtitle">
          Kelola dan pantau data monitoring seluruh program TJSL.
        </p>
      </div>
    </header>

    <div class="toolbar">
      <div class="search-box">
        <input
          v-model="searchQuery"
          type="text"
          placeholder="Cari program..."
        />
      </div>

      <div class="program-count">
        {{ filteredPrograms.length }} Program
      </div>
    </div>

    <div v-if="isLoading" class="state-text">
      Memuat daftar program...
    </div>

    <div
      v-else-if="filteredPrograms.length === 0"
      class="empty-state"
    >
      <div class="empty-icon">📋</div>
      <h3>Program tidak ditemukan</h3>
      <p>
        Belum ada program yang sesuai dengan pencarian.
      </p>
    </div>

    <div v-else class="program-list">
      <div
        v-for="program in filteredPrograms"
        :key="program.id"
        class="program-card"
      >
        <div class="program-header">
          <div class="program-info">
            <div class="program-title-row">
              <h2>{{ program.judulProgram }}</h2>

              <span
                v-if="program.tahun"
                class="year-badge"
              >
                {{ program.tahun }}
              </span>
            </div>

            <div class="program-meta">
              <span v-if="program.jenisProgram">
                {{ program.jenisProgram }}
              </span>

              <span>
                {{ getMonitorings(program).length }} Data Monitoring
              </span>
            </div>
          </div>

          <button
            v-if="authStore.isAdmin"
            class="btn-primary"
            @click="openAddForm(program)"
          >
            + Tambah Monitoring
          </button>
        </div>

        <div class="program-divider"></div>

        <div
          v-if="isLoadingMonitoring(program)"
          class="state-text small"
        >
          Memuat data monitoring...
        </div>

        <div
          v-else-if="getMonitorings(program).length === 0"
          class="no-monitoring"
        >
          <div class="no-monitoring-status">
            <span class="no-monitoring-icon">!</span>
            <div>
              <strong>Belum ada data monitoring</strong>
              <p>Belum terdapat data monitoring untuk program ini.</p>
            </div>
          </div>

        </div>

        <div
          v-else
          class="monitoring-list"
        >
          <div
            v-for="item in getMonitorings(program)"
            :key="item.id"
            class="monitoring-card"
          >
            <div class="card-header">
              <span class="periode-badge">
                {{ periodeLabel[item.periode] || item.periode }}
              </span>

              <span class="tanggal">
                {{ formatDate(item.tanggalMonitoring) }}
              </span>
            </div>

            <div
              v-if="item.hasilMonitoring"
              class="monitoring-field"
            >
              <strong>Hasil Monitoring</strong>
              <p>{{ item.hasilMonitoring }}</p>
            </div>

            <div
              v-if="item.catatan"
              class="monitoring-field"
            >
              <strong>Catatan</strong>
              <p>{{ item.catatan }}</p>
            </div>

            <div
              v-if="item.tindakLanjut"
              class="monitoring-field"
            >
              <strong>Tindak Lanjut</strong>
              <p>{{ item.tindakLanjut }}</p>
            </div>

            <a
              v-if="item.dokumenPendukung"
              :href="item.dokumenPendukung"
              target="_blank"
              rel="noopener"
              class="doc-link"
            >
              Lihat Dokumen Pendukung →
            </a>

            <div class="card-footer">
              <span
                v-if="item.petugas"
                class="petugas"
              >
                Dicatat oleh {{ item.petugas.name }}
              </span>

              <span
                v-else
                class="petugas"
              >
                Petugas belum ditentukan
              </span>

              <div
                v-if="authStore.isAdmin"
                class="card-actions"
              >
                <button
                  class="link-btn"
                  @click="openEditForm(program, item)"
                >
                  Edit
                </button>

                <button
                  class="link-btn link-btn--danger"
                  @click="askDelete(program, item)"
                >
                  Hapus
                </button>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>

    <MonitoringFormModal
      v-if="selectedProgram"
      :show="showFormModal"
      :program-id="selectedProgram.id"
      :editing-item="editingItem"
      @close="closeForm"
      @saved="handleSaved"
    />

    <ConfirmDialog
      :show="!!deleteTarget"
      title="Hapus Data Monitoring"
      message="Yakin ingin menghapus data monitoring ini? Tindakan ini tidak bisa dibatalkan."
      confirm-label="Ya, Hapus"
      danger
      @confirm="confirmDelete"
      @cancel="deleteTarget = null"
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
}

.page-header h1 {
  font-size: var(--text-2xl);
  margin: 0;
}

.page-subtitle {
  margin: var(--space-1) 0 0;
  color: var(--color-ink-500);
  font-size: var(--text-sm);
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
}

.search-box {
  width: 100%;
  max-width: 480px;
}

.search-box input {
  width: 100%;
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  font-size: var(--text-sm);
  background: var(--color-surface);
}

.program-count {
  font-size: var(--text-sm);
  color: var(--color-ink-500);
  white-space: nowrap;
}

.program-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.program-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: var(--space-5);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.program-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-4);
}

.program-info {
  min-width: 0;
  flex: 1;
}

.program-title-row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  flex-wrap: wrap;
}

.program-title-row h2 {
  margin: 0;
  font-size: var(--text-lg);
  color: var(--color-ink-900);
}

.year-badge {
  display: inline-flex;
  align-items: center;
  padding: var(--space-1) var(--space-3);
  border-radius: 999px;
  background: var(--color-primary-100);
  color: var(--color-primary-600);
  font-size: var(--text-xs);
  font-weight: 600;
}

.program-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-3);
  margin-top: var(--space-2);
  color: var(--color-ink-500);
  font-size: var(--text-xs);
}

.program-meta span + span::before {
  content: '•';
  margin-right: var(--space-3);
}

.program-divider {
  height: 1px;
  background: var(--color-border);
}

.btn-primary {
  padding: var(--space-2) var(--space-4);
  background: var(--color-primary-600);
  color: white;
  border: none;
  border-radius: var(--radius-sm);
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}

.btn-primary:hover {
  opacity: 0.9;
}

.btn-outline {
  padding: var(--space-2) var(--space-4);
  background: transparent;
  color: var(--color-primary-600);
  border: 1px solid var(--color-primary-600);
  border-radius: var(--radius-sm);
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}

.btn-outline:hover {
  background: var(--color-primary-100);
}

.monitoring-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.monitoring-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  padding: var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.periode-badge {
  font-size: var(--text-xs);
  font-weight: 600;
  color: var(--color-primary-600);
  background: var(--color-primary-100);
  padding: var(--space-1) var(--space-3);
  border-radius: 999px;
}

.tanggal {
  font-size: var(--text-sm);
  color: var(--color-ink-500);
}

.monitoring-field {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.monitoring-field strong {
  font-size: var(--text-sm);
  color: var(--color-ink-700);
}

.monitoring-field p {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-ink-700);
  line-height: 1.5;
}

.doc-link {
  font-size: var(--text-sm);
  color: var(--color-primary-600);
  font-weight: 500;
  text-decoration: none;
}

.doc-link:hover {
  text-decoration: underline;
}

.card-footer {
  margin-top: var(--space-2);
  padding-top: var(--space-3);
  border-top: 1px solid var(--color-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.petugas {
  font-size: var(--text-xs);
  color: var(--color-ink-500);
}

.card-actions {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.link-btn {
  background: none;
  border: none;
  color: var(--color-primary-600);
  font-size: var(--text-sm);
  font-weight: 500;
  cursor: pointer;
  padding: 0;
}

.link-btn:hover {
  text-decoration: underline;
}

.link-btn--danger {
  color: var(--color-danger-600);
}

.no-monitoring {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-5);
  padding: var(--space-4) var(--space-5);
  border: 1px solid rgba(220, 38, 38, 0.18);
  border-left: 4px solid var(--color-danger-600);
  border-radius: var(--radius-sm);
  background: rgba(220, 38, 38, 0.04);
}

.no-monitoring-status {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
}

.no-monitoring-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--color-danger-600);
  color: #fff;
  font-size: var(--text-sm);
  font-weight: 700;
}

.no-monitoring strong {
  display: block;
  margin: 0;
  color: var(--color-danger-600);
  font-size: var(--text-sm);
  font-weight: 700;
  line-height: 1.4;
}

.no-monitoring p {
  margin: 3px 0 0;
  color: var(--color-ink-500);
  font-size: var(--text-xs);
  line-height: 1.5;
}

.state-text {
  color: var(--color-ink-500);
  padding: var(--space-4) 0;
}

.state-text.small {
  font-size: var(--text-sm);
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: var(--space-8);
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
}

.empty-icon {
  font-size: 32px;
  margin-bottom: var(--space-2);
}

.empty-state h3 {
  margin: 0;
  font-size: var(--text-lg);
  color: var(--color-ink-800);
}

.empty-state p {
  margin: var(--space-1) 0 0;
  font-size: var(--text-sm);
  color: var(--color-ink-500);
}

@media (max-width: 768px) {
  .program-header {
    flex-direction: column;
  }

  .toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .search-box {
    max-width: none;
  }

  .program-count {
    align-self: flex-start;
  }

  .card-header,
  .card-footer {
    align-items: flex-start;
    flex-direction: column;
  }

  .card-actions {
    align-self: flex-end;
  }

  .no-monitoring {
    align-items: stretch;
    flex-direction: column;
  }

  .no-monitoring-status {
    align-items: flex-start;
  }

  .no-monitoring .btn-outline {
    width: 100%;
  }

}
</style>
