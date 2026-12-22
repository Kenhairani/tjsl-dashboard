<script setup>
import { computed } from 'vue';

const props = defineProps({
  page: { type: Number, required: true },
  totalPages: { type: Number, required: true },
  total: { type: Number, required: true },
});

const emit = defineEmits(['change']);

const canPrev = computed(() => props.page > 1);
const canNext = computed(() => props.page < props.totalPages);
</script>

<template>
  <div class="pagination" v-if="total > 0">
    <span class="pagination-info">
      Halaman {{ page }} dari {{ totalPages }} — {{ total }} data total
    </span>
    <div class="pagination-controls">
      <button :disabled="!canPrev" @click="emit('change', page - 1)">Sebelumnya</button>
      <button :disabled="!canNext" @click="emit('change', page + 1)">Berikutnya</button>
    </div>
  </div>
</template>

<style scoped>
.pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-4) 0;
  flex-wrap: wrap;
  gap: var(--space-3);
}

.pagination-info {
  font-size: var(--text-sm);
  color: var(--color-ink-500);
}

.pagination-controls {
  display: flex;
  gap: var(--space-2);
}

.pagination-controls button {
  padding: var(--space-2) var(--space-4);
  border: 1.5px solid var(--color-border);
  background: var(--color-surface);
  border-radius: var(--radius-md);
  font-size: var(--text-sm);
  color: var(--color-ink-700);
}

.pagination-controls button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.pagination-controls button:hover:not(:disabled) {
  border-color: var(--color-primary-500);
  color: var(--color-primary-700);
  background: var(--color-primary-100);
}
</style>
