<script>
  import { onMount } from 'svelte';
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import Pagination from '$lib/components/ui/Pagination.svelte';
  import Badge from '$lib/components/ui/Badge.svelte';

  const TABLE_OPTIONS = [
    'tenders', 'work_orders', 'bills', 'invoices', 'employees', 'labourers',
    'attendance', 'vendors', 'stock_items', 'stock_transactions', 'hardware_tools',
    'hardware_assignments', 'notes', 'users', 'company_profile',
  ];

  const ACTION_OPTIONS = ['INSERT', 'UPDATE', 'SOFT_DELETE', 'STATUS_CHANGE'];

  let logs = $state([]);
  let total = $state(0);
  let page = $state(1);
  let loading = $state(true);
  let expandedId = $state(null);

  let filterTable  = $state('');
  let filterAction = $state('');
  let filterFrom   = $state('');
  let filterTo     = $state('');

  const LIMIT = 30;

  function actionVariant(action) {
    return { INSERT: 'success', UPDATE: 'info', SOFT_DELETE: 'danger', STATUS_CHANGE: 'warning' }[action] ?? 'neutral';
  }

  function formatDate(d) {
    if (!d) return '—';
    return new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  function truncateUuid(id) {
    if (!id) return '—';
    return id.slice(0, 8) + '…';
  }

  async function load() {
    loading = true;
    try {
      const params = { page, limit: LIMIT };
      if (filterTable)  params.table_name = filterTable;
      if (filterAction) params.action = filterAction;
      if (filterFrom)   params.from = filterFrom;
      if (filterTo)     params.to = filterTo;
      const res = await api.get('/audit', { params });
      logs = res.data;
      total = res.pagination.total;
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to load audit logs');
    } finally {
      loading = false;
    }
  }

  onMount(load);

  function onFilterChange() { page = 1; load(); }
  function onPageChange(p) { page = p; load(); }
  function toggleExpand(id) { expandedId = expandedId === id ? null : id; }

  function prettyJson(val) {
    if (!val) return '—';
    try {
      return JSON.stringify(val, null, 2);
    } catch { return String(val); }
  }
</script>

<div class="space-y-4">
  <div>
    <h2 class="text-xl font-bold text-gray-900">Audit Log</h2>
    <p class="text-sm text-gray-500 mt-0.5">{total.toLocaleString()} event{total !== 1 ? 's' : ''} total — immutable record of all changes</p>
  </div>

  <div class="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap gap-3 items-center">
    <select bind:value={filterTable} onchange={onFilterChange}
      class="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white">
      <option value="">All Tables</option>
      {#each TABLE_OPTIONS as t}
        <option value={t}>{t.replace(/_/g, ' ')}</option>
      {/each}
    </select>
    <select bind:value={filterAction} onchange={onFilterChange}
      class="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white">
      <option value="">All Actions</option>
      {#each ACTION_OPTIONS as a}
        <option value={a}>{a}</option>
      {/each}
    </select>
    <div class="flex items-center gap-2 text-sm text-gray-500">
      <span>From</span>
      <input type="date" bind:value={filterFrom} onchange={onFilterChange}
        class="px-2 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500" />
      <span>to</span>
      <input type="date" bind:value={filterTo} onchange={onFilterChange}
        class="px-2 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500" />
    </div>
  </div>

  <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
    {#if loading}
      <div class="flex justify-center py-16"><Spinner /></div>
    {:else if logs.length === 0}
      <div class="text-center py-16 text-gray-400 text-sm">No audit events found</div>
    {:else}
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-gray-100 bg-gray-50">
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Time</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Table</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Action</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Record</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Changed By</th>
              <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">IP</th>
              <th class="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {#each logs as log (log.id)}
              <tr class="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                <td class="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">{formatDate(log.changed_at)}</td>
                <td class="px-4 py-3 font-mono text-xs text-gray-600">{log.table_name}</td>
                <td class="px-4 py-3">
                  <Badge variant={actionVariant(log.action)} value={log.action} />
                </td>
                <td class="px-4 py-3 font-mono text-xs text-gray-400">{truncateUuid(log.record_id)}</td>
                <td class="px-4 py-3 font-mono text-xs text-gray-400">{truncateUuid(log.changed_by)}</td>
                <td class="px-4 py-3 text-xs text-gray-400">{log.ip_address || '—'}</td>
                <td class="px-4 py-3 text-right">
                  {#if log.old_values || log.new_values}
                    <button
                      onclick={() => toggleExpand(log.id)}
                      class="text-xs text-amber-600 hover:text-amber-700 font-medium"
                    >
                      {expandedId === log.id ? 'Hide' : 'Diff'}
                    </button>
                  {/if}
                </td>
              </tr>
              {#if expandedId === log.id}
                <tr class="bg-gray-50">
                  <td colspan="7" class="px-4 py-3">
                    <div class="grid grid-cols-2 gap-4">
                      {#if log.old_values}
                        <div>
                          <p class="text-xs font-semibold text-gray-500 mb-1">Before</p>
                          <pre class="text-xs bg-red-50 border border-red-100 rounded-lg p-3 overflow-x-auto text-red-800 whitespace-pre-wrap">{prettyJson(log.old_values)}</pre>
                        </div>
                      {/if}
                      {#if log.new_values}
                        <div>
                          <p class="text-xs font-semibold text-gray-500 mb-1">After</p>
                          <pre class="text-xs bg-green-50 border border-green-100 rounded-lg p-3 overflow-x-auto text-green-800 whitespace-pre-wrap">{prettyJson(log.new_values)}</pre>
                        </div>
                      {/if}
                    </div>
                  </td>
                </tr>
              {/if}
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
