<script>
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import { formatDate, formatCurrency, formatWoStatus, formatWoPriority, woStatusVariant, woPriorityVariant } from '$lib/utils/format.js';
  import Badge from '$lib/components/ui/Badge.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import EmptyState from '$lib/components/ui/EmptyState.svelte';
  import Pagination from '$lib/components/ui/Pagination.svelte';

  const STATUS_OPTIONS = [
    { value: '', label: 'All Statuses' },
    { value: 'draft', label: 'Draft' },
    { value: 'in_progress', label: 'In Progress' },
    { value: 'on_hold', label: 'On Hold' },
    { value: 'completed', label: 'Completed' },
    { value: 'cancelled', label: 'Cancelled' },
  ];

  let orders = $state([]);
  let loading = $state(true);
  let search = $state('');
  let statusFilter = $state('');
  let page = $state(1);
  let totalPages = $state(1);
  let total = $state(0);
  let searchTimeout;

  async function load() {
    loading = true;
    try {
      const params = { page, limit: 20 };
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      const res = await api.get('/work-orders', { params });
      orders = res.data;
      totalPages = res.pagination.pages;
      total = res.pagination.total;
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to load work orders');
    } finally {
      loading = false;
    }
  }

  onMount(load);

  function onSearchInput(e) {
    search = e.target.value;
    page = 1;
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(load, 350);
  }

  function onStatusChange(e) {
    statusFilter = e.target.value;
    page = 1;
    load();
  }

  function onPageChange(p) { page = p; load(); }

  function isOverdue(wo) {
    return wo.end_date && new Date(wo.end_date) < new Date() && !['completed','cancelled'].includes(wo.status);
  }
</script>

<div class="space-y-4">
  <div class="flex items-center justify-between gap-4 flex-wrap">
    <div>
      <h2 class="text-xl font-bold text-gray-900">Work Orders</h2>
      <p class="text-sm text-gray-500">{total} work order{total !== 1 ? 's' : ''}</p>
    </div>
    <Button onclick={() => goto('/work-orders/new')}>+ New Work Order</Button>
  </div>

  <div class="flex gap-3 flex-wrap">
    <input
      type="search"
      value={search}
      oninput={onSearchInput}
      placeholder="Search by number, title, reference…"
      class="flex-1 min-w-60 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
    />
    <select
      value={statusFilter}
      onchange={onStatusChange}
      class="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
    >
      {#each STATUS_OPTIONS as opt}
        <option value={opt.value}>{opt.label}</option>
      {/each}
    </select>
  </div>

  {#if loading}
    <div class="flex justify-center py-16"><Spinner /></div>
  {:else if orders.length === 0}
    <EmptyState title="No work orders found" description="Create your first work order to get started." />
  {:else}
    <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="bg-gray-50 border-b border-gray-200">
            <tr>
              <th class="text-left px-4 py-3 font-medium text-gray-600">WO Number</th>
              <th class="text-left px-4 py-3 font-medium text-gray-600">Title</th>
              <th class="text-left px-4 py-3 font-medium text-gray-600">Tender</th>
              <th class="text-left px-4 py-3 font-medium text-gray-600">Engineer</th>
              <th class="text-right px-4 py-3 font-medium text-gray-600">Value</th>
              <th class="text-left px-4 py-3 font-medium text-gray-600">Progress</th>
              <th class="text-left px-4 py-3 font-medium text-gray-600">End Date</th>
              <th class="text-left px-4 py-3 font-medium text-gray-600">Priority</th>
              <th class="text-left px-4 py-3 font-medium text-gray-600">Status</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            {#each orders as wo (wo.id)}
              <tr onclick={() => goto(`/work-orders/${wo.id}`)} class="hover:bg-amber-50 cursor-pointer transition-colors">
                <td class="px-4 py-3 font-mono text-xs font-medium text-amber-700">{wo.wo_number}</td>
                <td class="px-4 py-3 max-w-xs">
                  <p class="font-medium text-gray-900 line-clamp-2">{wo.title}</p>
                  {#if wo.wo_reference}<p class="text-xs text-gray-400 mt-0.5">{wo.wo_reference}</p>{/if}
                </td>
                <td class="px-4 py-3">
                  {#if wo.tender_ref}
                    <p class="font-mono text-xs text-amber-700">{wo.tender_ref}</p>
                    {#if wo.tender_title}<p class="text-xs text-gray-400 truncate max-w-xs mt-0.5">{wo.tender_title}</p>{/if}
                  {:else}
                    <span class="text-gray-400">—</span>
                  {/if}
                </td>
                <td class="px-4 py-3 text-gray-600">{wo.engineer_name || '—'}</td>
                <td class="px-4 py-3 text-right font-medium text-gray-900">{formatCurrency(wo.wo_value)}</td>
                <td class="px-4 py-3">
                  <div class="flex items-center gap-2">
                    <div class="w-16 bg-gray-200 rounded-full h-1.5">
                      <div class="bg-amber-500 h-1.5 rounded-full" style="width: {wo.completion_percentage || 0}%"></div>
                    </div>
                    <span class="text-xs text-gray-500">{wo.completion_percentage || 0}%</span>
                  </div>
                </td>
                <td class="px-4 py-3">
                  <span class="{isOverdue(wo) ? 'text-red-600 font-medium' : 'text-gray-600'}">
                    {formatDate(wo.end_date)}
                  </span>
                </td>
                <td class="px-4 py-3">
                  <Badge variant={woPriorityVariant(wo.priority)} value={formatWoPriority(wo.priority)} />
                </td>
                <td class="px-4 py-3">
                  <Badge variant={woStatusVariant(wo.status)} value={formatWoStatus(wo.status)} />
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
    <Pagination {total} {page} limit={20} onchange={onPageChange} />
  {/if}
</div>
