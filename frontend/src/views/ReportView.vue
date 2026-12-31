<script setup>
import { computed, reactive, ref, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import { useToast } from '../composables/useToast';
import reportService from '../services/report.service';
import { formatCurrency, formatNumber } from '../utils/format';
import StatusBadge from '../components/common/StatusBadge.vue';

const router = useRouter();
const toast = useToast();

const filters = reactive({
  tahun: '',
  jenis: '',
  status: '',
  statusPengajuan: '',
  unitPelaksana: '',
});

const hasPartialYear = computed(() => (
  filters.tahun.length > 0 && filters.tahun.length < 4
));

const hasActiveFilters = computed(() => Boolean(
  filters.tahun.trim()
  || filters.jenis.trim()
  || filters.status
  || filters.statusPengajuan
  || filters.unitPelaksana.trim()
));

const summary = computed(() => {
  const rows = results.value;
  let lengkap = 0;
  let totalNominal = 0;
  let totalMonitoring = 0;

  for (const item of rows) {
    if (item.statusProgram === 'LENGKAP') lengkap += 1;
    const nominal = Number(item.proposal?.nominalBantuan);
    if (Number.isFinite(nominal)) totalNominal += nominal;
    totalMonitoring += Number(item._count?.monitorings || 0);
  }

  return {
    totalProgram: rows.length,
    lengkap,
    belumLengkap: rows.length - lengkap,
    totalNominal,
    totalMonitoring,
  };
});

const appliedParamsKey = ref('');
const appliedParams = ref({});
const results = ref([]);
const isLoading = ref(false);
const isExporting = ref(false);
const hasSearched = ref(false);
const loadError = ref(false);

let filterDebounceTimer = null;
let latestRequestId = 0;
let isResetting = false;

function handleYearInput(event) {
  filters.tahun = event.target.value.replace(/\D/g, '').slice(0, 4);
}

function buildParams() {
  const params = {};
  Object.entries(filters).forEach(([key, value]) => {
    const cleaned = typeof value === 'string' ? value.trim() : value;
    if (key === 'tahun' && cleaned && cleaned.length < 4) return;
    if (cleaned !== '' && cleaned !== null && cleaned !== undefined) {
      params[key] = cleaned;
    }
  });
  return params;
}

async function extractErrorMessage(err, fallback) {
  if (err?.response?.data instanceof Blob) {
    try {
      const text = await err.response.data.text();
      const parsed = JSON.parse(text);
      if (parsed?.message) return parsed.message;
    } catch {
      // Abaikan jika respons bukan JSON
    }
  }
  return (
    err?.response?.data?.errors?.[0]?.message ||
    err?.response?.data?.data?.[0]?.message ||
    err?.response?.data?.message ||
    fallback
  );
}

async function handleSearch() {
  const requestId = ++latestRequestId;
  const params = buildParams();
  isLoading.value = true;
  loadError.value = false;
  hasSearched.value = true;

  try {
    const response = await reportService.getProgramsReport(params);
    if (requestId !== latestRequestId) return false;
    results.value = Array.isArray(response.data?.data) ? response.data.data : [];
    appliedParams.value = params;
    appliedParamsKey.value = JSON.stringify(params);
    return true;
  } catch (err) {
    if (requestId !== latestRequestId) return false;
    loadError.value = true;
    toast.error(await extractErrorMessage(err, 'Gagal memuat data laporan'));
    return false;
  } finally {
    if (requestId === latestRequestId) {
      isLoading.value = false;
    }
  }
}

watch(
  () => filters.tahun,
  (val) => {
    if (isResetting) return;
    clearTimeout(filterDebounceTimer);
    if (val.length > 0 && val.length < 4) return;
    filterDebounceTimer = setTimeout(handleSearch, 300);
  },
);

watch(
  [() => filters.jenis, () => filters.unitPelaksana],
  () => {
    if (isResetting) return;
    clearTimeout(filterDebounceTimer);
    filterDebounceTimer = setTimeout(handleSearch, 400);
  },
);

watch(
  [() => filters.status, () => filters.statusPengajuan],
  () => {
    if (isResetting) return;
    clearTimeout(filterDebounceTimer);
    handleSearch();
  },
);

async function handleReset() {
  clearTimeout(filterDebounceTimer);
  isResetting = true;
  Object.keys(filters).forEach((key) => { filters[key] = ''; });
  await nextTick();
  isResetting = false;
  handleSearch();
}

function goToProgramDetail(id) {
  if (!id) return;
  router.push({ name: 'programs.detail', params: { id } });
}

function parseFilenameFromDisposition(disposition) {
  if (!disposition) return '';
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }
  const plainMatch = disposition.match(/filename="?([^";]+)"?/i);
  return plainMatch?.[1]?.trim() || '';
}

