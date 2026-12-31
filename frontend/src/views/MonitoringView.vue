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
const expandedPrograms = ref({});
const activeTrackerYearByProgram = ref({});
const activeSlotByProgram = ref({});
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
        yearKey: `TAHUN_${tahun}`,
        shortLabel: `TW ${tw}`,
        subLabel: `Bulan ${startMonth}–${endMonth}`,
      };
    }),
  };
});

const SUSTAINABILITY_SLOTS = SUSTAINABILITY_GROUPS.flatMap((group) => group.slots);
const TOTAL_SLOTS = SUSTAINABILITY_SLOTS.length; // 20 Triwulan (5 Tahun)

const PERIODE_ORDER = Object.fromEntries(
  SUSTAINABILITY_SLOTS.map((slot, idx) => [slot.key, idx]),
);

const periodeLabel = Object.fromEntries(
  SUSTAINABILITY_GROUPS.flatMap((group) =>
    group.slots.map((slot) => [
      slot.key,
      `Keberlanjutan ${group.yearLabel} · Triwulan ${slot.shortLabel.replace('TW ', '')} (${slot.subLabel.replace('Bulan', 'Bln')})`,
    ]),
  ),
);

function getYearKeyFromPeriode(periodeKey) {
  const match = String(periodeKey || '').match(/^(TAHUN_\d+)_TW_\d+$/);
  return match ? match[1] : 'TAHUN_1';
}

function getMonitorings(program) {
  return monitoringsByProgram.value[program.id] || [];
}

