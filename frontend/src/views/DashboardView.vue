<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useToast } from '../composables/useToast';
import dashboardService from '../services/dashboard.service';
import { formatCurrency, formatNumber } from '../utils/format';
import BarChart from '../components/common/BarChart.vue';
import PieChart from '../components/common/PieChart.vue';

const toast = useToast();
const router = useRouter();

const stats = ref(null);
const isLoadingStats = ref(true);
const loadError = ref(false);

async function loadStatistics() {
  isLoadingStats.value = true;
  loadError.value = false;

  try {
    const response = await dashboardService.getStatistics();
    stats.value = response.data.data;
  } catch (err) {
    console.error(err);
    loadError.value = true;
    toast.error('Gagal memuat statistik dashboard');
  } finally {
    isLoadingStats.value = false;
  }
}

const progressPercent = computed(() => {
  const total = Number(stats.value?.totalProgram || 0);
  if (!total) return 0;

  return Math.round(
    (Number(stats.value.programLengkap || 0) / total) * 100,
  );
});

const programSummary = computed(() => stats.value?.byJenis || []);
const programsPerUnit = computed(() => stats.value?.byUnit || []);

const hasCompletenessData = computed(() => (
  Number(stats.value?.programLengkap || 0)
  + Number(stats.value?.programBelumLengkap || 0)
) > 0);

function clampPercent(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.min(100, Math.max(0, Math.round(num)));
}

function handleUnitBarClick({ label }) {
  const unit = String(label || '').trim();
  if (!unit) return;

  router.push({
    name: 'programs.list',
    query: { unit },
  });
}

function goToProgramDetail(id) {
  if (!id) return;
  router.push({ name: 'programs.detail', params: { id } });
}

onMounted(loadStatistics);
</script>

