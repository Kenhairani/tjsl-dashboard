<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import {
  Chart,
  DoughnutController,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js';

Chart.register(
  DoughnutController,
  ArcElement,
  Tooltip,
  Legend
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

  colors: {
    type: Array,
    default: () => [
      '#2CB67D',
      '#16a66a',
      '#f5aa16',
      '#6FBF9B',
      '#ef5350',
      '#3AAE82',
    ],
  },
});

const canvasRef = ref(null);

let chartInstance = null;

const total = () => {
  return props.values.reduce(
    (sum, value) => sum + Number(value || 0),
    0
  );
};

function renderChart() {
  if (!canvasRef.value) return;

  if (chartInstance) {
    chartInstance.destroy();
  }

  const totalValue = total();

  chartInstance = new Chart(canvasRef.value, {
    type: 'doughnut',

    data: {
      labels: props.labels,

      datasets: [
        {
          data: props.values,

          backgroundColor: props.colors,

          borderColor: '#ffffff',

          borderWidth: 3,

          hoverOffset: 3,

          radius: '72%',

          cutout: '68%',
        },
      ],
    },

    options: {
      responsive: true,

      maintainAspectRatio: false,

      animation: {
        duration: 350,
      },

      layout: {
        padding: {
          top: 8,
          right: 4,
          bottom: 8,
          left: 4,
        },
      },

      plugins: {
        legend: {
          position: 'right',

          align: 'center',

          labels: {
            boxWidth: 9,

            boxHeight: 9,

            padding: 9,

            color: '#526579',

            font: {
              size: 9,

              family: 'Inter, Arial, sans-serif',

              weight: '500',
            },

            generateLabels(chart) {
              const data = chart.data;

              return data.labels.map((label, i) => {
                const value = Number(
                  data.datasets[0].data[i] || 0
                );

                const percentage = totalValue
                  ? Math.round(
                      (value / totalValue) * 100
                    )
                  : 0;

                return {
                  text: `${label}  ${value} (${percentage}%)`,

                  fillStyle:
                    data.datasets[0].backgroundColor[i],

                  strokeStyle:
                    data.datasets[0].backgroundColor[i],

                  lineWidth: 0,

                  hidden: false,

                  index: i,
                };
              });
            },
          },
        },

        tooltip: {
          backgroundColor: '#172b4d',

          titleFont: {
            size: 11,
            weight: '600',
          },

          bodyFont: {
            size: 10,
          },

          padding: 9,

          displayColors: true,

          callbacks: {
            label: (ctx) => {
              const value = Number(ctx.parsed || 0);

              const percentage = totalValue
                ? Math.round(
                    (value / totalValue) * 100
                  )
                : 0;

              return `${ctx.label}: ${value} program (${percentage}%)`;
            },
          },
        },
      },
    },

    plugins: [
      {
        id: 'centerText',

        beforeDraw(chart) {
          const { ctx, chartArea } = chart;

          if (!chartArea) return;

          const x =
            (chartArea.left + chartArea.right) / 2;

          const y =
            (chartArea.top + chartArea.bottom) / 2;

          ctx.save();

          ctx.textAlign = 'center';

          ctx.textBaseline = 'middle';

          ctx.fillStyle = '#1d3044';

          ctx.font =
            '700 20px Inter, Arial, sans-serif';

          ctx.fillText(
            totalValue,
            x,
            y - 4
          );

          ctx.fillStyle = '#8a98a7';

          ctx.font =
            '500 8px Inter, Arial, sans-serif';

          ctx.fillText(
            'Total Program',
            x,
            y + 12
          );

          ctx.restore();
        },
      },
    ],
  });
}

watch(
  () => [props.values, props.labels],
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
  }
});
</script>

<template>
  <div class="chart-card">

    <div class="chart-heading">
      <div>
        <h3>{{ title }}</h3>

        <p>
          Perbandingan berdasarkan jumlah program.
        </p>
      </div>
    </div>

    <div
      v-if="labels.length"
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

  height: 100%;

  box-sizing: border-box;

  background: transparent;

  border: 0;

  border-radius: 0;

  box-shadow: none;

  padding: 0;

  display: flex;

  flex-direction: column;
}

.chart-heading {
  display: none;
}

.chart-heading h3 {
  margin: 0;

  color: #24374a;

  font-size: 13px;

  font-weight: 700;
}

.chart-heading p {
  margin: 3px 0 0;

  color: #8b98a6;

  font-size: 9px;
}

.chart-wrapper {
  position: relative;

  width: 100%;

  height: 175px;

  min-height: 175px;

  box-sizing: border-box;
}

.chart-wrapper canvas {
  display: block;

  width: 100% !important;

  height: 100% !important;
}

.empty-note {
  min-height: 150px;

  display: grid;

  place-items: center;

  margin: 0;

  color: #9ca8b4;

  font-size: 10px;

  text-align: center;
}

@media (max-width: 900px) {
  .chart-wrapper {
    height: 180px;

    min-height: 180px;
  }
}

@media (max-width: 520px) {
  .chart-wrapper {
    height: 190px;

    min-height: 190px;
  }
}
</style>