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
const selectedYear = ref('');
const selectedStatus = ref('');

const hasActiveFilters = computed(() => Boolean(
  searchQuery.value.trim() || selectedYear.value || selectedStatus.value,
));

const selectedProgram = ref(null);
const showFormModal = ref(false);
const editingItem = ref(null);
const defaultPeriode = ref('TAHUN_1_TW_1');
const deleteTarget = ref(null);

const monitoringsByProgram = ref({});
const loadingMonitoring = ref({});
const activeTrackerYearByProgram = ref({});
const openingFileKey = ref('');

const SUSTAINABILITY_GROUPS = Array.from({ length: 5 }, (_, yearIdx) => {
  const tahun = yearIdx + 1;
  return {
    yearKey: `TAHUN_${tahun}`,
    yearLabel: `Tahun ke-${tahun}`,
    shortYearLabel: `Thn ${tahun}`,
    slots: Array.from({ length: 4 }, (_, twIdx) => {
      const tw = twIdx + 1;
      const startMonth = yearIdx * 12 + twIdx * 3 + 1;
      const endMonth = startMonth + 2;
      return {
        key: `TAHUN_${tahun}_TW_${tw}`,
        shortLabel: `TW ${tw}`,
        subLabel: `Bulan ${startMonth}–${endMonth}`,
      };
    }),
  };
});

const SUSTAINABILITY_SLOTS = SUSTAINABILITY_GROUPS.flatMap((group) => group.slots);
const TOTAL_SLOTS = SUSTAINABILITY_SLOTS.length; // 20 Triwulan (5 Tahun)

const periodeLabel = Object.fromEntries(
  SUSTAINABILITY_GROUPS.flatMap((group) =>
    group.slots.map((slot) => [
      slot.key,
      `Keberlanjutan ${group.yearLabel} · Triwulan ${slot.shortLabel.replace('TW ', '')} (${slot.subLabel.replace('Bulan', 'Bln')})`,
    ]),
  ),
);

function getMonitorings(program) {
  return monitoringsByProgram.value[program.id] || [];
}

const selectedProgramUsedPeriodes = computed(() => {
  if (!selectedProgram.value) return [];
  return getMonitorings(selectedProgram.value)
    .map((item) => item.periode)
    .filter(Boolean);
});

function getSlotRecord(program, slotKey) {
  return getMonitorings(program).find((item) => item.periode === slotKey) || null;
}

function getGroupFilledCount(program, group) {
  return group.slots.filter((slot) => Boolean(getSlotRecord(program, slot.key))).length;
}

function getActiveTrackerYear(program) {
  return activeTrackerYearByProgram.value[program.id] || 'TAHUN_1';
}

function setActiveTrackerYear(program, yearKey) {
  activeTrackerYearByProgram.value = {
    ...activeTrackerYearByProgram.value,
    [program.id]: yearKey,
  };
}

function getVisibleTrackerGroups(program) {
  const activeKey = getActiveTrackerYear(program);
  if (activeKey === 'ALL') return SUSTAINABILITY_GROUPS;
  return SUSTAINABILITY_GROUPS.filter((group) => group.yearKey === activeKey);
}

function getSustainabilityStats(program) {
  const filledCount = SUSTAINABILITY_SLOTS.filter((slot) =>
    Boolean(getSlotRecord(program, slot.key)),
  ).length;

  let status = 'BELUM';
  if (filledCount === TOTAL_SLOTS) {
    status = 'LENGKAP';
  } else if (filledCount > 0) {
    status = 'SEBAGIAN';
  }

  return {
    filledCount,
    totalCount: TOTAL_SLOTS,
    status,
  };
}

function hasOmset(item) {
  return item.omset !== null && item.omset !== undefined && item.omset !== '';
}

function formatRupiah(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '-';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(num);
}

