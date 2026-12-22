<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useToast } from '../composables/useToast';
import dashboardService from '../services/dashboard.service';
import { formatCurrency, formatNumber } from '../utils/format';
import BarChart from '../components/common/BarChart.vue';
import PieChart from '../components/common/PieChart.vue';

const authStore = useAuthStore();
const toast = useToast();
const router = useRouter();

const stats = ref(null);
const isLoadingStats = ref(true);

async function loadStatistics() {
  isLoadingStats.value = true;

  try {
    const response = await dashboardService.getStatistics();
    stats.value = response.data.data;
  } catch (err) {
    console.error(err);
    toast.error('Gagal memuat statistik dashboard');
  } finally {
    isLoadingStats.value = false;
  }
}

const progressPercent = computed(() => {
  if (!stats.value?.totalProgram) return 0;

  return Math.round(
    (Number(stats.value.programLengkap || 0) /
      Number(stats.value.totalProgram)) *
      100,
  );
});

const programSummary = computed(() => stats.value?.byJenis || []);
const programsPerUnit = computed(() => stats.value?.byUnit || []);

function progressLabel(value) {
  const p = Number(value || 0);

  if (p >= 100) return 'Lengkap';
  if (p > 0) return 'Berjalan';

  return 'Belum mulai';
}

function progressClass(value) {
  const p = Number(value || 0);

  if (p >= 100) return 'complete';
  if (p > 0) return 'running';

  return 'pending';
}

function handleUnitBarClick({ label }) {
  if (!label) return;

  router.push({
    name: 'programs.list',
    query: { unit: String(label) },
  });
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

    <section class="stats-grid">

      <template v-if="!isLoadingStats && stats">

        <article class="stat-card">
          <div class="stat-icon green">▣</div>

          <div>
            <span>Total Program</span>

            <strong>
              {{ formatNumber(stats.totalProgram) }}
            </strong>
          </div>
        </article>

        <article class="stat-card">
          <div class="stat-icon green">✓</div>

          <div>
            <span>Program Lengkap</span>

            <strong>
              {{ formatNumber(stats.programLengkap) }}
            </strong>

            <small>
              {{ progressPercent }}% dari total program
            </small>
          </div>
        </article>

        <article class="stat-card">
          <div class="stat-icon yellow">Rp</div>

          <div>
            <span>Total Anggaran</span>

            <strong>
              {{ formatCurrency(stats.totalAnggaran) }}
            </strong>
          </div>
        </article>

        <article class="stat-card">
          <div class="stat-icon purple">◔</div>

          <div>
            <span>Penerima Manfaat</span>

            <strong>
              {{ formatNumber(stats.totalPenerimaManfaat) }}
            </strong>

            <small>orang</small>
          </div>
        </article>

      </template>

      <template v-else>

        <div
          v-for="n in 4"
          :key="n"
          class="stat-card skeleton"
        ></div>

      </template>

    </section>

    <section
      v-if="!isLoadingStats && stats"
      class="attention-panel panel"
    >

      <div class="panel-head">
        <div>
          <h3>Program Perlu Perhatian</h3>

          <p>
            Program aktif yang masih memiliki dokumen belum tersedia.
          </p>
        </div>
      </div>

      <div
        v-if="stats.needsAttention?.length"
        class="attention-list"
      >

        <div
          v-for="item in stats.needsAttention"
          :key="item.id"
          class="attention-row"
        >

          <span class="attention-title">
            <strong>
              {{ item.label }}
            </strong>

            <small>
              {{ item.unit }} · {{ item.statusPengajuan }}
            </small>
          </span>

          <span class="attention-progress">

            <span>
              {{ item.progress }}%
            </span>

            <small>
              {{ item.missing }} dokumen kurang
            </small>

          </span>

        </div>

      </div>

      <div
        v-else
        class="empty attention-empty"
      >
        Semua program aktif sudah lengkap.
      </div>

    </section>

    <section
      v-if="!isLoadingStats && stats"
      class="unit-section"
    >

      <article class="panel unit-panel">

        <div class="panel-head">
          <div>

            <span class="panel-kicker">
              UNIT PELAKSANA
            </span>

            <h3>
              Jumlah Program per Unit
            </h3>

            <p>
              Distribusi jumlah program berdasarkan unit pelaksana.
            </p>

          </div>
        </div>

        <div
          v-if="programsPerUnit.length"
          class="unit-chart"
        >

          <BarChart
            title="Jumlah Program per Unit"
            :labels="programsPerUnit.map(item => item.label)"
            :values="programsPerUnit.map(item => item.total)"
            color="#76C7A7"
            :horizontal="false"
            @bar-click="handleUnitBarClick"
          />

        </div>

        <div
          v-else
          class="empty"
        >
          Belum ada data unit pelaksana.
        </div>

      </article>

    </section>

    <section
      v-if="!isLoadingStats && stats"
      class="bottom-grid"
    >

      <article class="panel summary-panel">

        <div class="panel-head">

          <div>

            <span class="panel-kicker">
              RINGKASAN
            </span>

            <h3>
              Ringkasan Program
            </h3>

            <p>
              Jumlah program berdasarkan jenis program.
            </p>

          </div>

        </div>

        <div
          v-if="programSummary.length"
          class="summary-list"
        >

          <div
            v-for="(item, index) in programSummary"
            :key="`${item.label}-${index}`"
            class="summary-row"
          >

            <div
              class="summary-icon"
              :class="`c${index % 5}`"
            >
              ▤
            </div>

            <div class="summary-copy">

              <strong>
                {{ item.label }}
              </strong>

              <span>
                Program TJSL
              </span>

            </div>

            <div class="summary-total">

              <strong>
                {{ formatNumber(item.total) }}
              </strong>

              <span>
                Program
              </span>

            </div>

          </div>

        </div>

        <div
          v-else
          class="empty"
        >
          Belum ada data buat ditampilkan.
        </div>

      </article>

      <article class="panel completeness-panel">

        <div class="panel-head">

          <div>

            <span class="panel-kicker">
              KELENGKAPAN DATA
            </span>

            <h3>
              Proporsi Kelengkapan Program
            </h3>

            <p>
              Perbandingan program lengkap dan belum lengkap.
            </p>

          </div>

        </div>

        <div class="chart-box completeness-chart">

          <PieChart
            title="Proporsi Kelengkapan Program"
            :labels="[
              'Lengkap',
              'Belum Lengkap'
            ]"
            :values="[
              Number(stats.programLengkap || 0),
              Number(stats.programBelumLengkap || 0)
            ]"
            :colors="[
              '#19b878',
              '#f2aa16'
            ]"
          />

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
  padding-bottom: 10px;
}

