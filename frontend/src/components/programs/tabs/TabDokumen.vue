<script setup>
import { computed } from 'vue';

const props = defineProps({
  program: { type: Object, required: true },
  isAdmin: { type: Boolean, default: false },
});

const documents = computed(() =>
  Array.isArray(props.program?.documents)
    ? props.program.documents.filter(Boolean)
    : [],
);

const grouped = computed(() => {
  const groups = {};
  documents.value.forEach((doc) => {
    const kategori = String(doc.documentType?.kategori || 'LAINNYA');
    if (!Object.prototype.hasOwnProperty.call(groups, kategori)) {
      groups[kategori] = [];
    }
    groups[kategori].push(doc);
  });
  return groups;
});

function getItemCount(doc) {
  if (Array.isArray(doc?.items) && doc.items.length > 0) {
    return doc.items.length;
  }
  return doc?.status === 'TERSEDIA' ? 1 : 0;
}

const totalTersedia = computed(
  () => documents.value.filter((d) => d.status === 'TERSEDIA').length,
);
const totalDokumen = computed(() => documents.value.length);
const totalLampiran = computed(() =>
  documents.value.reduce((sum, doc) => sum + getItemCount(doc), 0),
);
</script>

<template>
  <div class="tab-content">
    <div class="summary-bar">
      <span class="summary-text">
        {{ totalTersedia }} / {{ totalDokumen }} dokumen tersedia
        <span v-if="totalLampiran > totalTersedia" class="summary-sub">
          · {{ totalLampiran }} total file/link
        </span>
      </span>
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
      <h4>{{ String(kategori).replaceAll('_', ' ') }}</h4>
      <ul class="doc-list">
        <li v-for="(doc, index) in docs" :key="doc.id ?? `${kategori}-${index}`" class="doc-item">
          <span class="doc-name">{{ doc.documentType?.namaDokumen || '-' }}</span>
          <span class="doc-status-wrap">
            <span
              v-if="doc.status === 'TERSEDIA' && getItemCount(doc) > 1"
              class="item-count-badge"
            >
              {{ getItemCount(doc) }} item
            </span>
            <span class="doc-status" :class="doc.status === 'TERSEDIA' ? 'status--ok' : 'status--missing'">
              {{ doc.status === 'TERSEDIA' ? 'Tersedia' : 'Belum Ada' }}
            </span>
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

.summary-text {
  white-space: nowrap;
}

.summary-sub {
  font-weight: 500;
  color: var(--color-ink-500);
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
  align-items: flex-start;
  gap: var(--space-3);
  padding: var(--space-2) 0;
  border-bottom: 1px solid var(--color-border);
  font-size: var(--text-sm);
}

.doc-name {
  min-width: 0;
  word-break: break-word;
}

.doc-status-wrap {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  flex-shrink: 0;
}

.item-count-badge {
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--color-primary-50, #f0f9ff);
  color: var(--color-primary-700, #0d68ad);
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}

.doc-status {
  flex-shrink: 0;
  white-space: nowrap;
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

@media (max-width: 480px) {
  .summary-bar {
    flex-direction: column;
    align-items: stretch;
    gap: var(--space-2);
  }

  .summary-text {
    white-space: normal;
  }
}
</style>
