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
    { value: 'hand_tool', label: 'Hand Tool' },
    { value: 'power_tool', label: 'Power Tool' },
    { value: 'heavy_equipment', label: 'Heavy Equipment' },
    { value: 'measuring_instrument', label: 'Measuring Instrument' },
    { value: 'safety_equipment', label: 'Safety Equipment' },
    { value: 'vehicle', label: 'Vehicle' },
    { value: 'lifting_equipment', label: 'Lifting Equipment' },
    { value: 'formwork', label: 'Formwork' },
    { value: 'scaffolding', label: 'Scaffolding' },
    { value: 'other', label: 'Other' },
  ];

  const STATUS_OPTIONS = [
    { value: 'available', label: 'Available' },
    { value: 'assigned', label: 'Assigned' },
    { value: 'in_maintenance', label: 'In Maintenance' },
    { value: 'scrapped', label: 'Scrapped' },
  ];

  let tools = $state([]);
  let total = $state(0);
  let page = $state(1);
  let loading = $state(true);
  let search = $state('');
  let category = $state('');
  let status = $state('');
  let searchTimeout;

  const LIMIT = 20;

  function statusVariant(s) {
    return { available: 'success', assigned: 'warning', in_maintenance: 'info', scrapped: 'danger' }[s] ?? 'neutral';
  }

  function conditionVariant(c) {
    return { new: 'success', good: 'success', fair: 'warning', poor: 'danger', scrapped: 'danger' }[c] ?? 'neutral';
  }

  function insuranceClass(expiry) {
    if (!expiry) return '';
    const diff = (new Date(expiry) - new Date()) / (1000 * 60 * 60 * 24);
    if (diff < 0) return 'text-red-600 font-medium';
    if (diff <= 30) return 'text-red-500';
    return 'text-gray-600';
  }

  function insuranceLabel(expiry) {
    if (!expiry) return '—';
    const diff = (new Date(expiry) - new Date()) / (1000 * 60 * 60 * 24);
    return diff < 0 ? `${formatDate(expiry)} (EXPIRED)` : formatDate(expiry);
  }

  async function load() {
    loading = true;
    try {
      const params = { page, limit: LIMIT };
      if (search) params.search = search;
      if (category) params.category = category;
      if (status) params.status = status;
      const res = await api.get('/hardware', { params });
      tools = res.data;
      total = res.pagination.total;
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to load hardware');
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
      <h2 class="text-xl font-bold text-gray-900">Hardware & Equipment</h2>
      <p class="text-sm text-gray-500 mt-0.5">{total} item{total !== 1 ? 's' : ''} total</p>
    </div>
    <a
      href="/hardware/new"
      class="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-lg transition-colors"
    >
      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
      </svg>
      Add Equipment
    </a>
  </div>

  <div class="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap gap-3">
    <input
      type="search"
      placeholder="Search name, asset code..."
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
  </div>

  <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
    {#if loading}
      <div class="flex justify-center py-16"><Spinner /></div>
    {:else if tools.length === 0}
      <EmptyState
        message="No hardware found"
        description="Add your first equipment or tool to start tracking"
        actionLabel="Add Equipment"
        onaction={() => goto('/hardware/new')}
      />
    {:else}
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-gray-100 bg-gray-50">
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Asset Code</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Name</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Category</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Make / Model</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Condition</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Status</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Location</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Insurance Expiry</th>
            </tr>
          </thead>
          <tbody>
            {#each tools as tool (tool.id)}
              <tr
                class="border-b border-gray-50 hover:bg-amber-50 cursor-pointer transition-colors"
                onclick={() => goto(`/hardware/${tool.id}`)}
              >
                <td class="px-4 py-3 font-mono text-xs text-gray-500">{tool.asset_code}</td>
                <td class="px-4 py-3 font-medium text-gray-900">{tool.name}</td>
                <td class="px-4 py-3 text-gray-600 capitalize">{tool.category.replace(/_/g, ' ')}</td>
                <td class="px-4 py-3 text-gray-600">
                  {[tool.make, tool.model].filter(Boolean).join(' / ') || '—'}
                </td>
                <td class="px-4 py-3">
                  <Badge variant={conditionVariant(tool.condition)} value={tool.condition} />
                </td>
                <td class="px-4 py-3">
                  <Badge variant={statusVariant(tool.status)} value={tool.status.replace(/_/g, ' ')} />
                </td>
                <td class="px-4 py-3 text-gray-600">{tool.current_location || '—'}</td>
                <td class="px-4 py-3 {insuranceClass(tool.insurance_expiry_date)} text-xs">
                  {insuranceLabel(tool.insurance_expiry_date)}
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
