<script>
  let { total = 0, page = 1, limit = 20, onchange } = $props();

  let totalPages = $derived(Math.max(1, Math.ceil(total / limit)));
  let from = $derived(total === 0 ? 0 : Math.min((page - 1) * limit + 1, total));
  let to = $derived(Math.min(page * limit, total));

  function go(p) {
    if (p >= 1 && p <= totalPages) onchange?.(p);
  }

  // Page window: show 5 pages centered around current
  const pageWindow = $derived.by(() => {
    const pages = [];
    const start = Math.max(1, page - 2);
    const end = Math.min(totalPages, start + 4);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  });
</script>

{#if total > 0}
  <div class="flex items-center justify-between">
    <span class="text-xs text-gray-500">
      Showing <span class="font-medium text-gray-700">{from}–{to}</span> of <span class="font-medium text-gray-700">{total}</span>
    </span>

    <div class="flex items-center gap-1">
      <!-- Prev -->
      <button
        onclick={() => go(page - 1)}
        disabled={page === 1}
        class="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-gray-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      >
        <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M15 19l-7-7 7-7" />
        </svg>
        Prev
      </button>

      <!-- Page numbers -->
      {#each pageWindow as p}
        <button
          onclick={() => go(p)}
          class="w-7 h-7 flex items-center justify-center text-xs font-medium rounded-lg transition-colors {p === page
            ? 'bg-amber-600 text-white border border-amber-600'
            : 'border border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-gray-300'}"
        >
          {p}
        </button>
      {/each}

      <!-- Next -->
      <button
        onclick={() => go(page + 1)}
        disabled={page === totalPages}
        class="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-gray-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      >
        Next
        <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M9 5l7 7-7 7" />
        </svg>
      </button>
    </div>
  </div>
{/if}