async function handleExport() {
  if (isExporting.value || isLoading.value) return;

  if (hasPartialYear.value) {
    toast.error('Masukkan tahun 4 digit (contoh: 2025) atau kosongkan filter tahun');
    return;
  }

  clearTimeout(filterDebounceTimer);
  const currentParams = buildParams();
  const currentKey = JSON.stringify(currentParams);

  // Pastikan data pratinjau sinkron dengan filter terbaru sebelum export
  if (currentKey !== appliedParamsKey.value || !hasSearched.value) {
    const ok = await handleSearch();
    if (!ok) return;
  }

  if (results.value.length === 0) {
    toast.error('Tidak ada data untuk diexport, coba ubah filter');
    return;
  }

  isExporting.value = true;
  try {
    const response = await reportService.exportExcel(appliedParams.value);

    const blob = new Blob([response.data], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = window.URL.createObjectURL(blob);

    const disposition = response.headers?.['content-disposition'] || '';
    const filename = parseFilenameFromDisposition(disposition) || `Rekap_TJSL_${Date.now()}.xlsx`;

    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => window.URL.revokeObjectURL(url), 1000);

    toast.success('File Excel berhasil didownload');
  } catch (err) {
    toast.error(await extractErrorMessage(err, 'Gagal mengexport data ke Excel'));
  } finally {
    isExporting.value = false;
  }
}

onMounted(handleSearch);
onBeforeUnmount(() => clearTimeout(filterDebounceTimer));
</script>

