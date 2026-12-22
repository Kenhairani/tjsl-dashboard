<script setup>
import { computed } from 'vue';

const props = defineProps({
  status: { type: String, required: true },
});

const isLengkap = computed(() => props.status === 'LENGKAP');
</script>

<template>
  <span class="status-badge" :class="isLengkap ? 'badge--success' : 'badge--danger'">
    <span class="dot" aria-hidden="true"></span>
    {{ status }}
  </span>
</template>

<style scoped>
.status-badge {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-1) var(--space-3);
  border-radius: 999px;
  font-size: var(--text-xs);
  font-weight: 600;
  white-space: nowrap;
}

.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.badge--success {
  background: var(--color-success-100);
  color: var(--color-success-600);
}

.badge--success .dot {
  background: var(--color-success-600);
}

.badge--danger {
  background: var(--color-danger-100);
  color: var(--color-danger-600);
}

.badge--danger .dot {
  background: var(--color-danger-600);
}
</style>
