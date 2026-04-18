<script>
  let { title = 'No records found', description = '', actionLabel = '', onaction, icon = 'inbox' } = $props();
</script>

<div class="flex flex-col items-center justify-center py-16 px-6 text-center">
  <div class="w-14 h-14 bg-gray-100 rounded-2xl flex items-center justify-center mb-4">
    <svg class="w-7 h-7 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      {#if icon === 'inbox'}
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
      {:else if icon === 'search'}
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      {:else if icon === 'users'}
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0" />
      {:else}
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
      {/if}
    </svg>
  </div>

  <p class="text-sm font-semibold text-gray-700">{title}</p>

  {#if description}
    <p class="text-xs text-gray-400 mt-1.5 max-w-xs leading-relaxed">{description}</p>
  {/if}

  {#if actionLabel}
    <button
      onclick={onaction}
      class="mt-5 px-4 py-2 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white text-sm font-medium rounded-lg shadow-sm shadow-amber-200 transition-colors"
    >
      {actionLabel}
    </button>
  {/if}
</div>