<template>
  <div class="page">
    <header class="page-header">
      <h1>Laporan</h1>
      <p class="page-subtitle">
        Filter data program TJSL lalu export ke Excel (mencakup Sheet Rekap Program &amp; Dokumen serta Sheet Monitoring 5 Tahun).
      </p>
    </header>

    <div class="filter-card">
      <div class="filter-grid">
        <label class="field">
          <span class="field-label">Tahun</span>
          <input
            :value="filters.tahun"
            type="text"
            inputmode="numeric"
            maxlength="4"
            placeholder="mis. 2025"
            @input="handleYearInput"
          />
          <span v-if="hasPartialYear" class="field-hint">
            Masukkan 4 digit tahun
          </span>
        </label>

        <label class="field">
          <span class="field-label">Status</span>
          <select v-model="filters.status">
            <option value="">Semua Status</option>
            <option value="LENGKAP">Lengkap</option>
            <option value="BELUM_LENGKAP">Belum Lengkap</option>
          </select>
        </label>

        <label class="field">
          <span class="field-label">Status Pengajuan</span>
          <select v-model="filters.statusPengajuan">
            <option value="">Semua Tahapan</option>
            <option value="BELUM ADA PROGRES">Belum Ada Progres</option>
            <option value="SURVEI">Survei</option>
            <option value="PEMBAYARAN">Pembayaran</option>
            <option value="PELAKSANAAN">Pelaksanaan</option>
            <option value="CEREMONY">Ceremony</option>
            <option value="MONITORING TAHUN INI">Monitoring Tahun Ini</option>
            <option value="PENGUKURAN">Pengukuran</option>
          </select>
        </label>

        <label class="field">
          <span class="field-label">Jenis Program</span>
          <input v-model="filters.jenis" type="text" placeholder="mis. Pendidikan" />
        </label>

        <label class="field field--wide">
          <span class="field-label">Unit Pelaksana</span>
          <input v-model="filters.unitPelaksana" type="text" placeholder="mis. UPT BTA" />
        </label>
      </div>

      <div class="filter-actions">
        <button
          type="button"
          class="btn-secondary"
          :disabled="!hasActiveFilters || isLoading"
          @click="handleReset"
        >
          Reset
        </button>

        <div class="export-group">
          <span class="export-hint">2 Sheet: Program + Monitoring</span>
          <button
            type="button"
            class="btn-export"
            :disabled="isExporting || isLoading || hasPartialYear"
            @click="handleExport"
          >
            {{ isExporting ? 'Menyiapkan File...' : '⬇ Export Excel' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Ringkasan Hasil Filter -->
    <div v-if="!isLoading && !loadError && hasSearched" class="summary-strip">
      <div class="summary-item">
        <span>Program Terfilter</span>
        <strong>{{ formatNumber(summary.totalProgram) }}</strong>
      </div>
      <div class="summary-item">
        <span>Lengkap / Belum</span>
        <strong>{{ formatNumber(summary.lengkap) }} / {{ formatNumber(summary.belumLengkap) }}</strong>
      </div>
      <div class="summary-item">
        <span>Total Nominal Bantuan</span>
        <strong class="summary-currency" :title="formatCurrency(summary.totalNominal)">
          {{ formatCurrency(summary.totalNominal) }}
        </strong>
      </div>
      <div class="summary-item">
        <span>Catatan Monitoring</span>
        <strong>{{ formatNumber(summary.totalMonitoring) }}</strong>
      </div>
    </div>

    <div class="result-card">
      <div class="result-header">
        <span>{{ formatNumber(results.length) }} program siap diekspor</span>
      </div>

      <!-- Tampilan Tabel (Desktop) -->
      <div class="table-wrapper desktop-only">
        <table>
          <thead>
            <tr>
              <th>No</th>
              <th>Tahun</th>
              <th>Judul Program</th>
              <th>Pemohon</th>
              <th>Unit Pelaksana</th>
              <th>Nominal Bantuan</th>
              <th>Monitoring</th>
              <th>Status</th>
              <th>Status Pengajuan</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="isLoading">
              <td colspan="9" class="empty-state">Memuat data...</td>
            </tr>
            <tr v-else-if="loadError">
              <td colspan="9" class="empty-state">
                <p class="error-text">Gagal memuat data laporan.</p>
                <button type="button" class="btn-retry" @click="handleSearch">
                  Coba Lagi
                </button>
              </td>
            </tr>
            <tr v-else-if="hasSearched && results.length === 0">
              <td colspan="9" class="empty-state">Tidak ada data yang cocok dengan filter ini.</td>
            </tr>
            <template v-else>
              <tr v-for="(item, index) in results" :key="item.id">
                <td>{{ index + 1 }}</td>
                <td>{{ item.tahun }}</td>
                <td class="col-judul">
                  <button
                    type="button"
                    class="program-link"
                    @click="goToProgramDetail(item.id)"
                  >
                    {{ item.judulProgram }}
                  </button>
                </td>
                <td>{{ item.applicant?.namaPemohon || '-' }}</td>
                <td>{{ item.unitPelaksana || '-' }}</td>
                <td class="col-nominal">{{ formatCurrency(item.proposal?.nominalBantuan) }}</td>
                <td class="col-monitoring">
                  <span class="monitoring-pill">
                    {{ item._count?.monitorings || 0 }}/20 TW
                  </span>
                </td>
                <td><StatusBadge :status="item.statusProgram" /></td>
                <td>{{ item.statusPengajuan }}</td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>

      <!-- Tampilan Kartu (Mobile) -->
      <div class="mobile-cards mobile-only">
        <div v-if="isLoading" class="empty-state">Memuat data...</div>
        <div v-else-if="loadError" class="empty-state">
          <p class="error-text">Gagal memuat data laporan.</p>
          <button type="button" class="btn-retry" @click="handleSearch">
            Coba Lagi
          </button>
        </div>
        <div v-else-if="hasSearched && results.length === 0" class="empty-state">
          Tidak ada data yang cocok dengan filter ini.
        </div>
        <article
          v-else
          v-for="(item, index) in results"
          :key="`m-${item.id}`"
          class="report-card"
        >
          <div class="report-card-top">
            <span class="report-card-meta">#{{ index + 1 }} · {{ item.tahun }}</span>
            <StatusBadge :status="item.statusProgram" />
          </div>

          <button
            type="button"
            class="report-card-title-btn"
            @click="goToProgramDetail(item.id)"
          >
            {{ item.judulProgram }}
          </button>

          <dl class="report-card-grid">
            <div>
              <dt>Pemohon</dt>
              <dd>{{ item.applicant?.namaPemohon || '-' }}</dd>
            </div>
            <div>
              <dt>Unit Pelaksana</dt>
              <dd>{{ item.unitPelaksana || '-' }}</dd>
            </div>
            <div>
              <dt>Nominal Bantuan</dt>
              <dd class="nominal-text">{{ formatCurrency(item.proposal?.nominalBantuan) }}</dd>
            </div>
            <div>
              <dt>Monitoring</dt>
              <dd>{{ item._count?.monitorings || 0 }} / 20 Triwulan</dd>
            </div>
            <div class="grid-span-full">
              <dt>Status Pengajuan</dt>
              <dd>{{ item.statusPengajuan }}</dd>
            </div>
          </dl>
        </article>
      </div>
    </div>
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.page-header h1 {
  font-size: var(--text-2xl);
}

.page-subtitle {
  margin: var(--space-1) 0 0;
  color: var(--color-ink-500);
  font-size: var(--text-sm);
  line-height: 1.5;
}

.filter-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: var(--space-5);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.filter-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: var(--space-4);
}

.field {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
}

.field-label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-ink-700);
}

.field input,
.field select {
  width: 100%;
  box-sizing: border-box;
  padding: var(--space-2) var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  font-size: var(--text-sm);
  font-family: var(--font-body);
  background: var(--color-surface);
}

