<script>
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import { formatDate } from '$lib/utils/format.js';
  import Badge from '$lib/components/ui/Badge.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import EmptyState from '$lib/components/ui/EmptyState.svelte';
  import Pagination from '$lib/components/ui/Pagination.svelte';

  const CATEGORY_OPTIONS = [
    { value: 'cement', label: 'Cement' },
    { value: 'steel', label: 'Steel' },
    { value: 'aggregate', label: 'Aggregate' },
    { value: 'bricks', label: 'Bricks' },
    { value: 'sand', label: 'Sand' },
    { value: 'timber', label: 'Timber' },
    { value: 'pipes', label: 'Pipes' },
    { value: 'electrical', label: 'Electrical' },
    { value: 'plumbing', label: 'Plumbing' },
    { value: 'paint', label: 'Paint' },
    { value: 'hardware', label: 'Hardware' },
    { value: 'safety', label: 'Safety' },
    { value: 'consumable', label: 'Consumable' },
    { value: 'others', label: 'Others' },
  ];

  let items = $state([]);
  let total = $state(0);
  let page = $state(1);
  let loading = $state(true);
  let search = $state('');
  let category = $state('');
  let lowStockOnly = $state(false);
  let searchTimeout;

  const LIMIT = 20;

  function formatCurrency(val) {
    if (val == null) return '—';
    return '₹' + Number(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function isLowStock(item) {
    return Number(item.reorder_level) > 0 && Number(item.current_stock) <= Number(item.reorder_level);
  }

  async function load() {
    loading = true;
    try {
      const params = { page, limit: LIMIT };
      if (search) params.search = search;
      if (category) params.category = category;
      if (lowStockOnly) params.low_stock = true;
      const res = await api.get('/stock', { params });
      items = res.data;
      total = res.pagination.total;
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to load stock items');
    } finally {
      loading = false;
    }
  }

  onMount(load);

  function onSearchInput() {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => { page = 1; load(); }, 400);
  }

  function onFilterChange() { page = 1; load(); }
  function onPageChange(p) { page = p; load(); }
</script>

<div class="space-y-4">
  <div class="flex items-center justify-between">
    <div>
      <h2 class="text-xl font-bold text-gray-900">Stock Inventory</h2>
      <p class="text-sm text-gray-500 mt-0.5">{total} item{total !== 1 ? 's' : ''} total</p>
    </div>
    <div class="flex gap-2">
      <a
        href="/stock/transactions"
        class="inline-flex items-center gap-2 px-4 py-2 border border-amber-600 text-amber-600 hover:bg-amber-50 text-sm font-medium rounded-lg transition-colors"
      >
        Ledger
      </a>
      <a
        href="/stock/new"
        class="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-lg transition-colors"
      >
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
        </svg>
        Add Item
      </a>
    </div>
  </div>

  <div class="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap gap-3 items-center">
    <input
      type="search"
      placeholder="Search name, item code..."
      bind:value={search}
      oninput={onSearchInput}
      class="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 w-64"
    />
    <select
      bind:value={category}
      onchange={onFilterChange}
      class="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
    >
      <option value="">All Categories</option>
      {#each CATEGORY_OPTIONS as opt}
        <option value={opt.value}>{opt.label}</option>
      {/each}
    </select>
    <label class="flex items-center gap-2 text-sm text-gray-700 cursor-pointer select-none">
      <input
        type="checkbox"
        bind:checked={lowStockOnly}
        onchange={onFilterChange}
        class="rounded border-gray-300 text-amber-600 focus:ring-amber-500"
      />
      Low Stock Only
    </label>
  </div>

  <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
    {#if loading}
      <div class="flex justify-center py-16"><Spinner /></div>
    {:else if items.length === 0}
      <EmptyState
        message="No stock items found"
        description="Add your first stock item to start tracking inventory"
        actionLabel="Add Item"
        onaction={() => goto('/stock/new')}
      />
    {:else}
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-gray-100 bg-gray-50">
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Item Code</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Name</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Category</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Unit</th>
              <th class="text-right px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Current Stock</th>
              <th class="text-right px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Reorder Level</th>
              <th class="text-right px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Unit Cost</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Status</th>
            </tr>
          </thead>
          <tbody>
            {#each items as item (item.id)}
              <tr
                class="border-b border-gray-50 hover:bg-amber-50 cursor-pointer transition-colors"
                onclick={() => goto(`/stock/${item.id}`)}
              >
                <td class="px-4 py-3 font-mono text-xs text-gray-500">{item.item_code}</td>
                <td class="px-4 py-3 font-medium text-gray-900">{item.name}</td>
                <td class="px-4 py-3">
                  <Badge variant="neutral" value={item.category} />
                </td>
                <td class="px-4 py-3 text-gray-600">{item.unit}</td>
                <td class="px-4 py-3 text-right">
                  {#if isLowStock(item)}
                    <span class="text-red-600 font-medium flex items-center justify-end gap-1">
                      <svg class="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
                        <path fill-rule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clip-rule="evenodd" />
                      </svg>
                      {item.current_stock}
                    </span>
                  {:else}
                    <span class="text-gray-900">{item.current_stock}</span>
                  {/if}
                </td>
                <td class="px-4 py-3 text-right text-gray-600">{item.reorder_level || '—'}</td>
                <td class="px-4 py-3 text-right text-gray-900">{formatCurrency(item.unit_cost)}</td>
                <td class="px-4 py-3">
                  <Badge variant={item.is_active ? 'success' : 'neutral'} value={item.is_active ? 'Active' : 'Inactive'} />
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <div class="px-4 py-3 border-t border-gray-100">
        <Pagination {total} {page} limit={LIMIT} onchange={onPageChange} />
      </div>
    {/if}
  </div>
</div>
