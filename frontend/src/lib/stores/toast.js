import { writable } from 'svelte/store';

const { subscribe, update } = writable([]);

let nextId = 0;

export const toasts = { subscribe };

export const toast = {
  add(opts) {
    const id = ++nextId;
    const t = { id, type: 'info', duration: 4000, ...opts };
    update((list) => [...list, t]);
    if (t.duration > 0) {
      setTimeout(() => toast.remove(id), t.duration);
    }
    return id;
  },
  remove(id) {
    update((list) => list.filter((t) => t.id !== id));
  },
  success: (message) => toast.add({ type: 'success', message }),
  error: (message) => toast.add({ type: 'error', message, duration: 6000 }),
  info: (message) => toast.add({ type: 'info', message }),
  warning: (message) => toast.add({ type: 'warning', message })
};
