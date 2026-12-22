<script setup>
defineProps({
  size: { type: Number, default: 40 },
  showWordmark: { type: Boolean, default: true },
  wordmarkColor: { type: String, default: '' },
  subtitle: { type: String, default: '' },
  subtitleColor: { type: String, default: '' },
  layout: { type: String, default: 'row' },
});
</script>

<template>
  <div class="pln-logo" :class="`layout-${layout}`">
    <img
      :src="showWordmark ? '/pln-peduli-logo.png' : '/pln-peduli-symbol.png'"
      :alt="showWordmark ? 'Logo PLN Peduli' : 'Logo PLN Peduli'"
      class="pln-peduli-image"
      :class="{ 'is-symbol': !showWordmark }"
      :style="showWordmark
        ? { height: `${size * 1.45}px` }
        : { width: `${size}px`, height: `${size}px` }"
    />
    <div
      v-if="showWordmark && subtitle"
      class="pln-subtitle"
      :style="{ color: subtitleColor || 'rgba(255,255,255,0.72)' }"
    >
      {{ subtitle }}
    </div>
  </div>
</template>

<style scoped>
.pln-logo {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.pln-logo.layout-column {
  flex-direction: column;
  align-items: flex-start;
}

.pln-peduli-image {
  display: block;
  width: auto;
  object-fit: contain;
  object-position: center;
}

.pln-peduli-image.is-symbol {
  object-fit: contain;
}

.pln-subtitle {
  max-width: 180px;
  font-family: var(--font-body, Inter, Arial, sans-serif);
  font-size: 8px;
  line-height: 1.25;
  font-weight: 600;
  letter-spacing: .02em;
}
</style>
