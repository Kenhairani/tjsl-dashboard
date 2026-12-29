<script setup>
import { formatNumber } from '../../../utils/format';

defineProps({
  program: { type: Object, required: true },
  isAdmin: { type: Boolean, default: false },
});
</script>

<template>
  <div class="tab-content">
    <div class="info-grid">
      <div class="info-item">
        <span class="info-label">Tahun</span>
        <span class="info-value">{{ program.tahun || '-' }}</span>
      </div>
      <div class="info-item">
        <span class="info-label">No Surat</span>
        <span class="info-value">{{ program.noSurat || '-' }}</span>
      </div>
      <div class="info-item">
        <span class="info-label">Jenis Program</span>
        <span class="info-value">{{ program.jenisProgram || '-' }}</span>
      </div>
      <div class="info-item info-item--full">
        <span class="info-label">Judul Program</span>
        <span class="info-value">{{ program.judulProgram || '-' }}</span>
      </div>
      <div class="info-item">
        <span class="info-label">Unit Pelaksana</span>
        <span class="info-value">{{ program.unitPelaksana || '-' }}</span>
      </div>
      <div class="info-item">
        <span class="info-label">Lembaga Pemohon</span>
        <span class="info-value">{{ program.lembagaPemohon || '-' }}</span>
      </div>
      <div class="info-item">
        <span class="info-label">Pilar Pembangunan</span>
        <span class="info-value">{{ program.pilarPembangunan || '-' }}</span>
      </div>
      <div class="info-item">
        <span class="info-label">Kegiatan Utama</span>
        <span class="info-value">{{ program.kegiatanUtama || '-' }}</span>
      </div>
      <div class="info-item">
        <span class="info-label">Sub Kegiatan Utama</span>
        <span class="info-value">{{ program.subKegiatanUtama || '-' }}</span>
      </div>
      <div class="info-item">
        <span class="info-label">Satuan Ukur</span>
        <span class="info-value">{{ program.satuanUkur || '-' }}</span>
      </div>
      <div class="info-item">
        <span class="info-label">Jumlah Output</span>
        <span class="info-value">{{ formatNumber(program.jumlahOutput) }}</span>
      </div>
      <div class="info-item">
        <span class="info-label">Bulan Realisasi</span>
        <span class="info-value">{{ program.bulanRealisasi || '-' }}</span>
      </div>
      <div class="info-item">
        <span class="info-label">PM Laki-laki</span>
        <span class="info-value">{{ formatNumber(program.pmLakiLaki) }}</span>
      </div>
      <div class="info-item">
        <span class="info-label">PM Perempuan</span>
        <span class="info-value">{{ formatNumber(program.pmPerempuan) }}</span>
      </div>
    </div>

    <router-link v-if="isAdmin" :to="`/programs/${program.id}/edit`" class="edit-link">
      Edit Identitas Program →
    </router-link>
  </div>
</template>

<style scoped>
.tab-content {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: var(--space-4);
}

.info-item {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
}

.info-item--full {
  grid-column: 1 / -1;
}

.info-label {
  font-size: var(--text-xs);
  color: var(--color-ink-500);
  text-transform: uppercase;
  letter-spacing: 0.03em;
  font-weight: 600;
}

.info-value {
  font-size: var(--text-base);
  color: var(--color-ink-900);
  word-break: break-word;
}

.edit-link {
  align-self: flex-start;
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-primary-600);
}
</style>
