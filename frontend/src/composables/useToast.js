import { reactive } from 'vue';

const state = reactive({
  toasts: [],
});

let idCounter = 0;

function show(message, type = 'success', duration = 4000) {
  const id = ++idCounter;
  state.toasts.push({ id, message, type });

  setTimeout(() => {
    const index = state.toasts.findIndex((t) => t.id === id);
    if (index !== -1) state.toasts.splice(index, 1);
  }, duration);
}

export function useToast() {
  return {
    toasts: state.toasts,
    success: (msg) => show(msg, 'success'),
    error: (msg) => show(msg, 'error'),
  };
}
