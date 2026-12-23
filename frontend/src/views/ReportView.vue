<script setup>
import { reactive, ref, onMounted } from 'vue';
import { useToast } from '../composables/useToast';
import reportService from '../services/report.service';
import { formatCurrency } from '../utils/format';
import StatusBadge from '../components/common/StatusBadge.vue';

const toast = useToast();

const filters = reactive({
  tahun: '',
  jenis: '',
  status: '',
  statusPengajuan: '',
  unitPelaksana: '',
});

const results = ref([]);
const isLoading = ref(false);
const isExporting = ref(false);
const hasSearched = ref(false);

function buildParams() {
  const params = {};
  Object.entries(filters).forEach(([key, value]) => {
    if (value) params[key] = value;
  });
  return params;
}

async function handleSearch() {
  isLoading.value = true;
  hasSearched.value = true;
  try {
    const response = await reportService.getProgramsReport(buildParams());
    results.value = response.data.data;
  } catch (err) {
    toast.error('Gagal memuat data laporan');
  } finally {
    isLoading.value = false;
  }
}

function handleReset() {
  Object.keys(filters).forEach((key) => { filters[key] = ''; });
  results.value = [];
  hasSearched.value = false;
}

async function handleExport() {
  if (results.value.length === 0) {
    toast.error('Tidak ada data untuk diexport, coba cari dulu atau ubah filter');
    return;
  }

  isExporting.value = true;
  try {
    const response = await reportService.exportExcel(buildParams());

    const blob = new Blob([response.data], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = window.URL.createObjectURL(blob);

    const disposition = response.headers['content-disposition'] || '';
    const match = disposition.match(/filename="(.+)"/);
    const filename = match ? match[1] : `Rekap_TJSL_${Date.now()}.xlsx`;

    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);

    toast.success('File Excel berhasil didownload');
  } catch (err) {
    toast.error('Gagal mengexport data ke Excel');
  } finally {
    isExporting.value = false;
  }
}

onMounted(handleSearch);
</script>

<template>
  <div class="page">
    <header class="page-header">
      <h1>Laporan</h1>
      <p class="page-subtitle">Filter data program TJSL dan export hasilnya ke Excel.</p>
    </header>

    <div class="filter-card">
      <div class="filter-grid">
        <label class="field">
          <span class="field-label">Tahun</span>
          <input v-model="filters.tahun" type="number" placeholder="mis. 2025" />
        </label>
        <label class="field">
          <span class="field-label">Jenis Program</span>
          <input v-model="filters.jenis" type="text" placeholder="mis. Pendidikan" />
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
            <option value="MONITORING TAHUN BERIKUTNYA">Monitoring Tahun Berikutnya</option>
          </select>
        </label>
        <label class="field">
          <span class="field-label">Unit Pelaksana</span>
          <input v-model="filters.unitPelaksana" type="text" placeholder="mis. UPT BTA" />
        </label>
      </div>

      <div class="filter-actions">
        <button class="btn-secondary" @click="handleReset">Reset Filter</button>
        <button class="btn-primary" :disabled="isLoading" @click="handleSearch">
          {{ isLoading ? 'Mencari...' : 'Cari' }}
        </button>
        <button class="btn-export" :disabled="isExporting" @click="handleExport">
          {{ isExporting ? 'Menyiapkan File...' : '⬇ Export Excel' }}
        </button>
      </div>
    </div>

    <div class="result-card">
      <div class="result-header">
        <span>{{ results.length }} program ditemukan</span>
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
              <th>Status</th>
              <th>Status Pengajuan</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="isLoading">
              <td colspan="8" class="empty-state">Memuat data...</td>
            </tr>
            <tr v-else-if="hasSearched && results.length === 0">
              <td colspan="8" class="empty-state">Tidak ada data yang cocok dengan filter ini.</td>
            </tr>
            <tr v-for="(item, index) in results" :key="item.id">
              <td>{{ index + 1 }}</td>
              <td>{{ item.tahun }}</td>
              <td class="col-judul">{{ item.judulProgram }}</td>
              <td>{{ item.applicant?.namaPemohon || '-' }}</td>
              <td>{{ item.unitPelaksana || '-' }}</td>
              <td>{{ formatCurrency(item.proposal?.nominalBantuan) }}</td>
              <td><StatusBadge :status="item.statusProgram" /></td>
              <td>{{ item.statusPengajuan }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Tampilan Kartu (Mobile) -->
      <div class="mobile-cards mobile-only">
        <div v-if="isLoading" class="empty-state">Memuat data...</div>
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

          <h3 class="report-card-title">{{ item.judulProgram }}</h3>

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
}

.filter-actions {
  display: flex;
  gap: var(--space-3);
  flex-wrap: wrap;
}

.btn-secondary {
  padding: var(--space-2) var(--space-4);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-ink-700);
  border-radius: var(--radius-sm);
  font-size: var(--text-sm);
  font-weight: 500;
}

.btn-primary {
  padding: var(--space-2) var(--space-5);
  border: none;
  background: var(--color-primary-600);
  color: white;
  border-radius: var(--radius-sm);
  font-size: var(--text-sm);
  font-weight: 600;
}

.btn-primary:disabled {
  background: var(--color-ink-300);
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
  margin-left: auto;
}

.btn-export:disabled {
  background: var(--color-ink-300);
  cursor: not-allowed;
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
}

.col-judul {
  min-width: 220px;
  max-width: 320px;
}

.empty-state {
  text-align: center;
  padding: var(--space-6);
  color: var(--color-ink-500);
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

.report-card-title {
  margin: 0;
  font-size: var(--text-base);
  font-weight: 700;
  color: var(--color-ink-900);
  line-height: 1.4;
  word-break: break-word;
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

.nominal-text {
  font-weight: 600;
  color: var(--color-primary-700);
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
    grid-template-columns: 1fr;
    gap: var(--space-3);
  }

  .filter-actions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
  }

  .btn-export {
    grid-column: 1 / -1;
    margin-left: 0;
  }
}

@media (max-width: 420px) {
  .report-card-grid {
    grid-template-columns: 1fr;
  }
}
</style>