function getSortedMonitorings(program) {
  return [...getMonitorings(program)].sort((a, b) => {
    const orderA = PERIODE_ORDER[a.periode] ?? 999;
    const orderB = PERIODE_ORDER[b.periode] ?? 999;
    return orderA - orderB;
  });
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

function isProgramExpanded(program) {
  return Boolean(expandedPrograms.value[program.id]);
}

function toggleProgramExpanded(program) {
  expandedPrograms.value = {
    ...expandedPrograms.value,
    [program.id]: !expandedPrograms.value[program.id],
  };
}

function getActiveTrackerYear(program) {
  return activeTrackerYearByProgram.value[program.id] || 'TAHUN_1';
}

function getActiveTrackerGroup(program) {
  const activeKey = getActiveTrackerYear(program);
  if (activeKey === 'ALL') return null;
  return SUSTAINABILITY_GROUPS.find((group) => group.yearKey === activeKey) || SUSTAINABILITY_GROUPS[0];
}

function getActiveSlotKey(program) {
  return activeSlotByProgram.value[program.id] || null;
}

function getActiveMonitoring(program) {
  const slotKey = getActiveSlotKey(program);
  if (!slotKey) return null;
  return getSlotRecord(program, slotKey);
}

function getActiveFilledIndex(program) {
  const activeItem = getActiveMonitoring(program);
  if (!activeItem) return -1;
  return getSortedMonitorings(program).findIndex((item) => item.id === activeItem.id);
}

function syncProgramSelection(program, preferredPeriode = null) {
  if (!program) return;

  const sorted = getSortedMonitorings(program);
  const currentYear = activeTrackerYearByProgram.value[program.id] || 'TAHUN_1';
  const currentSlot = activeSlotByProgram.value[program.id] || null;

  if (preferredPeriode && getSlotRecord(program, preferredPeriode)) {
    activeSlotByProgram.value = {
      ...activeSlotByProgram.value,
      [program.id]: preferredPeriode,
    };
    if (currentYear !== 'ALL') {
      activeTrackerYearByProgram.value = {
        ...activeTrackerYearByProgram.value,
        [program.id]: getYearKeyFromPeriode(preferredPeriode),
      };
    }
    return;
  }

  if (sorted.length === 0) {
    activeSlotByProgram.value = {
      ...activeSlotByProgram.value,
      [program.id]: null,
    };
    return;
  }

  if (currentSlot && getSlotRecord(program, currentSlot)) {
    if (currentYear === 'ALL' || getYearKeyFromPeriode(currentSlot) === currentYear) {
      return;
    }
  }

  if (currentYear !== 'ALL') {
    const firstInYear = sorted.find((item) => getYearKeyFromPeriode(item.periode) === currentYear);
    if (firstInYear) {
      activeSlotByProgram.value = {
        ...activeSlotByProgram.value,
        [program.id]: firstInYear.periode,
      };
      return;
    }
  }

  const firstOverall = sorted[0];
  activeSlotByProgram.value = {
    ...activeSlotByProgram.value,
    [program.id]: firstOverall.periode,
  };
  if (currentYear !== 'ALL') {
    activeTrackerYearByProgram.value = {
      ...activeTrackerYearByProgram.value,
      [program.id]: getYearKeyFromPeriode(firstOverall.periode),
    };
  }
}

function setActiveTrackerYear(program, yearKey) {
  activeTrackerYearByProgram.value = {
    ...activeTrackerYearByProgram.value,
    [program.id]: yearKey,
  };

  const sorted = getSortedMonitorings(program);
  const currentSlot = getActiveSlotKey(program);

  if (yearKey === 'ALL') {
    if (!currentSlot || !getSlotRecord(program, currentSlot)) {
      activeSlotByProgram.value = {
        ...activeSlotByProgram.value,
        [program.id]: sorted[0]?.periode || null,
      };
    }
    return;
  }

  if (
    currentSlot &&
    getYearKeyFromPeriode(currentSlot) === yearKey &&
    getSlotRecord(program, currentSlot)
  ) {
    return;
  }

  const firstInYear = sorted.find((item) => getYearKeyFromPeriode(item.periode) === yearKey);
  activeSlotByProgram.value = {
    ...activeSlotByProgram.value,
    [program.id]: firstInYear ? firstInYear.periode : null,
  };
}

function navigateFilledMonitoring(program, step) {
  const sorted = getSortedMonitorings(program);
  if (sorted.length < 2) return;

  const currentIdx = getActiveFilledIndex(program);
  const nextIdx = currentIdx === -1 ? 0 : currentIdx + step;
  if (nextIdx < 0 || nextIdx >= sorted.length) return;

  const target = sorted[nextIdx];
  activeSlotByProgram.value = {
    ...activeSlotByProgram.value,
    [program.id]: target.periode,
  };

  if (getActiveTrackerYear(program) !== 'ALL') {
    activeTrackerYearByProgram.value = {
      ...activeTrackerYearByProgram.value,
      [program.id]: getYearKeyFromPeriode(target.periode),
    };
  }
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

    programs.value.forEach((program) => {
      syncProgramSelection(program);
    });

    const programId = route.query.programId;

    if (programId) {
      const program = programs.value.find(
        (item) => String(item.id) === String(programId),
      );

      if (program) {
        selectedProgram.value = program;
        expandedPrograms.value = { [program.id]: true };
        showFormModal.value = false;
        editingItem.value = null;

        await loadMonitorings(program);
        syncProgramSelection(program);
        return;
      }
    }

    if (programs.value.length > 0) {
      expandedPrograms.value = { [programs.value[0].id]: true };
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
  expandedPrograms.value = {
    ...expandedPrograms.value,
    [program.id]: true,
  };
  selectedProgram.value = program;
  editingItem.value = null;
  defaultPeriode.value = targetPeriode;
  showFormModal.value = true;
}

function openEditForm(program, item) {
  expandedPrograms.value = {
    ...expandedPrograms.value,
    [program.id]: true,
  };
  selectedProgram.value = program;
  editingItem.value = item;
  defaultPeriode.value = item.periode || 'TAHUN_1_TW_1';
  showFormModal.value = true;
}

function handleSlotClick(program, slotKey) {
  const existing = getSlotRecord(program, slotKey);
  if (existing) {
    activeSlotByProgram.value = {
      ...activeSlotByProgram.value,
      [program.id]: slotKey,
    };
    return;
  }

  if (authStore.isAdmin) {
    openAddForm(program, slotKey);
  }
}

function closeForm() {
  showFormModal.value = false;
  editingItem.value = null;
}

async function handleSaved() {
  const program = selectedProgram.value;
  const editedId = editingItem.value?.id || null;
  const prevIds = program
    ? new Set(getMonitorings(program).map((item) => item.id))
    : new Set();

  showFormModal.value = false;
  editingItem.value = null;

  if (program) {
    await loadMonitorings(program);

    const updatedList = getMonitorings(program);
    const focusItem = editedId
      ? updatedList.find((item) => item.id === editedId)
      : updatedList.find((item) => !prevIds.has(item.id));

    syncProgramSelection(program, focusItem?.periode || null);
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
      syncProgramSelection(program);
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
        <span class="summary-label">Lengkap ({{ TOTAL_SLOTS }}/{{ TOTAL_SLOTS }})</span>
        <strong class="summary-value">{{ summaryStats.complete }}</strong>
      </div>
      <div class="summary-card summary-card--warning">
        <span class="summary-label">Sebagian (1–{{ TOTAL_SLOTS - 1 }})</span>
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
        <select v-model="selectedYear" class="filter-select" aria-label="Filter Tahun">
          <option value="">Semua Tahun</option>
          <option v-for="year in availableYears" :key="year" :value="year">
            {{ year }}
          </option>
        </select>

        <select v-model="selectedStatus" class="filter-select" aria-label="Filter Status Monitoring">
          <option value="">Semua Status</option>
          <option value="LENGKAP">Lengkap ({{ TOTAL_SLOTS }}/{{ TOTAL_SLOTS }})</option>
          <option value="SEBAGIAN">Sebagian (1–{{ TOTAL_SLOTS - 1 }})</option>
          <option value="BELUM">Belum Dimonitor</option>
        </select>

        <div class="filter-actions">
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
        :class="{ 'program-card--collapsed': !isProgramExpanded(program) }"
      >
        <div class="program-header">
          <button
            type="button"
            class="program-toggle-area"
            :aria-expanded="isProgramExpanded(program)"
            :title="
              isProgramExpanded(program)
                ? 'Klik untuk menyembunyikan detail monitoring'
                : 'Klik untuk membuka detail monitoring'
            "
            @click="toggleProgramExpanded(program)"
          >
            <span
              class="chevron-icon"
              :class="{ 'chevron-icon--open': isProgramExpanded(program) }"
              aria-hidden="true"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </span>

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
          </button>

          <div v-if="authStore.isAdmin" class="program-header-actions">
            <button
              type="button"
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
        </div>

        <template v-if="isProgramExpanded(program)">
          <div class="sustainability-tracker">
            <div class="tracker-header">
              <span class="tracker-title">
                Jadwal Monitoring 5 Tahun (Per Triwulan)
              </span>
              <span class="tracker-hint">
                {{
                  authStore.isAdmin
                    ? 'Klik slot terisi untuk lihat detail, atau slot kosong untuk isi data'
                    : 'Klik slot yang sudah terisi untuk melihat detail laporan'
                }}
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
                      'slot-item--selected': getActiveSlotKey(program) === slot.key && Boolean(getSlotRecord(program, slot.key)),
                      'slot-item--clickable': Boolean(getSlotRecord(program, slot.key)) || authStore.isAdmin,
                    }"
                    :disabled="!getSlotRecord(program, slot.key) && !authStore.isAdmin"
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

                    <span
                      v-if="getSlotRecord(program, slot.key)?.statusKeberlanjutan"
                      class="slot-note"
                    >
                      {{ getSlotRecord(program, slot.key).statusKeberlanjutan }}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>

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

            <button
              v-if="authStore.isAdmin"
              type="button"
              class="btn-outline"
              @click="openAddForm(program, 'TAHUN_1_TW_1')"
            >
              + Isi Tahun ke-1 · TW 1
            </button>
          </div>

          <div
            v-else-if="!getActiveMonitoring(program)"
            class="year-empty-state"
          >
            <div class="year-empty-text">
              <strong>
                Belum ada laporan pada {{ getActiveTrackerGroup(program)?.yearLabel || 'periode ini' }}
              </strong>
              <p>
                Pilih slot triwulan di atas untuk mengisi data baru, atau pindah ke tab tahun lain yang sudah terisi.
              </p>
            </div>

            <button
              v-if="authStore.isAdmin && getActiveTrackerGroup(program)"
              type="button"
              class="btn-outline"
              @click="openAddForm(program, getActiveTrackerGroup(program).slots[0].key)"
            >
              + Isi {{ getActiveTrackerGroup(program).shortYearLabel }} · TW 1
            </button>
          </div>

          <div
            v-else
            class="monitoring-card"
          >
            <div class="card-header">
              <div class="card-badges">
                <span class="periode-badge">
                  {{ periodeLabel[getActiveMonitoring(program).periode] || getActiveMonitoring(program).periode }}
                </span>

                <span
                  v-if="getActiveMonitoring(program).statusKeberlanjutan"
                  class="status-pill"
                >
                  Status: {{ getActiveMonitoring(program).statusKeberlanjutan }}
                </span>
              </div>

              <div class="card-header-right">
                <span class="tanggal">
                  {{ formatDate(getActiveMonitoring(program).tanggalMonitoring) }}
                </span>

                <div
                  v-if="getSortedMonitorings(program).length > 1"
                  class="period-nav"
                  aria-label="Navigasi antar periode terisi"
                >
                  <button
                    type="button"
                    class="period-nav-btn"
                    :disabled="getActiveFilledIndex(program) <= 0"
                    title="Periode terisi sebelumnya"
                    @click="navigateFilledMonitoring(program, -1)"
                  >
                    ‹
                  </button>
                  <span class="period-nav-counter">
                    {{ getActiveFilledIndex(program) + 1 }}/{{ getSortedMonitorings(program).length }}
                  </span>
                  <button
                    type="button"
                    class="period-nav-btn"
                    :disabled="getActiveFilledIndex(program) >= getSortedMonitorings(program).length - 1"
                    title="Periode terisi berikutnya"
                    @click="navigateFilledMonitoring(program, 1)"
                  >
                    ›
                  </button>
                </div>
              </div>
            </div>

            <div class="detail-grid">
              <div
                v-if="getActiveMonitoring(program).output"
                class="monitoring-field"
              >
                <strong>Output Program</strong>
                <p>{{ getActiveMonitoring(program).output }}</p>
              </div>

              <div
                v-if="getActiveMonitoring(program).outcome"
                class="monitoring-field"
              >
                <strong>Outcome / Dampak Program</strong>
                <p>{{ getActiveMonitoring(program).outcome }}</p>
              </div>
            </div>

            <div
              v-if="hasFinancialInfo(getActiveMonitoring(program))"
              class="finance-box"
            >
              <div class="finance-header">
                <span class="finance-title">Usaha &amp; Keuangan</span>
                <span
                  v-if="hasOmset(getActiveMonitoring(program))"
                  class="omset-badge"
                >
                  Omset: {{ formatRupiah(getActiveMonitoring(program).omset) }}
                </span>
              </div>

              <div
                v-if="getActiveMonitoring(program).catatanKeuangan"
                class="monitoring-field"
              >
                <strong>Catatan Keuangan</strong>
                <p>{{ getActiveMonitoring(program).catatanKeuangan }}</p>
              </div>
            </div>

            <div
              v-if="getActiveMonitoring(program).kendala || getActiveMonitoring(program).tindakLanjut"
              class="detail-grid"
            >
              <div
                v-if="getActiveMonitoring(program).kendala"
                class="monitoring-field"
              >
                <strong>Kendala di Lapangan</strong>
                <p>{{ getActiveMonitoring(program).kendala }}</p>
              </div>

              <div
                v-if="getActiveMonitoring(program).tindakLanjut"
                class="monitoring-field"
              >
                <strong>Tindak Lanjut / Rekomendasi</strong>
                <p>{{ getActiveMonitoring(program).tindakLanjut }}</p>
              </div>
            </div>

            <div
              v-if="hasAnyAttachment(getActiveMonitoring(program))"
              class="attachments-bar"
            >
              <span class="attachments-label">Lampiran:</span>

              <div class="attachments-list">
                <button
                  v-if="getActiveMonitoring(program).fileOutcome"
                  type="button"
                  class="attachment-chip"
                  :disabled="openingFileKey === `${getActiveMonitoring(program).id}-outcome`"
                  :title="formatStoredFilename(getActiveMonitoring(program).fileOutcome)"
                  @click="openMonitoringFile(getActiveMonitoring(program), 'outcome')"
                >
                  <span>📄</span>
                  <span>
                    {{
                      openingFileKey === `${getActiveMonitoring(program).id}-outcome`
                        ? 'Membuka...'
                        : `Laporan Output/Outcome (${formatStoredFilename(getActiveMonitoring(program).fileOutcome)})`
                    }}
                  </span>
                </button>

                <button
                  v-if="getActiveMonitoring(program).fileKeuangan"
                  type="button"
                  class="attachment-chip"
                  :disabled="openingFileKey === `${getActiveMonitoring(program).id}-keuangan`"
                  :title="formatStoredFilename(getActiveMonitoring(program).fileKeuangan)"
                  @click="openMonitoringFile(getActiveMonitoring(program), 'keuangan')"
                >
                  <span>📊</span>
                  <span>
                    {{
                      openingFileKey === `${getActiveMonitoring(program).id}-keuangan`
                        ? 'Membuka...'
                        : `Laporan Keuangan (${formatStoredFilename(getActiveMonitoring(program).fileKeuangan)})`
                    }}
                  </span>
                </button>

                <button
                  v-if="getActiveMonitoring(program).dokumenPendukungFile"
                  type="button"
                  class="attachment-chip"
                  :disabled="openingFileKey === `${getActiveMonitoring(program).id}-pendukung`"
                  :title="formatStoredFilename(getActiveMonitoring(program).dokumenPendukungFile)"
                  @click="openMonitoringFile(getActiveMonitoring(program), 'pendukung')"
                >
                  <span>📎</span>
                  <span>
                    {{
                      openingFileKey === `${getActiveMonitoring(program).id}-pendukung`
                        ? 'Membuka...'
                        : `Dokumen Pendukung (${formatStoredFilename(getActiveMonitoring(program).dokumenPendukungFile)})`
                    }}
                  </span>
                </button>

                <a
                  v-else-if="getActiveMonitoring(program).dokumenPendukung"
                  :href="getActiveMonitoring(program).dokumenPendukung"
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
                v-if="getActiveMonitoring(program).petugas"
                class="petugas"
              >
                Dicatat oleh {{ getActiveMonitoring(program).petugas.name }}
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
                  type="button"
                  class="action-btn action-btn--primary"
                  @click="openEditForm(program, getActiveMonitoring(program))"
                >
                  Edit
                </button>

                <button
                  type="button"
                  class="action-btn action-btn--danger"
                  @click="askDelete(program, getActiveMonitoring(program))"
                >
                  Hapus
                </button>
              </div>
            </div>
          </div>
        </template>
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
  line-height: 1.5;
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
  min-width: 0;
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

.filter-actions {
  display: flex;
  align-items: center;
  gap: var(--space-3);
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
  gap: var(--space-4);
}

.program-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: var(--space-5);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  transition: border-color 0.15s ease;
}

.program-card--collapsed {
  padding: var(--space-4) var(--space-5);
}

.program-card--collapsed:hover {
  border-color: var(--color-primary-500);
}

.program-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-4);
}

