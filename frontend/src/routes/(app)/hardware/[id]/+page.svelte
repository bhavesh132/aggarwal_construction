<script>
  import { page as pageStore } from '$app/stores';
  import { goto } from '$app/navigation';
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import { formatDate } from '$lib/utils/format.js';
  import Badge from '$lib/components/ui/Badge.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import Modal from '$lib/components/ui/Modal.svelte';
  import Pagination from '$lib/components/ui/Pagination.svelte';
  import FileUpload from '$lib/components/ui/FileUpload.svelte';

  const id = $derived($pageStore.params.id);

  let tool = $state(null);
  let loading = $state(true);
  let activeTab = $state('details');

  let history = $state([]);
  let histTotal = $state(0);
  let histPage = $state(1);
  let histLoading = $state(false);
  const HIST_LIMIT = 20;

  let showAssignModal = $state(false);
  let showReturnModal = $state(false);
  let actionSubmitting = $state(false);

  let assignForm = $state({ entity_type: 'work_order', entity_id: '', remarks: '' });
  let returnForm = $state({ return_condition: 'good', remarks: '' });

  function statusVariant(s) {
    return { available: 'success', assigned: 'warning', in_maintenance: 'info', scrapped: 'danger' }[s] ?? 'neutral';
  }

  function conditionVariant(c) {
    return { new: 'success', good: 'success', fair: 'warning', poor: 'danger', scrapped: 'danger' }[c] ?? 'neutral';
  }

  function insuranceDaysLeft(expiry) {
    if (!expiry) return null;
    return Math.floor((new Date(expiry) - new Date()) / (1000 * 60 * 60 * 24));
  }

  function serviceDaysLeft(due) {
    if (!due) return null;
    return Math.floor((new Date(due) - new Date()) / (1000 * 60 * 60 * 24));
  }

  function formatCurrency(val) {
    if (val == null) return '—';
    return '₹' + Number(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  async function loadTool() {
    loading = true;
    try {
      const res = await api.get(`/hardware/${id}`);
      tool = res.data;
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to load tool');
      goto('/hardware');
    } finally {
      loading = false;
    }
  }

  async function loadHistory() {
    histLoading = true;
    try {
      const res = await api.get(`/hardware/${id}/history`, { params: { page: histPage, limit: HIST_LIMIT } });
      history = res.data;
      histTotal = res.pagination.total;
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to load history');
    } finally {
      histLoading = false;
    }
  }

  $effect(() => {
    if (id) {
      loadTool();
      loadHistory();
    }
  });

  function onHistPageChange(p) { histPage = p; loadHistory(); }

  async function submitAssign() {
    if (!assignForm.entity_id.trim()) {
      toast.error('Entity ID is required');
      return;
    }
    actionSubmitting = true;
    try {
      await api.post(`/hardware/${id}/assign`, assignForm);
      toast.success('Tool assigned successfully');
      showAssignModal = false;
      assignForm = { entity_type: 'work_order', entity_id: '', remarks: '' };
      await Promise.all([loadTool(), loadHistory()]);
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to assign tool');
    } finally {
      actionSubmitting = false;
    }
  }

  function onHardwareFileUploaded(data) {
    tool = { ...tool, photo_drive_file_id: data.photo_drive_file_id };
  }

  function onHardwareFileDeleted() {
    tool = { ...tool, photo_drive_file_id: null };
  }

  async function submitReturn() {
    actionSubmitting = true;
    try {
      await api.post(`/hardware/${id}/return`, returnForm);
      toast.success('Tool returned successfully');
      showReturnModal = false;
      returnForm = { return_condition: 'good', remarks: '' };
      await Promise.all([loadTool(), loadHistory()]);
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to return tool');
    } finally {
      actionSubmitting = false;
    }
  }
</script>

{#if loading}
  <div class="flex justify-center py-24"><Spinner /></div>
{:else if tool}
  <div class="space-y-4">
    <div class="flex items-center gap-3">
      <button onclick={() => goto('/hardware')} class="text-gray-400 hover:text-gray-600 transition-colors">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
        </svg>
      </button>
      <div>
        <h2 class="text-xl font-bold text-gray-900">{tool.name}</h2>
        <p class="text-sm text-gray-500 font-mono">{tool.asset_code}</p>
      </div>
      <div class="ml-auto flex items-center gap-2">
        <Badge variant={conditionVariant(tool.condition)} value={tool.condition} />
        <Badge variant={statusVariant(tool.status)} value={tool.status.replace(/_/g, ' ')} />
        {#if tool.status === 'available'}
          <button
            onclick={() => showAssignModal = true}
            class="px-3 py-1.5 text-sm font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors"
          >
            Assign
          </button>
        {:else if tool.status === 'assigned'}
          <button
            onclick={() => showReturnModal = true}
            class="px-3 py-1.5 text-sm font-medium text-white bg-green-600 hover:bg-green-700 rounded-lg transition-colors"
          >
            Return
          </button>
        {/if}
      </div>
    </div>

    <div class="border-b border-gray-200">
      <nav class="flex gap-1">
        {#each [{ id: 'details', label: 'Details' }, { id: 'history', label: `Assignment History (${histTotal})` }] as tab}
          <button
            onclick={() => activeTab = tab.id}
            class="px-4 py-2.5 text-sm font-medium border-b-2 transition-colors {activeTab === tab.id ? 'border-amber-600 text-amber-600' : 'border-transparent text-gray-500 hover:text-gray-700'}"
          >
            {tab.label}
          </button>
        {/each}
      </nav>
    </div>

    {#if activeTab === 'details'}
      <div class="bg-white rounded-xl border border-gray-200 p-6 space-y-6">
        <div>
          <h3 class="text-sm font-semibold text-gray-700 mb-4">Basic Information</h3>
          <div class="grid grid-cols-2 md:grid-cols-3 gap-6">
            <div>
              <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Category</p>
              <p class="mt-1 text-sm text-gray-900 capitalize">{tool.category.replace(/_/g, ' ')}</p>
            </div>
            {#if tool.make}
              <div>
                <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Make</p>
                <p class="mt-1 text-sm text-gray-900">{tool.make}</p>
              </div>
            {/if}
            {#if tool.model}
              <div>
                <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Model</p>
                <p class="mt-1 text-sm text-gray-900">{tool.model}</p>
              </div>
            {/if}
            {#if tool.serial_number}
              <div>
                <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Serial Number</p>
                <p class="mt-1 text-sm font-mono text-gray-900">{tool.serial_number}</p>
              </div>
            {/if}
            {#if tool.current_location}
              <div>
                <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Location</p>
                <p class="mt-1 text-sm text-gray-900">{tool.current_location}</p>
              </div>
            {/if}
            {#if tool.status === 'assigned'}
              <div>
                <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Assigned To</p>
                <p class="mt-1 text-sm text-gray-900">
                  <span class="capitalize">{tool.assigned_to_entity_type}</span>
                  <span class="font-mono text-xs text-gray-400 ml-1">{tool.assigned_to_entity_id}</span>
                </p>
              </div>
            {/if}
          </div>
        </div>

        <div class="border-t border-gray-100 pt-6">
          <h3 class="text-sm font-semibold text-gray-700 mb-4">Purchase & Depreciation</h3>
          <div class="grid grid-cols-2 md:grid-cols-3 gap-6">
            {#if tool.purchase_date}
              <div>
                <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Purchase Date</p>
                <p class="mt-1 text-sm text-gray-900">{formatDate(tool.purchase_date)}</p>
              </div>
            {/if}
            {#if tool.purchase_cost}
              <div>
                <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Purchase Cost</p>
                <p class="mt-1 text-sm text-gray-900">{formatCurrency(tool.purchase_cost)}</p>
              </div>
            {/if}
            {#if tool.depreciation_rate_pct}
              <div>
                <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Depreciation Rate</p>
                <p class="mt-1 text-sm text-gray-900">{tool.depreciation_rate_pct}% p.a.</p>
              </div>
            {/if}
            {#if tool.current_value}
              <div>
                <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Current Book Value</p>
                <p class="mt-1 text-sm text-gray-900">{formatCurrency(tool.current_value)}</p>
              </div>
            {/if}
          </div>
        </div>

        <div class="border-t border-gray-100 pt-6">
          <h3 class="text-sm font-semibold text-gray-700 mb-4">Insurance</h3>
          <div class="grid grid-cols-2 md:grid-cols-3 gap-6">
            {#if tool.insurance_policy_number}
              <div>
                <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Policy Number</p>
                <p class="mt-1 text-sm font-mono text-gray-900">{tool.insurance_policy_number}</p>
              </div>
            {/if}
            {#if tool.insurance_company}
              <div>
                <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Insurer</p>
                <p class="mt-1 text-sm text-gray-900">{tool.insurance_company}</p>
              </div>
            {/if}
            {#if tool.insurance_expiry_date}
              {@const days = insuranceDaysLeft(tool.insurance_expiry_date)}
              <div>
                <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Expiry Date</p>
                <p class="mt-1 text-sm {days !== null && days <= 30 ? 'text-red-600 font-medium' : 'text-gray-900'}">
                  {formatDate(tool.insurance_expiry_date)}
                  {#if days !== null && days < 0}
                    <span class="text-xs ml-1">(EXPIRED)</span>
                  {:else if days !== null && days <= 30}
                    <span class="text-xs ml-1">({days}d left)</span>
                  {/if}
                </p>
              </div>
            {/if}
          </div>
        </div>

        <div class="border-t border-gray-100 pt-6">
          <h3 class="text-sm font-semibold text-gray-700 mb-4">Photo</h3>
          <div class="max-w-xs">
            <FileUpload
              label="Equipment Photo"
              fileKey={tool?.photo_drive_file_id}
              uploadUrl={`/api/v1/hardware/${id}/upload`}
              accept=".jpg,.jpeg,.png,.webp"
              deleteUrl={tool?.photo_drive_file_id ? `/api/v1/hardware/${id}/file` : null}
              onuploaded={onHardwareFileUploaded}
              ondeleted={onHardwareFileDeleted}
            />
          </div>
        </div>

        <div class="border-t border-gray-100 pt-6">
          <h3 class="text-sm font-semibold text-gray-700 mb-4">Service</h3>
          <div class="grid grid-cols-2 md:grid-cols-3 gap-6">
            {#if tool.last_service_date}
              <div>
                <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Last Service</p>
                <p class="mt-1 text-sm text-gray-900">{formatDate(tool.last_service_date)}</p>
              </div>
            {/if}
            {#if tool.next_service_due}
              {@const days = serviceDaysLeft(tool.next_service_due)}
              <div>
                <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Next Service Due</p>
                <p class="mt-1 text-sm {days !== null && days <= 30 ? 'text-amber-600 font-medium' : 'text-gray-900'}">
                  {formatDate(tool.next_service_due)}
                  {#if days !== null && days <= 30 && days >= 0}
                    <span class="text-xs ml-1">({days}d)</span>
                  {:else if days !== null && days < 0}
                    <span class="text-xs ml-1">(overdue)</span>
                  {/if}
                </p>
              </div>
            {/if}
            {#if tool.service_interval_days}
              <div>
                <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Service Interval</p>
                <p class="mt-1 text-sm text-gray-900">Every {tool.service_interval_days} days</p>
              </div>
            {/if}
            {#if tool.service_notes}
              <div class="col-span-3">
                <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Service Notes</p>
                <p class="mt-1 text-sm text-gray-700">{tool.service_notes}</p>
              </div>
            {/if}
          </div>
        </div>
      </div>
    {/if}

    {#if activeTab === 'history'}
      <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {#if histLoading}
          <div class="flex justify-center py-12"><Spinner /></div>
        {:else if history.length === 0}
          <div class="text-center py-12 text-gray-500 text-sm">No assignment history</div>
        {:else}
          <div class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead>
                <tr class="border-b border-gray-100 bg-gray-50">
                  <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Assigned At</th>
                  <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Assigned To</th>
                  <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Assigned By</th>
                  <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Returned At</th>
                  <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Return Condition</th>
                  <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Remarks</th>
                </tr>
              </thead>
              <tbody>
                {#each history as record (record.id)}
                  <tr class="border-b border-gray-50 {!record.returned_at ? 'bg-amber-50' : ''}">
                    <td class="px-4 py-3 text-gray-600">{formatDate(record.assigned_at)}</td>
                    <td class="px-4 py-3">
                      <span class="capitalize text-gray-700">{record.entity_type}</span>
                      <span class="font-mono text-xs text-gray-400 block">{record.entity_id}</span>
                    </td>
                    <td class="px-4 py-3 text-gray-600">{record.assigned_by_name || '—'}</td>
                    <td class="px-4 py-3 text-gray-600">
                      {#if record.returned_at}
                        {formatDate(record.returned_at)}
                      {:else}
                        <span class="text-amber-600 font-medium text-xs">Active</span>
                      {/if}
                    </td>
                    <td class="px-4 py-3">
                      {#if record.return_condition}
                        <Badge variant="neutral" value={record.return_condition} />
                      {:else}
                        <span class="text-gray-400">—</span>
                      {/if}
                    </td>
                    <td class="px-4 py-3 text-gray-500 max-w-xs truncate">{record.remarks || '—'}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
          <div class="px-4 py-3 border-t border-gray-100">
            <Pagination total={histTotal} page={histPage} limit={HIST_LIMIT} onchange={onHistPageChange} />
          </div>
        {/if}
      </div>
    {/if}
  </div>

  <Modal bind:open={showAssignModal} title="Assign Tool">
      <form onsubmit={(e) => { e.preventDefault(); submitAssign(); }} class="space-y-4">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Assign To</label>
          <select bind:value={assignForm.entity_type}
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500">
            <option value="work_order">Work Order</option>
            <option value="employee">Employee</option>
            <option value="user">User</option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">
            {assignForm.entity_type === 'work_order' ? 'Work Order ID' : 'Person ID'} *
          </label>
          <input type="text" bind:value={assignForm.entity_id} placeholder="Enter UUID (e.g. from the Work Order detail page)"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-amber-500" />
          <p class="mt-1 text-xs text-gray-400">Copy the ID from the corresponding record's URL or detail page.</p>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Remarks</label>
          <textarea bind:value={assignForm.remarks} rows="2"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none"></textarea>
        </div>
        <div class="flex justify-end gap-3 pt-2">
          <button type="button" onclick={() => showAssignModal = false}
            class="px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50">
            Cancel
          </button>
          <button type="submit" disabled={actionSubmitting}
            class="px-4 py-2 text-sm font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-lg disabled:opacity-50">
            {actionSubmitting ? 'Assigning…' : 'Assign'}
          </button>
        </div>
      </form>
    </Modal>

  <Modal bind:open={showReturnModal} title="Return Tool">
      <form onsubmit={(e) => { e.preventDefault(); submitReturn(); }} class="space-y-4">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Return Condition *</label>
          <select bind:value={returnForm.return_condition}
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500">
            <option value="good">Good</option>
            <option value="fair">Fair</option>
            <option value="poor">Poor</option>
            <option value="damaged">Damaged</option>
            <option value="lost">Lost</option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Remarks</label>
          <textarea bind:value={returnForm.remarks} rows="2"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none"></textarea>
        </div>
        <div class="flex justify-end gap-3 pt-2">
          <button type="button" onclick={() => showReturnModal = false}
            class="px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50">
            Cancel
          </button>
          <button type="submit" disabled={actionSubmitting}
            class="px-4 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-700 rounded-lg disabled:opacity-50">
            {actionSubmitting ? 'Returning…' : 'Confirm Return'}
          </button>
        </div>
      </form>
    </Modal>
{/if}
