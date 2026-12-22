<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import {
  Chart,
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
} from 'chart.js';

import {
  formatCurrency,
  formatNumber,
} from '../../utils/format';

Chart.register(
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip
);

const props = defineProps({
  title: {
    type: String,
    required: true,
  },

  labels: {
    type: Array,
    required: true,
  },

  values: {
    type: Array,
    required: true,
  },

  color: {
    type: String,
    default: '#145caf',
  },

  horizontal: {
    type: Boolean,
    default: false,
  },

  format: {
    type: String,
    default: 'number',
  },
});

const emit = defineEmits(['bar-click']);

const canvasRef = ref(null);

let chartInstance = null;

function formatValue(val) {
  if (props.format === 'currency') {
    return formatCurrency(val);
  }

  return `${formatNumber(val)} program`;
}

function formatUnitLabel(label) {
  if (!label) {
    return '';
  }

  const text = String(label).trim();

  if (text.length <= 18) {
    return text;
  }

  const words = text.split(' ');

  const lines = [];

  let currentLine = '';

  words.forEach((word) => {
    const testLine = currentLine
      ? `${currentLine} ${word}`
      : word;

    if (testLine.length > 18) {
      if (currentLine) {
        lines.push(currentLine);
      }

      currentLine = word;
    } else {
      currentLine = testLine;
    }
  });

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines;
}

function renderChart() {
  if (!canvasRef.value) {
    return;
  }

  if (chartInstance) {
    chartInstance.destroy();
  }

  chartInstance = new Chart(canvasRef.value, {
    type: 'bar',

    data: {
      labels: props.labels,

      datasets: [
        {
          data: props.values,

          backgroundColor: props.color,

          borderRadius: 5,

          borderSkipped: false,

          maxBarThickness: 42,
          hoverBackgroundColor: props.color,
        },
      ],
    },

    options: {
      indexAxis: props.horizontal ? 'y' : 'x',

      responsive: true,

      maintainAspectRatio: false,

      interaction: {
        intersect: true,

        mode: 'nearest',
      },

      onClick: (_event, elements) => {
        if (!elements.length) {
          return;
        }

        const index = elements[0].index;

        emit('bar-click', {
          index,

          label: props.labels[index],

          value: props.values[index],
        });
      },

      plugins: {
        legend: {
          display: false,
        },

        tooltip: {
          displayColors: false,

          padding: 10,

          titleFont: {
            size: 11,

            weight: '600',

            family: 'Inter, Arial, sans-serif',
          },

          bodyFont: {
            size: 11,

            family: 'Inter, Arial, sans-serif',
          },

          callbacks: {
            title: (items) => {
              if (!items.length) {
                return '';
              }

              return props.labels[items[0].dataIndex] || '';
            },

            label: (ctx) => {
              const value =
                ctx.parsed[
                  props.horizontal ? 'x' : 'y'
                ];

              return formatValue(value);
            },
          },
        },
      },

      scales: {

        x: {
          grid: {
            display: false,
          },

          border: {
            display: false,
          },

          ticks: {
            color: '#64748b',

            font: {
              size: 10,

              family: 'Inter, Arial, sans-serif',

              weight: '500',
            },

            padding: 8,

            autoSkip: false,

            maxRotation: 0,

            minRotation: 0,

            callback: function (value, index) {
              if (props.horizontal) {
                return value;
              }

              const label =
                props.labels[index];

              return formatUnitLabel(label);
            },
          },
        },

        y: {
          beginAtZero: true,

          border: {
            display: false,
          },

          grid: {
            color: '#e9eef5',

            drawTicks: false,
          },

          ticks: {
            color: '#64748b',

            font: {
              size: 10,

              family: 'Inter, Arial, sans-serif',
            },

            padding: 8,

            precision: 0,

            callback: function (value) {
              if (
                !props.horizontal &&
                props.format === 'currency'
              ) {
                return formatCurrency(value);
              }

              return value;
            },
          },
        },
      },
    },
  });
}

watch(
  () => [
    props.labels,
    props.values,
    props.horizontal,
  ],
  () => {
    renderChart();
  },
  {
    deep: true,
  }
);

onMounted(() => {
  renderChart();
});

onBeforeUnmount(() => {
  if (chartInstance) {
    chartInstance.destroy();

    chartInstance = null;
  }
});
</script>

<template>
  <div class="chart-card">

    <h3>{{ title }}</h3>

    <div
      v-if="labels.length > 0"
      class="chart-wrapper"
    >
      <canvas ref="canvasRef"></canvas>
    </div>

    <p
      v-else
      class="empty-note"
    >
      Belum ada data buat ditampilkan.
    </p>

  </div>
</template>

<style scoped>
.chart-card {
  width: 100%;

  background: var(--color-surface);

  border-radius: var(--radius-xl);

  box-shadow: var(--shadow-sm);

  padding: var(--space-5);

  box-sizing: border-box;
}

.chart-card h3 {
  font-size: var(--text-base);

  margin: 0 0 var(--space-4);

  color: var(--color-ink-900);
}

.chart-wrapper {
  position: relative;

  width: 100%;
  cursor: pointer;

  height: 240px;

  min-height: 240px;
}

.chart-wrapper canvas {
  display: block;

  width: 100% !important;

  height: 100% !important;
}

.empty-note {
  color: var(--color-ink-500);

  font-size: var(--text-sm);

  text-align: center;

  padding: 30px 10px;

  margin: 0;
}

:deep(.unit-chart) {
  width: 100%;
}

@media (max-width: 900px) {
  .chart-wrapper {
    height: 260px;

    min-height: 260px;
  }
}

@media (max-width: 600px) {
  .chart-card {
    padding: 14px;
  }

  .chart-wrapper {
    height: 280px;

    min-height: 280px;
  }
}
</style>