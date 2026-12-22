<script setup>
defineProps({
  show: { type: Boolean, default: false },
  title: { type: String, default: 'Konfirmasi' },
  message: { type: String, required: true },
  confirmLabel: { type: String, default: 'Ya, Lanjutkan' },
  cancelLabel: { type: String, default: 'Batal' },
  danger: { type: Boolean, default: false },
});

const emit = defineEmits(['confirm', 'cancel']);
</script>

<template>
  <Teleport to="body">
    <div
      v-if="show"
      class="overlay"
      @click.self="emit('cancel')"
    >
      <div
        class="dialog"
        role="alertdialog"
        aria-modal="true"
      >
        <h3>{{ title }}</h3>

        <p>{{ message }}</p>

        <div class="dialog-actions">
          <button
            type="button"
            class="btn-secondary"
            @click="emit('cancel')"
          >
            {{ cancelLabel }}
          </button>

          <button
            type="button"
            class="btn-primary"
            :class="{ 'btn-danger': danger }"
            @click="emit('confirm')"
          >
            {{ confirmLabel }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>

.overlay {
  position: fixed;

  inset: 0;

  width: 100%;
  height: 100%;

  display: flex;

  align-items: center;
  justify-content: center;

  padding: 20px;

  box-sizing: border-box;

  background: rgba(10, 37, 64, 0.52);

  backdrop-filter: blur(7px);
  -webkit-backdrop-filter: blur(7px);

  z-index: 120000;

  animation: overlayIn 0.18s ease-out;
}

.dialog {
  position: relative;

  z-index: 120001;

  width: 100%;

  max-width: 400px;

  box-sizing: border-box;

  padding: var(--space-6);

  background: var(--color-surface);

  border-radius: var(--radius-lg);

  box-shadow:
    0 20px 60px rgba(0, 0, 0, 0.22);

  animation: dialogIn 0.2s ease-out;
}

.dialog h3 {
  margin: 0;

  color: var(--color-ink-900);

  font-size: var(--text-lg);

  font-weight: 700;

  line-height: 1.35;
}

.dialog p {
  color: var(--color-ink-700);

  font-size: var(--text-sm);

  margin:
    var(--space-3)
    0
    0;

  line-height: 1.5;
}

.dialog-actions {
  margin-top: var(--space-5);

  display: flex;

  justify-content: flex-end;

  gap: var(--space-3);
}

.btn-secondary {
  padding:
    var(--space-2)
    var(--space-4);

  border:
    1px solid
    var(--color-border);

  background:
    var(--color-surface);

  color:
    var(--color-ink-700);

  border-radius:
    var(--radius-sm);

  font-size:
    var(--text-sm);

  font-weight: 500;

  cursor: pointer;

  transition:
    background 0.18s ease,
    border-color 0.18s ease,
    transform 0.18s ease;
}

.btn-secondary:hover {
  background:
    var(--color-surface-muted);

  border-color:
    var(--color-ink-300);
}

.btn-secondary:active {
  transform: translateY(1px);
}

.btn-primary {
  padding:
    var(--space-2)
    var(--space-4);

  border: none;

  background:
    var(--color-primary-600);

  color: white;

  border-radius:
    var(--radius-sm);

  font-size:
    var(--text-sm);

  font-weight: 600;

  cursor: pointer;

  transition:
    background 0.18s ease,
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

.btn-primary:hover {
  background:
    var(--color-primary-700);

  transform:
    translateY(-1px);

  box-shadow:
    0 5px 15px
    rgba(0, 0, 0, 0.12);
}

.btn-primary:active {
  transform:
    translateY(0);
}

.btn-danger {
  background:
    var(--color-danger-600);
}

.btn-danger:hover {
  background:
    var(--color-danger-600);
}

@keyframes overlayIn {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}

@keyframes dialogIn {
  from {
    opacity: 0;

    transform:
      translateY(8px)
      scale(0.98);
  }

  to {
    opacity: 1;

    transform:
      translateY(0)
      scale(1);
  }
}

@media (max-width: 500px) {

  .overlay {
    padding: 16px;
  }

  .dialog {
    max-width: 100%;

    padding: var(--space-5);
  }

  .dialog-actions {
    gap: 8px;
  }

  .btn-secondary,
  .btn-primary {
    padding:
      var(--space-2)
      var(--space-3);
  }

}
</style>