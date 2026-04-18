<script>
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import { formatDate, formatCurrency, formatStatus, statusVariant, formatBillCategory } from '$lib/utils/format.js';
  import Badge from '$lib/components/ui/Badge.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import EmptyState from '$lib/components/ui/EmptyState.svelte';
  import Pagination from '$lib/components/ui/Pagination.svelte';

  const STATUS_OPTIONS = [
    { value: 'pending', label: 'Pending' },
    { value: 'approved', label: 'Approved' },
    { value: 'paid', label: 'Paid' },
    { value: 'disputed', label: 'Disputed' },
    { value: 'cancelled', label: 'Cancelled' },
  ];

  const CATEGORY_OPTIONS = [
    { value: 'material', label: 'Material' },
    { value: 'labour', label: 'Labour' },
    { value: 'equipment', label: 'Equipment' },
    { value: 'overhead', label: 'Overhead' },
    { value: 'professional_fee', label: 'Professional Fee' },
    { value: 'utility', label: 'Utility' },
    { value: 'other', label: 'Other' },
  ];

  let bills = $state([]);
  let total = $state(0);
  let page = $state(1);
  let loading = $state(true);
  let search = $state('');
  let status = $state('');
  let category = $state('');
  let searchTimeout;

  const LIMIT = 20;

  async function load() {
    loading = true;
    try {
      const params = { page, limit: LIMIT };
      if (search) params.search = search;
      if (status) params.status = status;
      if (category) params.category = category;
      const res = await api.get('/bills', { params });
      bills = res.data;
      total = res.pagination.total;
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to load bills');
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
      <h2 class="text-xl font-bold text-gray-900">Bills</h2>
      <p class="text-sm text-gray-500 mt-0.5">{total} bill{total !== 1 ? 's' : ''} total</p>
    </div>
    <a
      href="/bills/new"
      class="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-lg transition-colors"
    >
      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
      </svg>
      Add Bill
    </a>
  </div>

  <div class="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap gap-3">
    <input
      type="search"
      placeholder="Search vendor, bill number..."
      bind:value={search}
      oninput={onSearchInput}
      class="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 w-64"
    />
    <select
      bind:value={status}
      onchange={onFilterChange}
      class="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
    >
      <option value="">All Statuses</option>
      {#each STATUS_OPTIONS as opt}
        <option value={opt.value}>{opt.label}</option>
      {/each}
    </select>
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
  </div>

  <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
    {#if loading}
      <div class="flex justify-center py-16"><Spinner /></div>
    {:else if bills.length === 0}
      <EmptyState
        message="No bills found"
        description="Add your first bill to start tracking expenses"
        actionLabel="Add Bill"
        onaction={() => goto('/bills/new')}
      />
    {:else}
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-gray-100 bg-gray-50">
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Bill #</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Vendor</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Category</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Date</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Due Date</th>
              <th class="text-right px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Amount</th>
              <th class="text-right px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Total</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Status</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Tender/WO</th>
            </tr>
          </thead>
          <tbody>
            {#each bills as bill (bill.id)}
              <tr
                class="border-b border-gray-50 hover:bg-amber-50 cursor-pointer transition-colors"
                onclick={() => goto(`/bills/${bill.id}`)}
              >
                <td class="px-4 py-3 font-mono text-xs text-gray-500">{bill.bill_number}</td>
                <td class="px-4 py-3 font-medium text-gray-900 max-w-[180px] truncate">{bill.vendor_name}</td>
                <td class="px-4 py-3 text-gray-600">{formatBillCategory(bill.category)}</td>
                <td class="px-4 py-3 text-gray-600 text-xs">{formatDate(bill.bill_date)}</td>
                <td class="px-4 py-3 text-xs {bill.due_date && new Date(bill.due_date) < new Date() && bill.status !== 'paid' ? 'text-red-500 font-medium' : 'text-gray-500'}">{formatDate(bill.due_date)}</td>
                <td class="px-4 py-3 text-right text-gray-700">{formatCurrency(bill.amount)}</td>
                <td class="px-4 py-3 text-right font-medium text-gray-900">{formatCurrency(bill.total_amount)}</td>
                <td class="px-4 py-3">
                  <Badge variant={statusVariant(bill.status)} value={formatStatus(bill.status)} />
                </td>
                <td class="px-4 py-3 font-mono text-xs text-gray-400">
                  {bill.tender_ref || bill.wo_number || '—'}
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
