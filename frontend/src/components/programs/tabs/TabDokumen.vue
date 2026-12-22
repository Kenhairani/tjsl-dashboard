<script setup>
import { computed } from 'vue';

const props = defineProps({
  program: { type: Object, required: true },
  isAdmin: { type: Boolean, default: false },
});

const grouped = computed(() => {
  const docs = props.program.documents || [];
  const groups = {};
  docs.forEach((doc) => {
    const kategori = doc.documentType.kategori;
    if (!groups[kategori]) groups[kategori] = [];
    groups[kategori].push(doc);
  });
  return groups;
});

const totalTersedia = computed(
  () => (props.program.documents || []).filter((d) => d.status === 'TERSEDIA').length,
);
const totalDokumen = computed(() => (props.program.documents || []).length);
</script>

<template>
  <div class="tab-content">
    <div class="summary-bar">
      <span>{{ totalTersedia }} / {{ totalDokumen }} dokumen tersedia</span>
      <div class="progress-track">
        <div
          class="progress-fill"
          :style="{ width: totalDokumen ? `${(totalTersedia / totalDokumen) * 100}%` : '0%' }"
        ></div>
      </div>
    </div>

    <div v-if="totalDokumen === 0" class="empty-state">
      Checklist dokumen belum tersedia untuk program ini.
    </div>

    <div v-for="(docs, kategori) in grouped" :key="kategori" class="category-block">
      <h4>{{ kategori.replaceAll('_', ' ') }}</h4>
      <ul class="doc-list">
        <li v-for="doc in docs" :key="doc.id" class="doc-item">
          <span class="doc-name">{{ doc.documentType.namaDokumen }}</span>
          <span class="doc-status" :class="doc.status === 'TERSEDIA' ? 'status--ok' : 'status--missing'">
            {{ doc.status === 'TERSEDIA' ? 'Tersedia' : 'Belum Ada' }}
          </span>
        </li>
      </ul>
    </div>

    <router-link
      :to="`/programs/${program.id}/documents`"
      class="manage-link"
    >
      {{ isAdmin ? 'Kelola Dokumen →' : 'Lihat Seluruh Dokumen →' }}
    </router-link>
  </div>
</template>

<style scoped>
.tab-content {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.summary-bar {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-ink-700);
}

.progress-track {
  flex: 1;
  height: 8px;
  background: var(--color-ink-100);
  border-radius: 999px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: var(--color-success-600);
  transition: width 0.3s ease;
}

.category-block h4 {
  font-size: var(--text-sm);
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: var(--color-ink-500);
  margin-bottom: var(--space-2);
}

.doc-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.doc-item {
  display: flex;
  justify-content: space-between;
  padding: var(--space-2) 0;
  border-bottom: 1px solid var(--color-border);
  font-size: var(--text-sm);
}

.status--ok {
  color: var(--color-success-600);
  font-weight: 600;
}

.status--missing {
  color: var(--color-ink-500);
}

.empty-state {
  color: var(--color-ink-500);
  font-size: var(--text-sm);
}

.manage-link {
  align-self: flex-start;
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-primary-600);
}
</style>
