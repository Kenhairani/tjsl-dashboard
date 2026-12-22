<script setup>
</script>
<template>
  <div class="not-found">
    <h1>404</h1>
    <p>Halaman yang Anda cari tidak ditemukan.</p>
    <router-link to="/dashboard">Kembali ke Dashboard</router-link>
  </div>
</template>
<style scoped>
.not-found {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
}
</style>
