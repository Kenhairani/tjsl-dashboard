<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import {
  Chart, LineController, LineElement, PointElement, CategoryScale, LinearScale, Tooltip, Filler,
} from 'chart.js';

Chart.register(LineController, LineElement, PointElement, CategoryScale, LinearScale, Tooltip, Filler);

const props = defineProps({
  title: { type: String, required: true },
  labels: { type: Array, required: true },
  values: { type: Array, required: true },
  color: { type: String, default: '#1c3f66' },
  suffix: { type: String, default: 'program' },
});

const canvasRef = ref(null);
let chartInstance = null;

function renderChart() {
  if (!canvasRef.value) return;
  if (chartInstance) chartInstance.destroy();

  chartInstance = new Chart(canvasRef.value, {
    type: 'line',
    data: {
      labels: props.labels,
      datasets: [{
        data: props.values,
        borderColor: props.color,
        backgroundColor: `${props.color}22`,
        borderWidth: 2.5,
        pointRadius: 4,
        pointBackgroundColor: props.color,
        pointBorderColor: '#fff',
        pointBorderWidth: 2,
        tension: 0.35,
        fill: true,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => `${ctx.parsed.y} ${props.suffix}`,
          },
        },
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 11, family: 'Inter' } } },
        y: {
          beginAtZero: true,
          ticks: { font: { size: 11, family: 'Inter' }, precision: 0 },
        },
      },
    },
  });
}

watch(() => props.values, renderChart, { deep: true });
onMounted(renderChart);
onBeforeUnmount(() => { if (chartInstance) chartInstance.destroy(); });
</script>

<template>
  <div class="chart-card">
    <h3>{{ title }}</h3>
    <div class="chart-wrapper" v-if="labels.length > 0">
      <canvas ref="canvasRef"></canvas>
    </div>
    <p v-else class="empty-note">Belum ada data buat ditampilkan.</p>
  </div>
</template>

<style scoped>
.chart-card {
  background: var(--color-surface);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-sm);
  padding: var(--space-5);
}

.chart-card h3 {
  font-size: var(--text-base);
  margin-bottom: var(--space-4);
}

.chart-wrapper {
  position: relative;
  height: 240px;
}

.empty-note {
  color: var(--color-ink-500);
  font-size: var(--text-sm);
}
</style>
