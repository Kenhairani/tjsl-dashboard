```vue
<script setup>
import { formatDate } from '../../../utils/format';

defineProps({
  program: { type: Object, required: true },
  isAdmin: { type: Boolean, default: false },
});
</script>

<template>
  <div class="tab-content">
    <div
      v-if="!program.monitorings || program.monitorings.length === 0"
      class="empty-state"
    >
      Belum ada data monitoring untuk program ini.
    </div>

    <div
      v-for="item in program.monitorings"
      :key="item.id"
      class="monitoring-card"
    >
      <div class="monitoring-header">
        <span class="periode-badge">
          {{
            item.periode === 'TAHUN_INI'
              ? 'Monitoring Tahun Ini'
              : 'Monitoring Tahun Berikutnya'
          }}
        </span>

        <span class="tanggal">
          {{ formatDate(item.tanggalMonitoring) }}
        </span>
      </div>

      <p v-if="item.hasilMonitoring">
        <strong>Hasil:</strong> {{ item.hasilMonitoring }}
      </p>

      <p v-if="item.catatan">
        <strong>Catatan:</strong> {{ item.catatan }}
      </p>

      <p v-if="item.tindakLanjut">
        <strong>Tindak Lanjut:</strong> {{ item.tindakLanjut }}
      </p>

      <span
        v-if="item.petugas"
        class="petugas"
      >
        Dicatat oleh {{ item.petugas.name }}
      </span>
    </div>

    <router-link
      v-if="isAdmin"
      :to="`/monitoring?programId=${program.id}`"
      class="manage-link"
    >
      Kelola Data Monitoring →
    </router-link>
  </div>
</template>

<style scoped>
.tab-content {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.empty-state {
  color: var(--color-ink-500);
  font-size: var(--text-sm);
}

.monitoring-card {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.monitoring-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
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

.monitoring-card p {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-ink-700);
  line-height: 1.5;
}

.petugas {
  font-size: var(--text-xs);
  color: var(--color-ink-500);
}

.manage-link {
  align-self: flex-start;
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-primary-600);
  text-decoration: none;
}

.manage-link:hover {
  text-decoration: underline;
}
</style>
```
