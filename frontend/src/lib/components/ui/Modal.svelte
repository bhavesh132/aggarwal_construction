<script>
  let {
    open = $bindable(false),
    title = '',
    description = '',
    size = 'md',
    children,
    footer,
  } = $props();

  const widths = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };

  function close() { open = false; }
  function onBackdrop(e) { if (e.target === e.currentTarget) close(); }

  function onKeydown(e) { if (e.key === 'Escape') close(); }
</script>

<svelte:window onkeydown={onKeydown} />

{#if open}
  <!-- Backdrop -->
  <div
    class="fixed inset-0 z-50 flex items-center justify-center p-4"
    onclick={onBackdrop}
    onkeydown={(e) => e.key === 'Escape' && close()}
    role="dialog"
    aria-modal="true"
    aria-labelledby="modal-title"
  >
    <!-- Overlay -->
    <div class="absolute inset-0 bg-gray-900/50 backdrop-blur-[2px]"></div>

    <!-- Panel -->
    <div class="relative bg-white rounded-xl shadow-2xl w-full {widths[size] || widths.md} flex flex-col max-h-[88vh] border border-gray-100">

      <!-- Header -->
      <div class="flex items-start justify-between px-5 py-4 border-b border-gray-100 shrink-0">
        <div class="min-w-0 pr-4">
          <h3 id="modal-title" class="text-[15px] font-semibold text-gray-900 leading-snug">{title}</h3>
          {#if description}
            <p class="text-xs text-gray-500 mt-0.5">{description}</p>
          {/if}
        </div>
        <button
          onclick={close}
          class="shrink-0 w-7 h-7 flex items-center justify-center rounded-md text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          aria-label="Close"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <!-- Body -->
      <div class="px-5 py-4 overflow-y-auto flex-1">
        {@render children?.()}
      </div>

      <!-- Footer -->
      {#if footer}
        <div class="px-5 py-3.5 border-t border-gray-100 flex items-center justify-end gap-2 shrink-0 bg-gray-50/50 rounded-b-xl">
          {@render footer?.()}
        </div>
      {/if}
    </div>
  </div>
{/if}
