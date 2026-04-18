<script>
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import { formatDate, formatCurrency, formatStatus, statusVariant } from '$lib/utils/format.js';
  import Badge from '$lib/components/ui/Badge.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import EmptyState from '$lib/components/ui/EmptyState.svelte';
  import Pagination from '$lib/components/ui/Pagination.svelte';

  const STATUS_OPTIONS = [
    { value: 'draft', label: 'Draft' },
    { value: 'submitted', label: 'Submitted' },
    { value: 'approved', label: 'Approved' },
    { value: 'partially_paid', label: 'Partly Paid' },
    { value: 'paid', label: 'Paid' },
    { value: 'overdue', label: 'Overdue' },
    { value: 'disputed', label: 'Disputed' },
    { value: 'cancelled', label: 'Cancelled' },
  ];

  let invoices = $state([]);
  let total = $state(0);
  let page = $state(1);
  let loading = $state(true);
  let search = $state('');
  let status = $state('');
  let overdueOnly = $state(false);
  let searchTimeout;

  const LIMIT = 20;

  async function load() {
    loading = true;
    try {
      const params = { page, limit: LIMIT };
      if (search) params.search = search;
      if (status) params.status = status;
      if (overdueOnly) params.overdue = true;
      const res = await api.get('/invoices', { params });
      invoices = res.data;
      total = res.pagination.total;
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to load invoices');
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
      <h2 class="text-xl font-bold text-gray-900">Invoices</h2>
      <p class="text-sm text-gray-500 mt-0.5">{total} invoice{total !== 1 ? 's' : ''} total</p>
    </div>
    <a
      href="/invoices/new"
      class="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-lg transition-colors"
    >
      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
      </svg>
      New Invoice
    </a>
  </div>

  <div class="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap gap-3 items-center">
    <input
      type="search"
      placeholder="Search invoice #, client..."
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
    <label class="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
      <input type="checkbox" bind:checked={overdueOnly} onchange={onFilterChange} class="rounded" />
      Overdue only
    </label>
  </div>

  <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
    {#if loading}
      <div class="flex justify-center py-16"><Spinner /></div>
    {:else if invoices.length === 0}
      <EmptyState
        message="No invoices found"
        description="Create your first invoice to start billing clients"
        actionLabel="New Invoice"
        onaction={() => goto('/invoices/new')}
      />
    {:else}
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-gray-100 bg-gray-50">
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Invoice #</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">RB #</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Client</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Date</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Due</th>
              <th class="text-right px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Gross</th>
              <th class="text-right px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Net Payable</th>
              <th class="text-right px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Received</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Status</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Tender/WO</th>
            </tr>
          </thead>
          <tbody>
            {#each invoices as inv (inv.id)}
              <tr
                class="border-b border-gray-50 hover:bg-amber-50 cursor-pointer transition-colors"
                onclick={() => goto(`/invoices/${inv.id}`)}
              >
                <td class="px-4 py-3 font-mono text-xs text-gray-500">{inv.invoice_number}</td>
                <td class="px-4 py-3 text-gray-500 text-xs">{inv.running_bill_number || '—'}</td>
                <td class="px-4 py-3 font-medium text-gray-900 max-w-[160px] truncate">{inv.client_name}</td>
                <td class="px-4 py-3 text-gray-600 text-xs">{formatDate(inv.invoice_date)}</td>
                <td class="px-4 py-3 text-xs {inv.due_date && new Date(inv.due_date) < new Date() && inv.status !== 'paid' ? 'text-red-500 font-medium' : 'text-gray-500'}">{formatDate(inv.due_date)}</td>
                <td class="px-4 py-3 text-right text-gray-700">{formatCurrency(inv.gross_amount)}</td>
                <td class="px-4 py-3 text-right font-medium text-gray-900">{formatCurrency(inv.net_payable)}</td>
                <td class="px-4 py-3 text-right text-gray-600">{formatCurrency(inv.amount_received)}</td>
                <td class="px-4 py-3">
                  <Badge variant={statusVariant(inv.status)} value={formatStatus(inv.status)} />
                </td>
                <td class="px-4 py-3 font-mono text-xs text-gray-400">
                  {inv.tender_ref || inv.wo_number || '—'}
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