.field-hint {
  font-size: 11px;
  color: #b45309;
  font-weight: 500;
}

.filter-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  flex-wrap: wrap;
}

.export-group {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  margin-left: auto;
  flex-wrap: wrap;
}

.export-hint {
  font-size: var(--text-xs);
  color: var(--color-ink-500);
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

.btn-secondary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-export {
  padding: var(--space-2) var(--space-5);
  border: none;
  background: var(--color-success-600);
  color: white;
  border-radius: var(--radius-sm);
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}

.btn-export:disabled {
  background: var(--color-ink-300);
  cursor: not-allowed;
}

/* Ringkasan Hasil Filter */
.summary-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.summary-item {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 13px 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.summary-item span {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--color-ink-500);
}

.summary-item strong {
  font-size: 18px;
  font-weight: 800;
  color: var(--color-ink-900);
  line-height: 1.25;
}

.summary-item strong.summary-currency {
  font-size: clamp(14px, 1.3vw, 17px);
  color: var(--color-primary-700, #146649);
  overflow-wrap: break-word;
  word-break: break-word;
}

.result-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: var(--space-5);
}

.result-header {
  font-size: var(--text-sm);
  color: var(--color-ink-500);
  margin-bottom: var(--space-3);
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
  background: var(--color-surface-muted);
  color: var(--color-ink-500);
  font-weight: 600;
  font-size: var(--text-xs);
  text-transform: uppercase;
  white-space: nowrap;
}

td {
  padding: var(--space-3);
  border-bottom: 1px solid var(--color-border);
  vertical-align: top;
}

.col-judul {
  min-width: 220px;
  max-width: 320px;
}

.program-link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-primary-700, #146649);
  font: inherit;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  line-height: 1.4;
}

.program-link:hover {
  text-decoration: underline;
}

.col-nominal {
  white-space: nowrap;
  font-weight: 600;
}

.col-monitoring {
  white-space: nowrap;
}

.monitoring-pill {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--color-surface-muted);
  color: var(--color-ink-700);
  font-size: 11.5px;
  font-weight: 600;
}

.empty-state {
  text-align: center;
  padding: var(--space-6);
  color: var(--color-ink-500);
}

.error-text {
  margin: 0 0 var(--space-3);
  color: var(--color-danger-600);
}

.btn-retry {
  padding: 8px 16px;
  border: 0;
  border-radius: var(--radius-sm);
  background: var(--color-primary-600);
  color: #fff;
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}

.btn-retry:hover {
  filter: brightness(0.95);
}

/* Mobile Card Styles */
.mobile-cards {
  flex-direction: column;
  gap: 12px;
}

.report-card {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 14px;
  background: var(--color-surface);
  display: flex;
  flex-direction: column;
  gap: 10px;
  text-align: left;
}

.report-card-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.report-card-meta {
  font-size: var(--text-xs);
  font-weight: 600;
  color: var(--color-ink-500);
}

.report-card-title-btn {
  padding: 0;
  border: 0;
  background: transparent;
  font: inherit;
  font-size: var(--text-base);
  font-weight: 700;
  color: var(--color-primary-700, #146649);
  line-height: 1.4;
  text-align: left;
  word-break: break-word;
  cursor: pointer;
}

.report-card-title-btn:hover {
  text-decoration: underline;
}

.report-card-grid {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 12px;
  padding-top: 8px;
  border-top: 1px solid var(--color-surface-muted);
}

.report-card-grid dt {
  font-size: 11px;
  font-weight: 600;
  color: var(--color-ink-500);
  margin-bottom: 2px;
}

.report-card-grid dd {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-ink-900);
  word-break: break-word;
}

.grid-span-full {
  grid-column: 1 / -1;
}

.nominal-text {
  font-weight: 600;
  color: var(--color-primary-700);
}

@media (max-width: 960px) {
  .summary-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 768px) {
  .desktop-only {
    display: none;
  }

  .mobile-only {
    display: flex;
  }

  .filter-card,
  .result-card {
    padding: var(--space-4);
  }
}

@media (max-width: 640px) {
  .filter-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-3);
  }

  .field--wide {
    grid-column: 1 / -1;
  }

  .filter-actions {
    flex-direction: column;
    align-items: stretch;
    gap: var(--space-2);
  }

  .export-group {
    margin-left: 0;
    flex-direction: column;
    align-items: stretch;
    gap: 6px;
  }

  .export-hint {
    text-align: center;
  }

  .summary-strip {
    gap: 10px;
  }

  .summary-item {
    padding: 11px 12px;
  }

  .summary-item strong {
    font-size: 16px;
  }
}

@media (max-width: 420px) {
  .filter-grid {
    grid-template-columns: 1fr;
  }

  .report-card-grid {
    grid-template-columns: 1fr;
  }
}
</style>