.dashboard-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 28px;
  padding: 4px 2px 2px;
}

.eyebrow {
  display: block;
  margin-bottom: 5px;
  color: #149267;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: .12em;
}

.dashboard-header h2 {
  margin: 0;
  color: #16202B;
  font-size: clamp(25px, 2.2vw, 32px);
  line-height: 1.18;
  font-weight: 800;
  letter-spacing: -.035em;
}

.dashboard-header p {
  margin: 7px 0 0;
  color: #728196;
  font-size: 12px;
  line-height: 1.45;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.stat-card {
  position: relative;
  min-width: 0;
  min-height: 108px;

  display: flex;
  align-items: center;
  gap: 14px;

  padding: 18px;

  box-sizing: border-box;

  background: #fff;

  border: 1px solid #e5ebf2;
  border-radius: 15px;

  box-shadow:
    0 7px 24px rgba(19, 55, 91, .055);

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

  background: rgba(44, 182, 125, .035);
}

.stat-icon {
  width: 48px;
  height: 48px;

  flex: 0 0 48px;

  display: grid;
  place-items: center;

  border-radius: 13px;

  font-size: 17px;
  font-weight: 800;
}

.stat-icon.green {
  color: #22A878;
  background: #E8F7F0;
}

.stat-icon.green {
  color: #16ad70;
  background: #e8f8ef;
}

.stat-icon.yellow {
  color: #e8a500;
  background: #fff4d9;

  font-size: 11px;
}

.stat-icon.purple {
  color: #0E7A57;
  background: #E7F6EF;
}

.stat-card span {
  display: block;

  color: #8290a0;

  font-size: 10px;
  font-weight: 600;
}

.stat-card strong {
  display: block;

  margin-top: 4px;

  color: #16202B;

  font-size: 22px;
  line-height: 1.15;

  font-weight: 800;

  white-space: nowrap;

  overflow: hidden;
  text-overflow: ellipsis;
}

.stat-card small {
  display: block;

  margin-top: 4px;

  color: #16a96d;

  font-size: 8px;
  font-weight: 600;
}

.skeleton {
  background:
    linear-gradient(
      90deg,
      #fff,
      #f1f5f8,
      #fff
    );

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

  box-shadow:
    0 7px 24px rgba(19, 55, 91, .05);

  overflow: hidden;
}

.panel-head {
  min-height: 76px;

  display: flex;
  align-items: flex-start;
  justify-content: space-between;

  gap: 16px;

  padding: 17px 20px 14px;

  box-sizing: border-box;

  background:
    linear-gradient(
      180deg,
      #fff 0%,
      #fbfdff 100%
    );

  border-bottom: 1px solid #edf2f6;
}

.panel-head > div {
  min-width: 0;
}

.panel-head h3 {
  margin: 0;

  color: #263D34;

  font-size: 14px;
  line-height: 1.3;

  font-weight: 800;
}

.panel-head p {
  margin: 4px 0 0;

  color: #8190a2;

  font-size: 10px;
  line-height: 1.4;
}

.panel-kicker {
  display: block;

  margin-bottom: 5px;

  color: #149267;

  font-size: 8px;

  font-weight: 800;

  letter-spacing: .12em;
}

.attention-list {
  display: flex;
  flex-direction: column;
}

.attention-row {
  width: 100%;
  min-width: 0;

  display: grid;

  grid-template-columns:
    minmax(0, 1fr)
    120px;

  align-items: center;

  gap: 22px;

  padding: 14px 20px;

  box-sizing: border-box;

  border-top: 1px solid #edf2f6;

  background: transparent;

  text-align: left;
}

.attention-row:first-child {
  border-top: 0;
}

.attention-title {
  min-width: 0;

  display: flex;
  flex-direction: column;

  gap: 4px;
}

.attention-title strong {
  color: #16202B;

  font-size: 11px;
  line-height: 1.45;

  font-weight: 700;

  overflow-wrap: anywhere;
}

.attention-title small {
  color: #8290a0;

  font-size: 9px;
  line-height: 1.35;

  overflow-wrap: anywhere;
}

.attention-progress {
  display: flex;

  flex-direction: column;

  align-items: flex-end;

  gap: 4px;

  text-align: right;
}

.attention-progress span {
  color: #149267;

  font-size: 16px;
  line-height: 1.1;

  font-weight: 800;
}

.attention-progress small {
  max-width: 120px;

  color: #8290a0;

  font-size: 8px;
  line-height: 1.35;
}

.attention-empty {
  min-height: 80px;
}

.unit-section {
  width: 100%;
}

.unit-panel {
  min-height: 360px;
}

.unit-chart {
  height: 310px;

  padding: 10px 18px 18px;

  box-sizing: border-box;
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

  grid-template-columns:
    minmax(0, .95fr)
    minmax(0, 1.05fr);

  gap: 20px;
}

.summary-panel,
.completeness-panel {
  min-height: 320px;
}

.summary-list {
  padding: 7px 20px;
}

.summary-row {
  min-height: 62px;

  display: grid;

  grid-template-columns:
    38px
    minmax(0, 1fr)
    auto;

  align-items: center;

  gap: 10px;

  border-bottom: 1px solid #edf2f6;
}

.summary-row:last-child {
  border-bottom: 0;
}

.summary-icon {
  width: 34px;
  height: 34px;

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
  color: #e6a100;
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

  color: #3D4A58;

  font-size: 11px;
  line-height: 1.3;

  white-space: nowrap;

  overflow: hidden;

  text-overflow: ellipsis;
}

.summary-copy span {
  display: block;

  margin-top: 3px;

  color: #97a2ae;

  font-size: 9px;
}

.summary-total {
  text-align: right;
}

.summary-total strong {
  display: block;

  color: #263D34;

  font-size: 13px;
}

.summary-total span {
  display: block;

  margin-top: 2px;

  color: #98a3ae;

  font-size: 8px;
}

.chart-box {
  height: 245px;

  padding: 8px 18px 16px;

  box-sizing: border-box;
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
  height: 225px;
}

.empty {
  min-height: 225px;

  display: grid;

  place-items: center;

  padding: 20px;

  box-sizing: border-box;

  color: #9ca8b4;

  font-size: 10px;

  line-height: 1.4;

  text-align: center;
}

@media (max-width: 1200px) {

  .stats-grid {
    grid-template-columns:
      repeat(2, minmax(0, 1fr));
  }

}

@media (max-width: 900px) {

  .bottom-grid {
    grid-template-columns: 1fr;
  }

}

@media (max-width: 760px) {

  .dashboard-header {
    align-items: stretch;

    flex-direction: column;

    gap: 13px;
  }

  .attention-row {
    grid-template-columns:
      minmax(0, 1fr)
      90px;

    gap: 12px;

    padding-left: 14px;
    padding-right: 14px;
  }

  .attention-progress small {
    max-width: 90px;
  }

}

@media (max-width: 520px) {

  .dashboard-page {
    gap: 14px;
  }

  .stats-grid {
    grid-template-columns: 1fr;

    gap: 12px;
  }

  .dashboard-header h2 {
    font-size: 23px;
  }

  .attention-row {
    grid-template-columns: 1fr;
  }

  .attention-progress {
    align-items: flex-start;

    text-align: left;
  }

  .attention-progress small {
    max-width: none;
  }

  .panel-head {
    padding-left: 14px;
    padding-right: 14px;
  }

  .summary-list {
    padding-left: 14px;
    padding-right: 14px;
  }

  .unit-panel {
    min-height: 330px;
  }

  .unit-chart {
    height: 285px;
  }

  .unit-chart :deep(.chart-wrapper) {
    height: 255px;
  }

}

</style>