<template>
  <div class="dashboard-page">
    <header class="dashboard-header">
      <div>
        <span class="eyebrow">TJSL PLN</span>
        <h2>Dashboard TJSL</h2>
        <p>
          Ringkasan program, unit pelaksana, dan kelengkapan data TJSL.
        </p>
      </div>
    </header>

    <section v-if="loadError && !isLoadingStats" class="panel error-panel">
      <p>Gagal memuat data statistik dashboard.</p>
      <button type="button" class="btn-retry" @click="loadStatistics">
        Coba Lagi
      </button>
    </section>

    <section v-else class="stats-grid">
      <template v-if="!isLoadingStats && stats">
        <article class="stat-card">
          <div class="stat-icon green" aria-hidden="true">▣</div>
          <div class="stat-copy">
            <span>Total Program</span>
            <strong>{{ formatNumber(stats.totalProgram) }}</strong>
          </div>
        </article>

        <article class="stat-card">
          <div class="stat-icon green" aria-hidden="true">✓</div>
          <div class="stat-copy">
            <span>Program Lengkap</span>
            <strong>{{ formatNumber(stats.programLengkap) }}</strong>
            <small class="stat-note--positive">{{ progressPercent }}% dari total</small>
          </div>
        </article>

        <article class="stat-card">
          <div class="stat-icon yellow" aria-hidden="true">Rp</div>
          <div class="stat-copy">
            <span>Total Anggaran</span>
            <strong
              class="stat-value--currency"
              :title="formatCurrency(stats.totalAnggaran)"
            >
              {{ formatCurrency(stats.totalAnggaran) }}
            </strong>
          </div>
        </article>

        <article class="stat-card">
          <div class="stat-icon purple" aria-hidden="true">◔</div>
          <div class="stat-copy">
            <span>Penerima Manfaat</span>
            <strong>{{ formatNumber(stats.totalPenerimaManfaat) }}</strong>
            <small class="stat-note--muted">orang</small>
          </div>
        </article>
      </template>

      <template v-else>
        <div v-for="n in 4" :key="n" class="stat-card skeleton"></div>
      </template>
    </section>

    <section v-if="!isLoadingStats && stats" class="attention-panel panel">
      <div class="panel-head">
        <div>
          <h3>Program Perlu Perhatian</h3>
          <p>Program aktif yang masih memiliki dokumen belum tersedia.</p>
        </div>
      </div>

      <div v-if="stats.needsAttention?.length" class="attention-list">
        <button
          v-for="item in stats.needsAttention"
          :key="item.id"
          type="button"
          class="attention-row"
          @click="goToProgramDetail(item.id)"
        >
          <div class="attention-main">
            <span class="attention-title">
              <strong>{{ item.label }}</strong>
              <small>{{ item.unit }} · {{ item.statusPengajuan }}</small>
              <span class="attention-bar" aria-hidden="true">
                <span
                  class="attention-bar-fill"
                  :style="{ width: `${clampPercent(item.progress)}%` }"
                ></span>
              </span>
            </span>

            <span class="attention-progress">
              <span class="attention-percent">{{ clampPercent(item.progress) }}%</span>
              <small>{{ item.missing }} dokumen kurang</small>
            </span>
          </div>

          <span class="attention-chevron" aria-hidden="true">›</span>
        </button>
      </div>

      <div v-else class="empty attention-empty">
        Semua program aktif sudah lengkap.
      </div>
    </section>

    <section v-if="!isLoadingStats && stats" class="unit-section">
      <article class="panel unit-panel">
        <div class="panel-head">
          <div>
            <span class="panel-kicker">UNIT PELAKSANA</span>
            <h3>Jumlah Program per Unit</h3>
            <p>Distribusi jumlah program berdasarkan unit pelaksana.</p>
          </div>
        </div>

        <div v-if="programsPerUnit.length" class="unit-chart">
          <BarChart
            title="Jumlah Program per Unit"
            :labels="programsPerUnit.map(item => item.label)"
            :values="programsPerUnit.map(item => item.total)"
            color="#76C7A7"
            :horizontal="false"
            @bar-click="handleUnitBarClick"
          />
        </div>

        <div v-else class="empty">
          Belum ada data unit pelaksana.
        </div>
      </article>
    </section>

    <section v-if="!isLoadingStats && stats" class="bottom-grid">
      <article class="panel summary-panel">
        <div class="panel-head">
          <div>
            <span class="panel-kicker">RINGKASAN</span>
            <h3>Ringkasan Program</h3>
            <p>Jumlah program berdasarkan jenis program.</p>
          </div>
        </div>

        <div v-if="programSummary.length" class="summary-list">
          <div
            v-for="(item, index) in programSummary"
            :key="`${item.label}-${index}`"
            class="summary-row"
          >
            <div class="summary-icon" :class="`c${index % 5}`" aria-hidden="true">▤</div>

            <div class="summary-copy">
              <strong>{{ item.label }}</strong>
              <span>Program TJSL</span>
            </div>

            <div class="summary-total">
              <strong>{{ formatNumber(item.total) }}</strong>
              <span>Program</span>
            </div>
          </div>
        </div>

        <div v-else class="empty">
          Belum ada data untuk ditampilkan.
        </div>
      </article>

      <article class="panel completeness-panel">
        <div class="panel-head">
          <div>
            <span class="panel-kicker">KELENGKAPAN DATA</span>
            <h3>Proporsi Kelengkapan Program</h3>
            <p>Perbandingan program lengkap dan belum lengkap.</p>
          </div>
        </div>

        <div v-if="hasCompletenessData" class="chart-box completeness-chart">
          <PieChart
            title="Proporsi Kelengkapan Program"
            :labels="['Lengkap', 'Belum Lengkap']"
            :values="[
              Number(stats.programLengkap || 0),
              Number(stats.programBelumLengkap || 0)
            ]"
            :colors="['#19b878', '#f2aa16']"
          />
        </div>

        <div v-else class="empty">
          Belum ada data kelengkapan program.
        </div>
      </article>
    </section>
  </div>
</template>

<style scoped>
.dashboard-page {
  width: 100%;
  max-width: 1480px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
  box-sizing: border-box;
  padding-bottom: 12px;
}

.dashboard-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  padding: 4px 2px 2px;
}

.eyebrow {
  display: block;
  margin-bottom: 5px;
  color: #149267;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.12em;
}

.dashboard-header h2 {
  margin: 0;
  color: #16202B;
  font-size: clamp(23px, 2.2vw, 30px);
  line-height: 1.2;
  font-weight: 800;
  letter-spacing: -0.03em;
}

.dashboard-header p {
  margin: 6px 0 0;
  color: #66778B;
  font-size: 13px;
  line-height: 1.5;
}

.error-panel {
  padding: 32px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  text-align: center;
}

.error-panel p {
  margin: 0;
  color: #66778B;
  font-size: 13.5px;
}

