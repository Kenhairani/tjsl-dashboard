<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useToast } from '../composables/useToast';
import programService from '../services/program.service';
import ProgramForm from '../components/programs/ProgramForm.vue';

const router = useRouter();
const toast = useToast();

const isSubmitting = ref(false);

async function handleSubmit(payload) {
  if (isSubmitting.value) return;
  isSubmitting.value = true;
  try {
    const response = await programService.createProgram(payload);
    const created = response.data.data;
    toast.success('Program baru berhasil ditambahkan');
    router.push({ name: 'programs.detail', params: { id: created.id } });
  } catch (err) {
    const message = err.response?.data?.message || 'Gagal menambahkan program';
    toast.error(message);
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <div class="page">
    <header class="page-header">
      <div>
        <router-link to="/programs" class="breadcrumb">← Kembali ke Program TJSL</router-link>
        <h1>Tambah Program TJSL</h1>
      </div>
    </header>

    <ProgramForm
      :is-submitting="isSubmitting"
      submit-label="Simpan Program"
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
</style>
