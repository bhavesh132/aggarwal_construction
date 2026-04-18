<script>
  import { toast } from '$lib/stores/toast.js';
  let { t } = $props();

  const config = {
    success: {
      wrap: 'bg-white border-emerald-200 shadow-emerald-100/60',
      icon: 'text-emerald-600 bg-emerald-50',
      bar:  'bg-emerald-500',
      path: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z',
    },
    error: {
      wrap: 'bg-white border-red-200 shadow-red-100/60',
      icon: 'text-red-600 bg-red-50',
      bar:  'bg-red-500',
      path: 'M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z',
    },
    warning: {
      wrap: 'bg-white border-amber-200 shadow-amber-100/60',
      icon: 'text-amber-600 bg-amber-50',
      bar:  'bg-amber-500',
      path: 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z',
    },
    info: {
      wrap: 'bg-white border-sky-200 shadow-sky-100/60',
      icon: 'text-sky-600 bg-sky-50',
      bar:  'bg-sky-500',
      path: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
    },
  };

  const c = $derived(config[t.type] || config.info);
</script>

<div
  class="pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border shadow-lg max-w-[320px] w-full {c.wrap}"
>
  <!-- Icon -->
  <div class="shrink-0 w-7 h-7 rounded-lg flex items-center justify-center {c.icon}">
    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d={c.path} />
    </svg>
  </div>

  <!-- Message -->
  <p class="text-[13px] font-medium text-gray-800 flex-1 leading-snug pt-0.5">{t.message}</p>

  <!-- Dismiss -->
  <button
    onclick={() => toast.remove(t.id)}
    class="shrink-0 w-5 h-5 flex items-center justify-center text-gray-300 hover:text-gray-500 transition-colors mt-0.5"
    aria-label="Dismiss"
  >
    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M6 18L18 6M6 6l12 12" />
    </svg>
  </button>
</div>