.btn-retry {
  padding: 9px 18px;
  border: 0;
  border-radius: 9px;
  background: #149267;
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.btn-retry:hover {
  background: #0E7A57;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.stat-card {
  position: relative;
  min-width: 0;
  min-height: 112px;
  display: flex;
  align-items: center;
  gap: 13px;
  padding: 16px 18px;
  box-sizing: border-box;
  background: #fff;
  border: 1px solid #e5ebf2;
  border-radius: 15px;
  box-shadow: 0 7px 24px rgba(19, 55, 91, 0.055);
  overflow: hidden;
}

.stat-card::after {
  content: '';
  position: absolute;
  right: -18px;
  top: -22px;
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: rgba(44, 182, 125, 0.04);
  pointer-events: none;
}

.stat-icon {
  width: 44px;
  height: 44px;
  flex: 0 0 44px;
  display: grid;
  place-items: center;
  border-radius: 12px;
  font-size: 17px;
  font-weight: 800;
}

.stat-icon.green {
  color: #16ad70;
  background: #e8f8ef;
}

.stat-icon.yellow {
  color: #d99700;
  background: #fff4d9;
  font-size: 14px;
}

.stat-icon.purple {
  color: #0E7A57;
  background: #E7F6EF;
}

.stat-copy {
  min-width: 0;
  flex: 1;
}

.stat-card span {
  display: block;
  color: #6E7E90;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.3;
}

.stat-card strong {
  display: block;
  margin-top: 4px;
  color: #16202B;
  font-size: clamp(19px, 1.65vw, 24px);
  line-height: 1.2;
  font-weight: 800;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.stat-card strong.stat-value--currency {
  font-size: clamp(14.5px, 1.2vw, 19px);
  white-space: normal;
  overflow-wrap: break-word;
  word-break: break-word;
  line-height: 1.28;
}

.stat-card small {
  display: block;
  margin-top: 4px;
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.3;
}

.stat-note--positive {
  color: #149267;
}

.stat-note--muted {
  color: #7A8999;
}

.skeleton {
  background: linear-gradient(90deg, #fff, #f1f5f8, #fff);
  background-size: 200% 100%;
  animation: loading 1.2s infinite;
}

@keyframes loading {
  from {
    background-position: 200% 0;
  }
  to {
    background-position: -200% 0;
  }
}

.panel {
  min-width: 0;
  background: #fff;
  border: 1px solid #e3eaf2;
  border-radius: 15px;
  box-shadow: 0 7px 24px rgba(19, 55, 91, 0.05);
  overflow: hidden;
}

.panel-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 20px 14px;
  box-sizing: border-box;
  background: linear-gradient(180deg, #fff 0%, #fbfdff 100%);
  border-bottom: 1px solid #edf2f6;
}

.panel-head > div {
  min-width: 0;
}

.panel-head h3 {
  margin: 0;
  color: #263D34;
  font-size: 15.5px;
  line-height: 1.3;
  font-weight: 800;
}

.panel-head p {
  margin: 4px 0 0;
  color: #6F7F92;
  font-size: 12px;
  line-height: 1.45;
}

.panel-kicker {
  display: block;
  margin-bottom: 4px;
  color: #149267;
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.1em;
}

.attention-list {
  display: flex;
  flex-direction: column;
}

.attention-row {
  width: 100%;
  min-width: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 16px;
  align-items: center;
  gap: 14px;
  padding: 15px 20px;
  box-sizing: border-box;
  border: 0;
  border-top: 1px solid #edf2f6;
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease;
}

.attention-row:hover {
  background: #f6fbf8;
}

.attention-row:hover .attention-chevron {
  color: #149267;
  transform: translateX(2px);
}

.attention-row:first-child {
  border-top: 0;
}

.attention-main {
  min-width: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 136px;
  align-items: center;
  gap: 20px;
}

.attention-title {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.attention-title strong {
  color: #16202B;
  font-size: 13px;
  line-height: 1.4;
  font-weight: 700;
  overflow-wrap: anywhere;
}

.attention-title small {
  color: #6E7E90;
  font-size: 11.5px;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.attention-bar {
  display: block;
  width: 100%;
  max-width: 340px;
  height: 5px;
  margin-top: 4px;
  border-radius: 999px;
  background: #e9f0ec;
  overflow: hidden;
}

.attention-bar-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #19b878, #149267);
  transition: width 0.25s ease;
}

.attention-progress {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 3px;
  text-align: right;
}

.attention-percent {
  color: #149267;
  font-size: 16px;
  line-height: 1.15;
  font-weight: 800;
}

.attention-progress small {
  color: #6E7E90;
  font-size: 11.5px;
  line-height: 1.3;
  white-space: nowrap;
}

.attention-chevron {
  color: #9aa7b4;
  font-size: 20px;
  line-height: 1;
  text-align: right;
  transition: color 0.15s ease, transform 0.15s ease;
}

.attention-empty {
  min-height: 92px;
}

.unit-section {
  width: 100%;
}

.unit-panel {
  min-height: 360px;
}

.unit-chart {
  height: 310px;
  padding: 12px 18px 18px;
  box-sizing: border-box;
  min-width: 0;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.unit-chart :deep(.chart-card) {
  height: 100%;
  padding: 0;
  border: 0;
  box-shadow: none;
  background: transparent;
}

.unit-chart :deep(.chart-card h3) {
  display: none;
}

.unit-chart :deep(.chart-wrapper) {
  height: 280px;
}

.bottom-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.05fr);
  gap: 20px;
}

.summary-panel,
.completeness-panel {
  min-height: 320px;
}

.summary-list {
  padding: 6px 20px;
}

.summary-row {
  min-height: 62px;
  display: grid;
  grid-template-columns: 38px minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  padding: 8px 0;
  box-sizing: border-box;
  border-bottom: 1px solid #edf2f6;
}

.summary-row:last-child {
  border-bottom: 0;
}

.summary-icon {
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  border-radius: 10px;
  font-size: 14px;
}

.summary-icon.c0 {
  color: #22A878;
  background: #E8F7F0;
}

.summary-icon.c1 {
  color: #19a96d;
  background: #e8f8ef;
}

.summary-icon.c2 {
  color: #d99700;
  background: #fff4d9;
}

.summary-icon.c3 {
  color: #0E7A57;
  background: #E7F6EF;
}

.summary-icon.c4 {
  color: #e45151;
  background: #fff0f0;
}

.summary-copy {
  min-width: 0;
}

.summary-copy strong {
  display: block;
  color: #2F3E4D;
  font-size: 13px;
  line-height: 1.35;
  overflow-wrap: break-word;
}

.summary-copy span {
  display: block;
  margin-top: 2px;
  color: #7D8B99;
  font-size: 11.5px;
}

.summary-total {
  text-align: right;
  flex-shrink: 0;
}

.summary-total strong {
  display: block;
  color: #263D34;
  font-size: 15px;
  line-height: 1.2;
}

.summary-total span {
  display: block;
  margin-top: 2px;
  color: #7D8B99;
  font-size: 11px;
}

.chart-box {
  height: 255px;
  padding: 10px 18px 18px;
  box-sizing: border-box;
  min-width: 0;
}

.chart-box :deep(.chart-card) {
  height: 100%;
  padding: 0;
  border: 0;
  box-shadow: none;
  background: transparent;
}

.chart-box :deep(.chart-card h3) {
  display: none;
}

.chart-box :deep(.chart-wrapper) {
  height: 228px;
}

.empty {
  min-height: 225px;
  display: grid;
  place-items: center;
  padding: 20px;
  box-sizing: border-box;
  color: #7F8D9B;
  font-size: 12.5px;
  line-height: 1.45;
  text-align: center;
}

@media (max-width: 1200px) {
  .stats-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .stat-card strong.stat-value--currency {
    font-size: clamp(16px, 2vw, 21px);
  }
}

@media (max-width: 900px) {
  .bottom-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 760px) {
  .dashboard-page {
    gap: 16px;
  }

  .dashboard-header {
    align-items: stretch;
    flex-direction: column;
    gap: 10px;
  }

  .panel-head {
    padding: 14px 16px 12px;
  }

  .attention-row {
    padding: 13px 16px;
    gap: 10px;
  }

  .attention-main {
    grid-template-columns: minmax(0, 1fr) 118px;
    gap: 14px;
  }

  .summary-list {
    padding: 4px 16px;
  }
}

@media (max-width: 560px) {
  .stats-grid {
    gap: 10px;
  }

  .stat-card {
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
    min-height: 118px;
    padding: 13px 14px;
  }

  .stat-icon {
    width: 38px;
    height: 38px;
    flex: 0 0 38px;
    border-radius: 10px;
    font-size: 15px;
  }

  .stat-icon.yellow {
    font-size: 13px;
  }

  .stat-copy {
    width: 100%;
  }

  .stat-card strong {
    font-size: 20px;
  }

  .stat-card strong.stat-value--currency {
    font-size: clamp(13.5px, 3.8vw, 16px);
    overflow-wrap: anywhere;
  }

  .dashboard-header h2 {
    font-size: 22px;
  }

  .attention-main {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }

  .attention-bar {
    max-width: none;
  }

  .attention-progress {
    flex-direction: row;
    align-items: baseline;
    justify-content: space-between;
    text-align: left;
  }

  .attention-percent {
    font-size: 14.5px;
  }

  .unit-panel {
    min-height: 315px;
  }

  .unit-chart {
    height: 270px;
    padding: 10px 12px 14px;
  }

  .unit-chart :deep(.chart-wrapper) {
    height: 244px;
  }

  .chart-box {
    height: 240px;
    padding: 10px 12px 16px;
  }

  .chart-box :deep(.chart-wrapper) {
    height: 214px;
  }
}

@media (max-width: 340px) {
  .stats-grid {
    grid-template-columns: 1fr;
  }

  .stat-card {
    flex-direction: row;
    align-items: center;
    min-height: auto;
  }
}
</style>
