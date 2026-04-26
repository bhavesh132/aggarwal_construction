<script>
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import { formatDate } from '$lib/utils/format.js';
  import Badge from '$lib/components/ui/Badge.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import Pagination from '$lib/components/ui/Pagination.svelte';

  const TRANSACTION_TYPES = [
    'receipt', 'issue', 'transfer_out', 'transfer_in', 'adjustment', 'return', 'write_off',
  ];

  let transactions = $state([]);
  let total = $state(0);
  let page = $state(1);
  let loading = $state(true);
  let search = $state('');
  let txType = $state('');
  let fromDate = $state('');
  let toDate = $state('');
  let searchTimeout;

  const LIMIT = 30;

  function txBadgeVariant(type) {
    return ['receipt', 'transfer_in', 'return', 'adjustment'].includes(type) ? 'success' : 'danger';
  }

  function formatCurrency(val) {
    if (val == null) return '—';
    return '₹' + Number(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  async function load() {
    loading = true;
    try {
      const params = { page, limit: LIMIT };
      if (txType) params.transaction_type = txType;
      if (fromDate) params.from = fromDate;
      if (toDate) params.to = toDate;
      const res = await api.get('/stock/transactions', { params });
      transactions = res.data;
      total = res.pagination.total;
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to load transactions');
    } finally {
      loading = false;
    }
  }

  onMount(load);

  function onFilterChange() { page = 1; load(); }
  function onPageChange(p) { page = p; load(); }
</script>

<div class="space-y-4">
  <div class="flex items-center gap-3">
    <button onclick={() => goto('/stock')} class="text-gray-400 hover:text-gray-600 transition-colors">
      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
      </svg>
    </button>
    <div>
      <h2 class="text-xl font-bold text-gray-900">Stock Transactions</h2>
      <p class="text-sm text-gray-500 mt-0.5">{total} transaction{total !== 1 ? 's' : ''} total</p>
    </div>
  </div>

  <div class="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap gap-3 items-center">
    <select
      bind:value={txType}
      onchange={onFilterChange}
      class="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
    >
      <option value="">All Types</option>
      {#each TRANSACTION_TYPES as t}
        <option value={t}>{t}</option>
      {/each}
    </select>
    <div class="flex items-center gap-2">
      <label class="text-sm text-gray-600">From</label>
      <input type="date" bind:value={fromDate} onchange={onFilterChange}
        class="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500" />
    </div>
    <div class="flex items-center gap-2">
      <label class="text-sm text-gray-600">To</label>
      <input type="date" bind:value={toDate} onchange={onFilterChange}
        class="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500" />
    </div>
  </div>

  <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
    {#if loading}
      <div class="flex justify-center py-16"><Spinner /></div>
    {:else if transactions.length === 0}
      <div class="text-center py-16 text-gray-500 text-sm">No transactions found</div>
    {:else}
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-gray-100 bg-gray-50">
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Date</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Item</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Type</th>
              <th class="text-right px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Quantity</th>
              <th class="text-right px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Unit Cost</th>
              <th class="text-right px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Value</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Reference</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Created By</th>
            </tr>
          </thead>
          <tbody>
            {#each transactions as tx (tx.id)}
              <tr
                class="border-b border-gray-50 hover:bg-amber-50 cursor-pointer transition-colors"
                onclick={() => goto(`/stock/${tx.stock_item_id}`)}
              >
                <td class="px-4 py-3 text-gray-600">{formatDate(tx.transaction_date)}</td>
                <td class="px-4 py-3">
                  <div class="font-medium text-gray-900">{tx.item_name || '—'}</div>
                  <div class="font-mono text-xs text-gray-400">{tx.item_code || ''}</div>
                </td>
                <td class="px-4 py-3">
                  <Badge variant={txBadgeVariant(tx.transaction_type)} value={tx.transaction_type} />
                </td>
                <td class="px-4 py-3 text-right font-medium text-gray-900">{tx.quantity}</td>
                <td class="px-4 py-3 text-right text-gray-600">{formatCurrency(tx.unit_cost)}</td>
                <td class="px-4 py-3 text-right text-gray-900">{formatCurrency(tx.total_value)}</td>
                <td class="px-4 py-3 font-mono text-xs text-gray-500">{tx.reference_number || '—'}</td>
                <td class="px-4 py-3 text-gray-500">{tx.created_by_name || '—'}</td>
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
