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

async function loadProgram() {
  isLoading.value = true;
  loadError.value = '';
  try {
    const response = await programService.getProgramById(route.params.id);
    program.value = response.data.data;
  } catch (err) {
    loadError.value = err.response?.status === 404
      ? 'Program tidak ditemukan'
      : 'Gagal memuat data program';
  } finally {
    isLoading.value = false;
  }
}

async function handleSubmit(payload) {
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
    <p v-else-if="loadError" class="state-text state-text--error">{{ loadError }}</p>

    <ProgramForm
      v-else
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
}
</style>
