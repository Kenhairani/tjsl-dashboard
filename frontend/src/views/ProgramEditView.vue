<script setup>
import { ref, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useToast } from '../composables/useToast';
import programService from '../services/program.service';
import ProgramForm from '../components/programs/ProgramForm.vue';

const route = useRoute();
const router = useRouter();
const toast = useToast();

const isLoading = ref(true);
const isSubmitting = ref(false);
const program = ref(null);
const loadError = ref('');
const isNotFound = ref(false);

async function loadProgram() {
  isLoading.value = true;
  loadError.value = '';
  isNotFound.value = false;
  try {
    const response = await programService.getProgramById(route.params.id);
    program.value = response.data?.data || null;
    if (!program.value) {
      loadError.value = 'Program tidak ditemukan';
      isNotFound.value = true;
    }
  } catch (err) {
    isNotFound.value = err.response?.status === 404;
    loadError.value = isNotFound.value
      ? 'Program tidak ditemukan'
      : 'Gagal memuat data program';
  } finally {
    isLoading.value = false;
  }
}

async function handleSubmit(payload) {
  if (isSubmitting.value) return;
  isSubmitting.value = true;
  try {
    await programService.updateProgram(route.params.id, payload);
    toast.success('Program berhasil diperbarui');
    router.push({ name: 'programs.detail', params: { id: route.params.id } });
  } catch (err) {
    toast.error(err.response?.data?.message || 'Gagal memperbarui program');
  } finally {
    isSubmitting.value = false;
  }
}

onMounted(loadProgram);
</script>

<template>
  <div class="page">
    <header class="page-header">
      <div>
        <router-link :to="`/programs/${route.params.id}`" class="breadcrumb">← Kembali ke Detail Program</router-link>
        <h1>Edit Program TJSL</h1>
      </div>
    </header>

    <p v-if="isLoading" class="state-text">Memuat data program...</p>

    <div v-else-if="loadError" class="error-box">
      <p class="state-text state-text--error">{{ loadError }}</p>
      <button
        v-if="!isNotFound"
        type="button"
        class="btn-retry"
        @click="loadProgram"
      >
        Coba Lagi
      </button>
    </div>

    <ProgramForm
      v-else-if="program"
      :initial-data="program"
      :is-submitting="isSubmitting"
      submit-label="Simpan Perubahan"
      @submit="handleSubmit"
    />
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  max-width: 900px;
}

.breadcrumb {
  font-size: var(--text-sm);
  color: var(--color-primary-600);
  font-weight: 500;
}

.page-header h1 {
  margin-top: var(--space-2);
  font-size: var(--text-2xl);
}

.state-text {
  color: var(--color-ink-500);
  padding: var(--space-5);
}

.state-text--error {
  color: var(--color-danger-600);
  padding: 0;
  margin: 0;
}

.error-box {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-3);
  padding: var(--space-5);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

.btn-retry {
  padding: 8px 16px;
  border: 0;
  border-radius: var(--radius-sm);
  background: var(--color-primary-600);
  color: #fff;
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}

.btn-retry:hover {
  filter: brightness(0.95);
}
</style>
