<script>
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import { formatDate, formatVendorType } from '$lib/utils/format.js';
  import Badge from '$lib/components/ui/Badge.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import EmptyState from '$lib/components/ui/EmptyState.svelte';
  import Pagination from '$lib/components/ui/Pagination.svelte';

  const VENDOR_TYPE_OPTIONS = [
    { value: 'supplier', label: 'Supplier' },
    { value: 'subcontractor', label: 'Subcontractor' },
    { value: 'labour_contractor', label: 'Labour Contractor' },
    { value: 'equipment_provider', label: 'Equipment Provider' },
    { value: 'consultant', label: 'Consultant' },
    { value: 'service_provider', label: 'Service Provider' },
    { value: 'transporter', label: 'Transporter' },
    { value: 'other', label: 'Other' },
  ];

  let vendors = $state([]);
  let total = $state(0);
  let page = $state(1);
  let loading = $state(true);
  let search = $state('');
  let vendorType = $state('');
  let searchTimeout;

  const LIMIT = 20;

  async function load() {
    loading = true;
    try {
      const params = { page, limit: LIMIT };
      if (search) params.search = search;
      if (vendorType) params.vendor_type = vendorType;
      const res = await api.get('/vendors', { params });
      vendors = res.data;
      total = res.pagination.total;
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to load vendors');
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
      <h2 class="text-xl font-bold text-gray-900">Vendors</h2>
      <p class="text-sm text-gray-500 mt-0.5">{total} vendor{total !== 1 ? 's' : ''} total</p>
    </div>
    <a
      href="/vendors/new"
      class="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-lg transition-colors"
    >
      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
      </svg>
      Add Vendor
    </a>
  </div>

  <div class="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap gap-3">
    <input
      type="search"
      placeholder="Search name, GSTIN, code..."
      bind:value={search}
      oninput={onSearchInput}
      class="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 w-64"
    />
    <select
      bind:value={vendorType}
      onchange={onFilterChange}
      class="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
    >
      <option value="">All Types</option>
      {#each VENDOR_TYPE_OPTIONS as opt}
        <option value={opt.value}>{opt.label}</option>
      {/each}
    </select>
  </div>

  <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
    {#if loading}
      <div class="flex justify-center py-16"><Spinner /></div>
    {:else if vendors.length === 0}
      <EmptyState
        message="No vendors found"
        description="Add your first vendor to get started"
        actionLabel="Add Vendor"
        onaction={() => goto('/vendors/new')}
      />
    {:else}
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-gray-100 bg-gray-50">
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Code</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Name</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Type</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Contact</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Phone</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">City</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">GSTIN</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Added</th>
            </tr>
          </thead>
          <tbody>
            {#each vendors as vendor (vendor.id)}
              <tr
                class="border-b border-gray-50 hover:bg-amber-50 cursor-pointer transition-colors"
                onclick={() => goto(`/vendors/${vendor.id}`)}
              >
                <td class="px-4 py-3 font-mono text-xs text-gray-500">{vendor.vendor_code}</td>
                <td class="px-4 py-3 font-medium text-gray-900">{vendor.name}</td>
                <td class="px-4 py-3">
                  <Badge variant="neutral" value={formatVendorType(vendor.vendor_type)} />
                </td>
                <td class="px-4 py-3 text-gray-600">{vendor.contact_person || '—'}</td>
                <td class="px-4 py-3 text-gray-600">{vendor.phone || '—'}</td>
                <td class="px-4 py-3 text-gray-600">{vendor.city || '—'}</td>
                <td class="px-4 py-3 font-mono text-xs text-gray-500">{vendor.gstin || '—'}</td>
                <td class="px-4 py-3 text-gray-500 text-xs">{formatDate(vendor.created_at)}</td>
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