.program-toggle-area {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 0;
  border: none;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.chevron-icon {
  flex: 0 0 auto;
  width: 28px;
  height: 28px;
  margin-top: 1px;
  border-radius: 6px;
  background: var(--color-surface-muted, #f8fafc);
  border: 1px solid var(--color-border);
  color: var(--color-ink-600, #475569);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.2s ease, background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.program-toggle-area:hover .chevron-icon {
  border-color: var(--color-primary-500);
  color: var(--color-primary-600);
}

.chevron-icon--open {
  transform: rotate(90deg);
  background: var(--color-primary-100);
  border-color: transparent;
  color: var(--color-primary-600);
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
  line-height: 1.35;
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
  gap: var(--space-2) var(--space-3);
  margin-top: var(--space-2);
  color: var(--color-ink-500);
  font-size: var(--text-xs);
}

.program-meta span + span::before {
  content: '•';
  margin-right: var(--space-3);
}

.program-header-actions {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
}

.btn-primary {
  padding: var(--space-2) var(--space-4);
  min-height: 36px;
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
  opacity: 0.92;
}

.btn-primary:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.btn-outline {
  padding: 8px 14px;
  background: var(--color-surface);
  color: var(--color-primary-600);
  border: 1px solid var(--color-primary-500, var(--color-primary-600));
  border-radius: var(--radius-sm);
  font-size: var(--text-xs);
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}

.btn-outline:hover {
  background: var(--color-primary-100);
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
  flex: 0 0 auto;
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
  white-space: nowrap;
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
  min-width: 0;
  transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
}

.slot-item--clickable {
  cursor: pointer;
}

.slot-item--clickable:hover {
  border-color: var(--color-primary-600);
  background: var(--color-primary-50, #f0fdf4);
}

.slot-item--done {
  border-style: solid;
  border-color: rgba(22, 163, 74, 0.32);
  background: rgba(22, 163, 74, 0.05);
}

.slot-item--done.slot-item--clickable:hover {
  border-color: var(--color-success-600, #16a34a);
  background: rgba(22, 163, 74, 0.1);
}

.slot-item--selected {
  border-style: solid;
  border-color: var(--color-primary-600);
  background: var(--color-primary-100);
  box-shadow: 0 0 0 2px rgba(22, 163, 74, 0.18);
}

.slot-item:disabled {
  cursor: default;
  opacity: 0.72;
}

.slot-top {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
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
  white-space: nowrap;
}

.slot-item--done .slot-status,
.slot-item--selected .slot-status {
  color: var(--color-success-600, #16a34a);
}

.slot-sub {
  font-size: 11px;
  color: var(--color-ink-500);
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.slot-note {
  font-size: 11px;
  font-weight: 600;
  color: var(--color-ink-700);
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.monitoring-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-left: 4px solid var(--color-primary-600);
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

.card-header-right {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-left: auto;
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

.period-nav {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: var(--color-surface-muted, #f8fafc);
}

.period-nav-btn {
  width: 26px;
  height: 26px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--color-ink-700);
  font-size: 16px;
  line-height: 1;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.period-nav-btn:hover:not(:disabled) {
  background: var(--color-surface);
  color: var(--color-primary-600);
}

.period-nav-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.period-nav-counter {
  font-size: 11px;
  font-weight: 700;
  color: var(--color-ink-600, #475569);
  padding: 0 4px;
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
  gap: 8px;
}

.action-btn {
  padding: 6px 12px;
  border-radius: 6px;
  font-size: var(--text-xs);
  font-weight: 600;
  cursor: pointer;
  border: 1px solid transparent;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.action-btn--primary {
  background: var(--color-primary-100);
  color: var(--color-primary-600);
}

.action-btn--primary:hover {
  border-color: var(--color-primary-500);
}

.action-btn--danger {
  background: rgba(220, 38, 38, 0.08);
  color: var(--color-danger-600, #dc2626);
}

.action-btn--danger:hover {
  border-color: rgba(220, 38, 38, 0.35);
}

.year-empty-state {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  padding: var(--space-4);
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface-muted, #f8fafc);
}

.year-empty-text strong {
  display: block;
  font-size: var(--text-sm);
  color: var(--color-ink-800, #1e293b);
}

.year-empty-text p {
  margin: 4px 0 0;
  font-size: var(--text-xs);
  color: var(--color-ink-500);
  line-height: 1.5;
}

.no-monitoring {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  padding: var(--space-4);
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
  .page {
    gap: var(--space-4);
  }

  .page-header h1 {
    font-size: var(--text-xl, 1.35rem);
  }

  .summary-grid {
    gap: var(--space-3);
  }

  .summary-card {
    padding: 12px 14px;
  }

  .summary-value {
    font-size: var(--text-xl, 1.35rem);
  }

  .toolbar {
    flex-direction: column;
    align-items: stretch;
    padding: 12px;
  }

  .search-box {
    flex: none;
    width: 100%;
    min-height: 40px;
  }

  .filter-group {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    width: 100%;
  }

  .filter-select {
    width: 100%;
    min-width: 0;
  }

  .filter-actions {
    grid-column: 1 / -1;
    justify-content: space-between;
  }

  .program-card,
  .program-card--collapsed {
    padding: 14px;
  }

  .program-header {
    flex-direction: column;
    gap: 12px;
  }

  .program-toggle-area {
    width: 100%;
  }

  .program-title-row h2 {
    font-size: var(--text-base, 1rem);
  }

  .program-header-actions {
    width: 100%;
  }

  .program-header-actions .btn-primary {
    width: 100%;
    text-align: center;
  }

  .sustainability-tracker {
    padding: 12px;
  }

  .tracker-tabs {
    flex-wrap: nowrap;
    overflow-x: auto;
    padding-bottom: 4px;
    margin: 0 -2px;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
  }

  .tracker-tabs::-webkit-scrollbar {
    display: none;
  }

  .detail-grid {
    grid-template-columns: 1fr;
    gap: var(--space-3);
  }

  .card-header {
    align-items: flex-start;
    flex-direction: column;
    gap: 8px;
  }

  .card-header-right {
    width: 100%;
    margin-left: 0;
    justify-content: space-between;
  }

  .card-footer {
    align-items: stretch;
    flex-direction: column;
    gap: 10px;
  }

  .card-actions {
    width: 100%;
  }

  .action-btn {
    flex: 1;
    padding: 9px 12px;
    text-align: center;
  }

  .no-monitoring,
  .year-empty-state {
    align-items: stretch;
    flex-direction: column;
  }

  .no-monitoring-status {
    align-items: flex-start;
  }

  .btn-outline {
    width: 100%;
    text-align: center;
  }
}

@media (max-width: 520px) {
  .slot-item {
    padding: 9px 10px;
  }

  .attachments-list {
    flex-direction: column;
    align-items: stretch;
  }

  .attachment-chip {
    width: 100%;
    box-sizing: border-box;
    justify-content: flex-start;
  }

  .attachment-chip span:last-child {
    max-width: none;
    flex: 1;
  }
}

@media (max-width: 340px) {
  .summary-grid,
  .tracker-grid {
    grid-template-columns: 1fr;
  }
}
</style>
