<script setup>
import { ref, reactive, onMounted } from 'vue';
import { useToast } from '../composables/useToast';
import auditLogService from '../services/auditLog.service';
import Pagination from '../components/common/Pagination.vue';

const toast = useToast();
const logs = ref([]);
const isLoading = ref(true);
const meta = reactive({ page: 1, limit: 20, total: 0, totalPages: 1 });

const actionLabel = {
  CREATE: 'Membuat',
  UPDATE: 'Mengubah',
  DELETE: 'Menghapus',
  UPLOAD: 'Upload File',
  UPLOAD_LINK: 'Upload Link',
};

function formatDateTime(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getActionClass(action) {
  const normalized = String(action || '').trim().toLowerCase();
  return normalized ? `action--${normalized}` : '';
}

async function loadLogs() {
  isLoading.value = true;
  try {
    const response = await auditLogService.getAuditLogs({ page: meta.page, limit: meta.limit });
    logs.value = response.data.data || [];
    Object.assign(meta, response.data.meta || {});
  } catch (err) {
    toast.error('Gagal memuat audit log');
  } finally {
    isLoading.value = false;
  }
}

function handlePageChange(newPage) {
  meta.page = newPage;
  loadLogs();
}

onMounted(loadLogs);
</script>

<template>
  <div class="page">
    <header class="page-header">
      <h1>Audit Log</h1>
      <p class="page-subtitle">Riwayat aktivitas penting yang tercatat di sistem.</p>
    </header>

    <div class="log-card">
      <p v-if="isLoading" class="state-text">Memuat audit log...</p>
      <p v-else-if="logs.length === 0" class="state-text">Belum ada aktivitas yang tercatat.</p>

      <div v-else class="log-list">
        <div v-for="log in logs" :key="log.id" class="log-row">
          <div class="log-main">
            <span class="log-action" :class="getActionClass(log.action)">
              {{ actionLabel[log.action] || log.action || 'Aktivitas' }}
            </span>
            <span class="log-entity">{{ log.entity || '-' }}</span>
            <span class="log-detail">{{ log.detail || '-' }}</span>
          </div>
          <div class="log-meta">
            <span>{{ log.user?.name || 'Sistem' }}</span>
            <span>{{ formatDateTime(log.createdAt) }}</span>
          </div>
        </div>
      </div>

      <Pagination :page="meta.page" :total-pages="meta.totalPages" :total="meta.total" @change="handlePageChange" />
    </div>
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.page-header h1 {
  font-size: var(--text-2xl);
}

.page-subtitle {
  margin: var(--space-1) 0 0;
  color: var(--color-ink-500);
  font-size: var(--text-sm);
}

.log-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: var(--space-5);
}

.state-text {
  color: var(--color-ink-500);
  text-align: center;
  padding: var(--space-6);
}

.log-list {
  display: flex;
  flex-direction: column;
}

.log-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--space-4);
  padding: var(--space-3) 0;
  border-bottom: 1px solid var(--color-border);
  flex-wrap: wrap;
}

.log-row:last-child {
  border-bottom: none;
}

.log-main {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex-wrap: wrap;
  min-width: 0;
  flex: 1;
}

.log-action {
  font-size: var(--text-xs);
  font-weight: 600;
  padding: var(--space-1) var(--space-2);
  border-radius: 999px;
  background: var(--color-primary-100);
  color: var(--color-primary-700);
  white-space: nowrap;
}

.action--delete {
  background: var(--color-danger-100);
  color: var(--color-danger-600);
}

.action--create {
  background: var(--color-success-100);
  color: var(--color-success-600);
}

.log-entity {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-ink-700);
}

.log-detail {
  font-size: var(--text-sm);
  color: var(--color-ink-500);
  word-break: break-word;
}

.log-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: var(--space-1);
  font-size: var(--text-xs);
  color: var(--color-ink-500);
  white-space: nowrap;
}

@media (max-width: 640px) {
  .log-card {
    padding: var(--space-4);
  }

  .log-row {
    flex-direction: column;
    gap: var(--space-2);
  }

  .log-main {
    width: 100%;
  }

  .log-meta {
    width: 100%;
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-2);
    flex-wrap: wrap;
  }
}
</style>