function formatStoredFilename(filePath) {
  if (!filePath) return 'Lampiran';
  const base = String(filePath).split(/[\\/]/).pop() || filePath;
  return base.replace(/^\d+-[a-f0-9]+-/i, '') || base;
}

function hasFinancialInfo(item) {
  return hasOmset(item) || Boolean(item.catatanKeuangan) || Boolean(item.fileKeuangan);
}

function hasSupportingDoc(item) {
  return Boolean(item.dokumenPendukungFile) || Boolean(item.dokumenPendukung);
}

function hasAnyAttachment(item) {
  return Boolean(item.fileOutcome || item.fileKeuangan || hasSupportingDoc(item));
}

async function openMonitoringFile(item, field) {
  const key = `${item.id}-${field}`;
  if (openingFileKey.value === key) return;

  openingFileKey.value = key;
  try {
    const response = await monitoringService.getMonitoringFile(item.id, field);
    const blob = response.data instanceof Blob ? response.data : new Blob([response.data]);
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (err) {
    toast.error(err.response?.data?.message || 'Gagal membuka file lampiran');
  } finally {
    if (openingFileKey.value === key) {
      openingFileKey.value = '';
    }
  }
}

const availableYears = computed(() => {
  const years = new Set(
    programs.value.map((p) => p.tahun).filter(Boolean),
  );
  return Array.from(years).sort((a, b) => Number(b) - Number(a));
});

const summaryStats = computed(() => {
  let complete = 0;
  let partial = 0;
  let empty = 0;

  for (const program of programs.value) {
    const { status } = getSustainabilityStats(program);
    if (status === 'LENGKAP') complete += 1;
    else if (status === 'SEBAGIAN') partial += 1;
    else empty += 1;
  }

  return {
    total: programs.value.length,
    complete,
    partial,
    empty,
  };
});

const filteredPrograms = computed(() => {
  const query = searchQuery.value.trim().toLowerCase();

  return programs.value.filter((program) => {
    if (selectedYear.value && String(program.tahun) !== String(selectedYear.value)) {
      return false;
    }

    if (selectedStatus.value) {
      const { status } = getSustainabilityStats(program);
      if (status !== selectedStatus.value) {
        return false;
      }
    }

    if (!query) return true;

    const title = String(program.judulProgram || '').toLowerCase();
    const jenis = String(program.jenisProgram || '').toLowerCase();
    const tahun = String(program.tahun || '').toLowerCase();
    const unit = String(program.unitPelaksana || '').toLowerCase();

    return (
      title.includes(query) ||
      jenis.includes(query) ||
      tahun.includes(query) ||
      unit.includes(query)
    );
  });
});

function resetFilters() {
  searchQuery.value = '';
  selectedYear.value = '';
  selectedStatus.value = '';
}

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

function isLoadingMonitoring(program) {
  return !!loadingMonitoring.value[program.id];
}

function getNextEmptySlot(program) {
  const nextSlot = SUSTAINABILITY_SLOTS.find(
    (slot) => !getSlotRecord(program, slot.key),
  );
  return nextSlot ? nextSlot.key : null;
}

function openAddForm(program, periodeKey = null) {
  const targetPeriode = periodeKey || getNextEmptySlot(program);
  if (!targetPeriode) {
    toast.error('Semua periode monitoring (20 triwulan / 5 tahun) untuk program ini sudah terisi.');
    return;
  }
  selectedProgram.value = program;
  editingItem.value = null;
  defaultPeriode.value = targetPeriode;
  showFormModal.value = true;
}

function openEditForm(program, item) {
  selectedProgram.value = program;
  editingItem.value = item;
  defaultPeriode.value = item.periode || 'TAHUN_1_TW_1';
  showFormModal.value = true;
}

function handleSlotClick(program, slotKey) {
  if (!authStore.isAdmin) return;

  const existing = getSlotRecord(program, slotKey);
  if (existing) {
    openEditForm(program, existing);
  } else {
    openAddForm(program, slotKey);
  }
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
        <h1>Monitoring &amp; Keberlanjutan</h1>
        <p class="page-subtitle">
          Pantau pelaporan berkala keberlanjutan program TJSL Tahun ke-1 s.d. Tahun ke-5 (20 Triwulan / per 3 bulan).
        </p>
      </div>
    </header>

    <section class="summary-grid">
      <div class="summary-card">
        <span class="summary-label">Total Program</span>
        <strong class="summary-value">{{ summaryStats.total }}</strong>
      </div>
      <div class="summary-card summary-card--success">
        <span class="summary-label">Keberlanjutan Lengkap ({{ TOTAL_SLOTS }}/{{ TOTAL_SLOTS }})</span>
        <strong class="summary-value">{{ summaryStats.complete }}</strong>
      </div>
      <div class="summary-card summary-card--warning">
        <span class="summary-label">Sebagian Terisi (1–{{ TOTAL_SLOTS - 1 }})</span>
        <strong class="summary-value">{{ summaryStats.partial }}</strong>
      </div>
      <div class="summary-card summary-card--danger">
        <span class="summary-label">Belum Dimonitor</span>
        <strong class="summary-value">{{ summaryStats.empty }}</strong>
      </div>
    </section>

    <div class="toolbar">
      <div class="search-box">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="11" cy="11" r="8" />
          <path d="M21 21l-4.3-4.3" />
        </svg>
        <input
          v-model="searchQuery"
          type="text"
          placeholder="Cari judul program, jenis, unit, atau tahun..."
        />
      </div>

      <div class="filter-group">
        <select v-model="selectedYear" class="filter-select">
          <option value="">Semua Tahun</option>
          <option v-for="year in availableYears" :key="year" :value="year">
            {{ year }}
          </option>
        </select>

        <select v-model="selectedStatus" class="filter-select">
          <option value="">Semua Status</option>
          <option value="LENGKAP">Lengkap ({{ TOTAL_SLOTS }}/{{ TOTAL_SLOTS }})</option>
          <option value="SEBAGIAN">Sebagian (1–{{ TOTAL_SLOTS - 1 }})</option>
          <option value="BELUM">Belum Dimonitor</option>
        </select>

        <button
          type="button"
          class="btn-reset"
          :disabled="!hasActiveFilters"
          @click="resetFilters"
        >
          Reset
        </button>

        <div class="program-count">
          {{ filteredPrograms.length }} Program
        </div>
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
        Belum ada program yang sesuai dengan filter atau pencarian.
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

              <span
                class="compliance-badge"
                :class="`compliance-${getSustainabilityStats(program).status.toLowerCase()}`"
              >
                {{ getSustainabilityStats(program).filledCount }}/{{ getSustainabilityStats(program).totalCount }} Triwulan
              </span>
            </div>

            <div class="program-meta">
              <span v-if="program.jenisProgram">
                {{ program.jenisProgram }}
              </span>

              <span v-if="program.unitPelaksana">
                {{ program.unitPelaksana }}
              </span>

              <span>
                {{ getMonitorings(program).length }} Total Catatan
              </span>
            </div>
          </div>

          <button
            v-if="authStore.isAdmin"
            class="btn-primary"
            :disabled="getSustainabilityStats(program).filledCount >= TOTAL_SLOTS"
            :title="
              getSustainabilityStats(program).filledCount >= TOTAL_SLOTS
                ? 'Seluruh 20 periode monitoring sudah terisi'
                : 'Tambah data monitoring baru'
            "
            @click="openAddForm(program)"
          >
            + Tambah Monitoring
          </button>
        </div>

        <div class="sustainability-tracker">
          <div class="tracker-header">
            <span class="tracker-title">
              Jadwal Monitoring Keberlanjutan 5 Tahun (Per Triwulan)
            </span>
            <span v-if="authStore.isAdmin" class="tracker-hint">
              Klik slot triwulan untuk mengisi atau mengubah data
            </span>
          </div>

          <div class="tracker-tabs" role="tablist" aria-label="Pilih Tahun Monitoring">
            <button
              v-for="group in SUSTAINABILITY_GROUPS"
              :key="group.yearKey"
              type="button"
              role="tab"
              class="tracker-tab"
              :class="{
                'tracker-tab--active': getActiveTrackerYear(program) === group.yearKey,
                'tracker-tab--complete': getGroupFilledCount(program, group) === group.slots.length,
              }"
              :aria-selected="getActiveTrackerYear(program) === group.yearKey"
              @click="setActiveTrackerYear(program, group.yearKey)"
            >
              <span>{{ group.shortYearLabel }}</span>
              <span class="tracker-tab-count">
                {{ getGroupFilledCount(program, group) }}/{{ group.slots.length }}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              class="tracker-tab tracker-tab--all"
              :class="{ 'tracker-tab--active': getActiveTrackerYear(program) === 'ALL' }"
              :aria-selected="getActiveTrackerYear(program) === 'ALL'"
              @click="setActiveTrackerYear(program, 'ALL')"
            >
              Semua (5 Thn)
            </button>
          </div>

          <div class="tracker-rows">
            <div
              v-for="group in getVisibleTrackerGroups(program)"
              :key="group.yearKey"
              class="tracker-year-row"
            >
              <div class="tracker-year-label">
                <span>{{ group.yearLabel }}</span>
                <span class="tracker-year-count">
                  {{ getGroupFilledCount(program, group) }}/{{ group.slots.length }}
                </span>
              </div>

              <div class="tracker-grid">
                <button
                  v-for="slot in group.slots"
                  :key="slot.key"
                  type="button"
                  class="slot-item"
                  :class="{
                    'slot-item--done': Boolean(getSlotRecord(program, slot.key)),
                    'slot-item--clickable': authStore.isAdmin,
                  }"
                  :disabled="!authStore.isAdmin"
                  @click="handleSlotClick(program, slot.key)"
                >
                  <div class="slot-top">
                    <span class="slot-label">{{ slot.shortLabel }}</span>
                    <span class="slot-status">
                      {{
                        getSlotRecord(program, slot.key)
                          ? '✓ Terisi'
                          : authStore.isAdmin
                            ? '+ Isi'
                            : 'Belum'
                      }}
                    </span>
                  </div>
                  <span class="slot-sub">
                    {{
                      getSlotRecord(program, slot.key)?.tanggalMonitoring
                        ? formatDate(getSlotRecord(program, slot.key).tanggalMonitoring)
                        : slot.subLabel
                    }}
                  </span>
                </button>
              </div>
            </div>
          </div>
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
              <p>Belum terdapat laporan monitoring keberlanjutan untuk program ini.</p>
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
              <div class="card-badges">
                <span class="periode-badge">
                  {{ periodeLabel[item.periode] || item.periode }}
                </span>

                <span
                  v-if="item.statusKeberlanjutan"
                  class="status-pill"
                >
                  Status: {{ item.statusKeberlanjutan }}
                </span>
              </div>

              <span class="tanggal">
                {{ formatDate(item.tanggalMonitoring) }}
              </span>
            </div>

            <div class="detail-grid">
              <div
                v-if="item.output"
                class="monitoring-field"
              >
                <strong>Output Program</strong>
                <p>{{ item.output }}</p>
              </div>

              <div
                v-if="item.outcome"
                class="monitoring-field"
              >
                <strong>Outcome / Dampak Program</strong>
                <p>{{ item.outcome }}</p>
              </div>
            </div>

            <div
              v-if="hasFinancialInfo(item)"
              class="finance-box"
            >
              <div class="finance-header">
                <span class="finance-title">Usaha &amp; Keuangan</span>
                <span
                  v-if="hasOmset(item)"
                  class="omset-badge"
                >
                  Omset: {{ formatRupiah(item.omset) }}
                </span>
              </div>

              <div
                v-if="item.catatanKeuangan"
                class="monitoring-field"
              >
                <strong>Catatan Keuangan</strong>
                <p>{{ item.catatanKeuangan }}</p>
              </div>
            </div>

            <div
              v-if="item.kendala || item.tindakLanjut"
              class="detail-grid"
            >
              <div
                v-if="item.kendala"
                class="monitoring-field"
              >
                <strong>Kendala di Lapangan</strong>
                <p>{{ item.kendala }}</p>
              </div>

              <div
                v-if="item.tindakLanjut"
                class="monitoring-field"
              >
                <strong>Tindak Lanjut / Rekomendasi</strong>
                <p>{{ item.tindakLanjut }}</p>
              </div>
            </div>

            <div
              v-if="hasAnyAttachment(item)"
              class="attachments-bar"
            >
              <span class="attachments-label">Lampiran:</span>

              <div class="attachments-list">
                <button
                  v-if="item.fileOutcome"
                  type="button"
                  class="attachment-chip"
                  :disabled="openingFileKey === `${item.id}-outcome`"
                  :title="formatStoredFilename(item.fileOutcome)"
                  @click="openMonitoringFile(item, 'outcome')"
                >
                  <span>📄</span>
                  <span>
                    {{
                      openingFileKey === `${item.id}-outcome`
                        ? 'Membuka...'
                        : `Laporan Output/Outcome (${formatStoredFilename(item.fileOutcome)})`
                    }}
                  </span>
                </button>

                <button
                  v-if="item.fileKeuangan"
                  type="button"
                  class="attachment-chip"
                  :disabled="openingFileKey === `${item.id}-keuangan`"
                  :title="formatStoredFilename(item.fileKeuangan)"
                  @click="openMonitoringFile(item, 'keuangan')"
                >
                  <span>📊</span>
                  <span>
                    {{
                      openingFileKey === `${item.id}-keuangan`
                        ? 'Membuka...'
                        : `Laporan Keuangan (${formatStoredFilename(item.fileKeuangan)})`
                    }}
                  </span>
                </button>

                <button
                  v-if="item.dokumenPendukungFile"
                  type="button"
                  class="attachment-chip"
                  :disabled="openingFileKey === `${item.id}-pendukung`"
                  :title="formatStoredFilename(item.dokumenPendukungFile)"
                  @click="openMonitoringFile(item, 'pendukung')"
                >
                  <span>📎</span>
                  <span>
                    {{
                      openingFileKey === `${item.id}-pendukung`
                        ? 'Membuka...'
                        : `Dokumen Pendukung (${formatStoredFilename(item.dokumenPendukungFile)})`
                    }}
                  </span>
                </button>

                <a
                  v-else-if="item.dokumenPendukung"
                  :href="item.dokumenPendukung"
                  target="_blank"
                  rel="noopener"
                  class="attachment-chip attachment-chip--link"
                >
                  <span>🔗</span>
                  <span>Link Dokumen Pendukung ↗</span>
                </a>
              </div>
            </div>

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
      :default-periode="defaultPeriode"
      :used-periodes="selectedProgramUsedPeriodes"
      @close="closeForm"
      @saved="handleSaved"
    />

    <ConfirmDialog
      :show="!!deleteTarget"
      title="Hapus Data Monitoring"
      message="Yakin ingin menghapus data monitoring ini? Seluruh file lampiran pada catatan ini juga akan terhapus permanen."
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

.summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--space-4);
}

.summary-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: var(--space-4) var(--space-5);
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.summary-label {
  font-size: var(--text-xs);
  color: var(--color-ink-500);
  font-weight: 500;
}

.summary-value {
  font-size: var(--text-2xl);
  color: var(--color-ink-900);
  font-weight: 700;
}

.summary-card--success .summary-value {
  color: var(--color-success-600, #16a34a);
}

.summary-card--warning .summary-value {
  color: var(--color-warning-600, #d97706);
}

.summary-card--danger .summary-value {
  color: var(--color-danger-600, #dc2626);
}

.toolbar {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 14px;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  flex-wrap: wrap;
}

.search-box {
  flex: 1 1 240px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  color: var(--color-ink-500);
  box-sizing: border-box;
}

.search-box:focus-within {
  border-color: var(--color-primary-500);
}

.search-box input {
  width: 100%;
  border: none;
  background: transparent;
  padding: 9px 0;
  font-size: var(--text-sm);
  color: var(--color-ink-900);
}

.search-box input:focus {
  outline: none;
}

.filter-group {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  flex-wrap: wrap;
}

.filter-select {
  padding: var(--space-2) var(--space-3);
  height: 38px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  font-size: var(--text-sm);
  background: var(--color-surface);
  color: var(--color-ink-700);
}

.btn-reset {
  height: 38px;
  padding: 0 var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface-muted, #f8fafc);
  color: var(--color-ink-700);
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}

.btn-reset:hover:not(:disabled) {
  background: var(--color-surface);
}

.btn-reset:disabled {
  opacity: 0.5;
  cursor: not-allowed;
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
  gap: var(--space-2);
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

.compliance-badge {
  display: inline-flex;
  align-items: center;
  padding: var(--space-1) var(--space-3);
  border-radius: 999px;
  font-size: var(--text-xs);
  font-weight: 600;
}

.compliance-lengkap {
  background: var(--color-success-100, #dcfce7);
  color: var(--color-success-600, #16a34a);
}

.compliance-sebagian {
  background: var(--color-warning-100, #fef3c7);
  color: var(--color-warning-600, #d97706);
}

.compliance-belum {
  background: rgba(220, 38, 38, 0.1);
  color: var(--color-danger-600, #dc2626);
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

.sustainability-tracker {
  background: var(--color-surface-muted, #f8fafc);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  padding: var(--space-3) var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.tracker-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.tracker-title {
  font-size: var(--text-xs);
  font-weight: 700;
  color: var(--color-ink-700);
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.tracker-hint {
  font-size: var(--text-xs);
  color: var(--color-ink-500);
}

.tracker-tabs {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.tracker-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 11px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: var(--color-surface);
  color: var(--color-ink-700);
  font-size: var(--text-xs);
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;
}

.tracker-tab:hover {
  border-color: var(--color-primary-500);
}

.tracker-tab--complete {
  border-color: rgba(22, 163, 74, 0.4);
  color: var(--color-success-600, #16a34a);
}

.tracker-tab--active {
  background: var(--color-primary-600);
  border-color: var(--color-primary-600);
  color: #ffffff;
}

.tracker-tab-count {
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.06);
  font-size: 11px;
  font-weight: 700;
}

.tracker-tab--active .tracker-tab-count {
  background: rgba(255, 255, 255, 0.22);
  color: #ffffff;
}

.tracker-rows {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.tracker-year-row {
  display: grid;
  grid-template-columns: 112px 1fr;
  align-items: center;
  gap: var(--space-3);
}

.tracker-year-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  font-size: var(--text-xs);
  font-weight: 700;
  color: var(--color-ink-700);
}

.tracker-year-count {
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  font-size: 11px;
  font-weight: 600;
  color: var(--color-ink-600, #475569);
}

.tracker-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--space-2);
}

.slot-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  padding: 10px 12px;
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  text-align: left;
  width: 100%;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.slot-item--clickable {
  cursor: pointer;
}

.slot-item--clickable:hover {
  border-color: var(--color-primary-600);
  background: var(--color-primary-50, #f0f9ff);
}

.slot-item--done {
  border-style: solid;
  border-color: rgba(22, 163, 74, 0.35);
  background: rgba(22, 163, 74, 0.06);
}

.slot-item--done.slot-item--clickable:hover {
  border-color: var(--color-success-600, #16a34a);
  background: rgba(22, 163, 74, 0.11);
}

.slot-item:disabled {
  cursor: default;
}

.slot-top {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.slot-label {
  font-size: var(--text-xs);
  font-weight: 700;
  color: var(--color-ink-900);
}

.slot-status {
  font-size: 11px;
  font-weight: 600;
  color: var(--color-ink-500);
}

.slot-item--done .slot-status {
  color: var(--color-success-600, #16a34a);
}

.slot-sub {
  font-size: 11px;
  color: var(--color-ink-500);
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

.btn-primary:hover:not(:disabled) {
  opacity: 0.9;
}

.btn-primary:disabled {
  opacity: 0.55;
  cursor: not-allowed;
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
  flex-wrap: wrap;
}

.card-badges {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.periode-badge {
  font-size: var(--text-xs);
  font-weight: 600;
  color: var(--color-primary-600);
  background: var(--color-primary-100);
  padding: var(--space-1) var(--space-3);
  border-radius: 999px;
}

.status-pill {
  font-size: var(--text-xs);
  font-weight: 600;
  color: var(--color-success-700, #15803d);
  background: var(--color-success-100, #dcfce7);
  padding: var(--space-1) var(--space-3);
  border-radius: 999px;
}

.tanggal {
  font-size: var(--text-sm);
  color: var(--color-ink-500);
  white-space: nowrap;
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-4);
}

.monitoring-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.monitoring-field strong {
  font-size: var(--text-xs);
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: var(--color-ink-500);
}

.monitoring-field p {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-ink-800, #1e293b);
  line-height: 1.55;
  white-space: pre-line;
  word-break: break-word;
}

.finance-box {
  background: var(--color-surface-muted, #f8fafc);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  padding: var(--space-3) var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.finance-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.finance-title {
  font-size: var(--text-xs);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: var(--color-ink-600, #475569);
}

.omset-badge {
  font-size: var(--text-sm);
  font-weight: 700;
  color: var(--color-primary-700, #0d68ad);
  background: var(--color-primary-50, #f0f9ff);
  border: 1px solid var(--color-primary-200, #bae6fd);
  padding: 3px 10px;
  border-radius: 999px;
}

.attachments-bar {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: var(--space-2);
  border-top: 1px dashed var(--color-border);
}

.attachments-label {
  font-size: var(--text-xs);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: var(--color-ink-500);
}

.attachments-list {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.attachment-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  padding: 6px 12px;
  border: 1px solid var(--color-primary-200, #bae6fd);
  border-radius: 8px;
  background: var(--color-primary-50, #f0f9ff);
  color: var(--color-primary-700, #0d68ad);
  font-size: var(--text-xs);
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.attachment-chip span:last-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 280px;
}

.attachment-chip:hover:not(:disabled) {
  background: var(--color-primary-100, #e0f2fe);
  border-color: var(--color-primary-500);
}

.attachment-chip:disabled {
  opacity: 0.65;
  cursor: wait;
}

.card-footer {
  margin-top: var(--space-1);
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

@media (max-width: 960px) {
  .summary-grid,
  .tracker-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .tracker-year-row {
    grid-template-columns: 1fr;
    gap: var(--space-2);
  }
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
    flex: none;
    width: 100%;
    min-height: 40px;
  }

  .filter-group {
    width: 100%;
  }

  .filter-select {
    flex: 1 1 140px;
  }

  .program-count {
    margin-left: auto;
  }

  .detail-grid {
    grid-template-columns: 1fr;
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
}

@media (max-width: 520px) {
  .summary-grid,
  .tracker-grid {
    grid-template-columns: 1fr;
  }

  .attachment-chip span:last-child {
    max-width: 210px;
  }
}
</style>
