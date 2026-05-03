<script>
  import { page } from '$app/stores';
  import { goto } from '$app/navigation';
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import { user } from '$lib/stores/auth.js';
  import {
    formatDate, formatCurrency, formatWoStatus, formatWoPriority,
    woStatusVariant, woPriorityVariant
  } from '$lib/utils/format.js';
  import Badge from '$lib/components/ui/Badge.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Select from '$lib/components/ui/Select.svelte';
  import Textarea from '$lib/components/ui/Textarea.svelte';
  import Card from '$lib/components/ui/Card.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import ConfirmDialog from '$lib/components/ui/ConfirmDialog.svelte';
  import NoteThread from '$lib/components/NoteThread.svelte';
  import FileUpload from '$lib/components/ui/FileUpload.svelte';

  const STATUS_OPTIONS = [
    { value: 'draft', label: 'Draft' }, { value: 'in_progress', label: 'In Progress' },
    { value: 'on_hold', label: 'On Hold' }, { value: 'completed', label: 'Completed' },
    { value: 'cancelled', label: 'Cancelled' },
  ];
  const PRIORITY_OPTIONS = [
    { value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' },
    { value: 'high', label: 'High' }, { value: 'critical', label: 'Critical' },
  ];

  let id = $derived($page.params.id);
  let wo = $state(null);
  let loading = $state(true);
  let activeTab = $state('overview');
  let editMode = $state(false);
  let form = $state({});
  let saving = $state(false);
  let errors = $state({});
  let confirmDelete = $state(false);
  let summary = $state(null);
  let subItems = $state([]);
  let subLoading = $state(false);
  let users = $state([]);

  const TABS = [
    { id: 'overview', label: 'Overview' },
    { id: 'bills', label: 'Bills' },
    { id: 'invoices', label: 'Invoices' },
    { id: 'notes', label: 'Notes' },
  ];

  async function load() {
    loading = true;
    try {
      const [wr, sr] = await Promise.all([
        api.get(`/work-orders/${id}`),
        api.get(`/work-orders/${id}/summary`),
      ]);
      wo = wr.data;
      summary = sr.data;
      form = { ...wo };
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to load work order');
      goto('/work-orders');
    } finally {
      loading = false;
    }
  }

  async function loadTab(tab) {
    subLoading = true;
    try {
      if (tab === 'bills') {
        const r = await api.get('/bills', { params: { work_order_id: id, limit: 50 } });
        subItems = r.data || [];
      } else if (tab === 'invoices') {
        const r = await api.get('/invoices', { params: { work_order_id: id, limit: 50 } });
        subItems = r.data || [];
      }
    } catch { subItems = []; } finally { subLoading = false; }
  }

  function switchTab(tab) {
    activeTab = tab;
    if (['bills','invoices'].includes(tab)) loadTab(tab);
  }

  $effect(() => {
    if (id) {
      load();
      api.get('/users', { params: { limit: 100, is_active: true } })
        .then(r => { users = (r.data || []).map(u => ({ value: u.id, label: `${u.full_name} (${u.role})` })); })
        .catch(() => {});
    }
  });

  async function handleSave(e) {
    e.preventDefault();
    saving = true;
    errors = {};
    try {
      const payload = { ...form };
      ['wo_reference','scope_of_work','boq_reference','foreman_name',
       'location_name','location_address','location_city','location_state'].forEach(k => {
        if (payload[k] === '') payload[k] = null;
      });
      ['start_date','end_date','extended_date','actual_start_date','actual_completion_date'].forEach(k => {
        if (payload[k] === '') payload[k] = null;
      });
      if (!payload.assigned_engineer_id) payload.assigned_engineer_id = null;
      if (!payload.site_engineer_id) payload.site_engineer_id = null;
      if (payload.mobilization_advance_amount === '') payload.mobilization_advance_amount = null;

      const res = await api.patch(`/work-orders/${id}`, payload);
      wo = res.data;
      form = { ...wo };
      editMode = false;
      toast.success('Work order updated');
    } catch (err) {
      if (err?.error?.fields) errors = err.error.fields;
      toast.error(err?.error?.message || 'Failed to update work order');
    } finally {
      saving = false;
    }
  }

  async function handleDelete() {
    try {
      await api.delete(`/work-orders/${id}`);
      toast.success('Work order deleted');
      goto('/work-orders');
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to delete work order');
    }
  }

  function onWoFileUploaded(data) {
    wo = { ...wo, wo_drive_file_id: data.wo_drive_file_id };
  }

  function onWoFileDeleted() {
    wo = { ...wo, wo_drive_file_id: null };
  }
</script>

{#if loading}
  <div class="flex justify-center py-16"><Spinner /></div>
{:else if wo}
  <div class="space-y-4">
    <!-- Header -->
    <div class="flex items-start justify-between gap-4 flex-wrap">
      <div class="flex items-center gap-3 min-w-0">
        <a href="/work-orders" class="text-gray-400 hover:text-gray-600 shrink-0">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
          </svg>
        </a>
        <div class="min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="font-mono text-sm text-amber-700 font-medium">{wo.wo_number}</span>
            <Badge variant={woStatusVariant(wo.status)} value={formatWoStatus(wo.status)} />
            <Badge variant={woPriorityVariant(wo.priority)} value={formatWoPriority(wo.priority)} />
          </div>
          <h2 class="text-xl font-bold text-gray-900 mt-0.5">{wo.title}</h2>
          {#if wo.tender_ref}<p class="text-sm text-gray-500 mt-0.5">Tender: {wo.tender_ref}{wo.tender_title ? ` – ${wo.tender_title}` : ''}</p>{/if}
        </div>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        {#if !editMode}
          <Button variant="secondary" onclick={() => { editMode = true; form = { ...wo }; errors = {}; }}>Edit</Button>
          {#if $user?.role === 'admin'}
            <Button variant="danger" onclick={() => confirmDelete = true}>Delete</Button>
          {/if}
        {:else}
          <Button variant="secondary" onclick={() => { editMode = false; errors = {}; }}>Cancel</Button>
          <Button loading={saving} onclick={handleSave}>Save</Button>
        {/if}
      </div>
    </div>

    <!-- Summary cards -->
    {#if summary && !editMode}
      <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
        {#each [
          { label: 'WO Value', val: summary.wo_value },
          { label: 'Total Billed', val: summary.total_billed },
          { label: 'Total Invoiced', val: summary.total_invoiced },
          { label: 'Total Received', val: summary.total_received },
        ] as card}
          <div class="bg-white rounded-xl border border-gray-200 p-4">
            <p class="text-xs text-gray-400 uppercase tracking-wide">{card.label}</p>
            <p class="text-lg font-bold text-gray-900 mt-1">{formatCurrency(card.val)}</p>
          </div>
        {/each}
      </div>
    {/if}

    <!-- Progress bar -->
    {#if !editMode}
      <div class="bg-white rounded-xl border border-gray-200 px-4 py-3 flex items-center gap-4">
        <span class="text-sm text-gray-500 w-32">Completion</span>
        <div class="flex-1 bg-gray-200 rounded-full h-2">
          <div class="bg-amber-500 h-2 rounded-full transition-all" style="width: {wo.completion_percentage || 0}%"></div>
        </div>
        <span class="text-sm font-medium text-gray-700 w-10 text-right">{wo.completion_percentage || 0}%</span>
      </div>
    {/if}

    <!-- Tabs -->
    <div class="border-b border-gray-200">
      <nav class="-mb-px flex gap-1">
        {#each TABS as tab}
          <button onclick={() => switchTab(tab.id)}
            class="px-4 py-2.5 text-sm font-medium border-b-2 transition-colors {activeTab === tab.id
              ? 'border-amber-600 text-amber-600' : 'border-transparent text-gray-500 hover:text-gray-700'}">
            {tab.label}
          </button>
        {/each}
      </nav>
    </div>

    {#if activeTab === 'overview'}
      {#if editMode}
        <form onsubmit={handleSave} class="space-y-5 max-w-3xl">
          <Card title="Basic">
            <div class="grid grid-cols-2 gap-4">
              <Input id="title" label="Title" bind:value={form.title} required error={errors.title} class="col-span-2" />
              <Input id="wo_value" label="Value (₹)" bind:value={form.wo_value} type="number" required error={errors.wo_value} />
              <Input id="wo_reference" label="Authority WO Reference" bind:value={form.wo_reference} />
              <Select id="status" label="Status" bind:value={form.status} options={STATUS_OPTIONS} />
              <Select id="priority" label="Priority" bind:value={form.priority} options={PRIORITY_OPTIONS} />
            </div>
          </Card>
          <Card title="Progress & Dates">
            <div class="grid grid-cols-2 gap-4">
              <div class="col-span-2">
                <label class="block text-sm font-medium text-gray-700 mb-1">Completion % ({form.completion_percentage}%)</label>
                <input type="range" bind:value={form.completion_percentage} min="0" max="100" step="5" class="w-full accent-amber-600" />
              </div>
              <Input id="start_date" label="Start Date" bind:value={form.start_date} type="date" />
              <Input id="end_date" label="End Date" bind:value={form.end_date} type="date" />
              <Input id="actual_start_date" label="Actual Start" bind:value={form.actual_start_date} type="date" />
              <Input id="actual_completion_date" label="Actual Completion" bind:value={form.actual_completion_date} type="date" />
              <Input id="extended_date" label="Extended Date" bind:value={form.extended_date} type="date" />
              <Textarea id="extension_reason" label="Extension Reason" bind:value={form.extension_reason} rows={2} class="col-span-2" />
            </div>
          </Card>
          <Card title="Assignment">
            <div class="grid grid-cols-2 gap-4">
              <Select id="assigned_engineer_id" label="Assigned Engineer" bind:value={form.assigned_engineer_id} options={users} placeholder="Select…" />
              <Select id="site_engineer_id" label="Site Engineer" bind:value={form.site_engineer_id} options={users} placeholder="Select…" />
              <Input id="foreman_name" label="Foreman" bind:value={form.foreman_name} class="col-span-2" />
            </div>
          </Card>
          <Card title="Scope">
            <Textarea id="scope_of_work" label="Scope of Work" bind:value={form.scope_of_work} rows={4} />
          </Card>
        </form>
      {:else}
        <div class="grid grid-cols-3 gap-5 max-w-5xl">
          <Card title="Details" class="col-span-2">
            <dl class="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div><dt class="text-gray-400 text-xs uppercase">WO Value</dt><dd class="font-medium mt-0.5">{formatCurrency(wo.wo_value)}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase">Reference</dt><dd class="mt-0.5">{wo.wo_reference || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase">Start Date</dt><dd class="mt-0.5">{formatDate(wo.start_date)}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase">End Date</dt><dd class="mt-0.5">{formatDate(wo.end_date)}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase">Actual Start</dt><dd class="mt-0.5">{formatDate(wo.actual_start_date)}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase">Actual Completion</dt><dd class="mt-0.5">{formatDate(wo.actual_completion_date)}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase">Mob. Advance</dt><dd class="mt-0.5">{formatCurrency(wo.mobilization_advance_amount)}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase">Mob. Recovered</dt><dd class="mt-0.5">{formatCurrency(wo.mobilization_advance_recovered)}</dd></div>
            </dl>
          </Card>
          <Card title="Team">
            <dl class="space-y-3 text-sm">
              <div><dt class="text-gray-400 text-xs uppercase">Engineer</dt><dd class="mt-0.5">{wo.engineer_name || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase">Site Engineer</dt><dd class="mt-0.5">{wo.site_engineer_name || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase">Foreman</dt><dd class="mt-0.5">{wo.foreman_name || '—'}</dd></div>
            </dl>
          </Card>
          {#if wo.location_name || wo.location_state}
            <Card title="Location">
              <dl class="space-y-2 text-sm">
                {#if wo.location_name}<div><dt class="text-gray-400 text-xs uppercase">Site</dt><dd class="mt-0.5">{wo.location_name}</dd></div>{/if}
                {#if wo.location_state}<div><dt class="text-gray-400 text-xs uppercase">State</dt><dd class="mt-0.5">{wo.location_state}</dd></div>{/if}
              </dl>
            </Card>
          {/if}
          {#if wo.scope_of_work}
            <Card title="Scope of Work" class="col-span-3">
              <p class="text-sm text-gray-700 whitespace-pre-wrap">{wo.scope_of_work}</p>
            </Card>
          {/if}
          <!-- Document upload -->
          <Card title="Document" class="col-span-3">
            <FileUpload
              label="Work Order Document"
              fileKey={wo?.wo_drive_file_id}
              uploadUrl={`/api/v1/work-orders/${id}/upload`}
              deleteUrl={wo?.wo_drive_file_id ? `/api/v1/work-orders/${id}/file` : null}
              onuploaded={onWoFileUploaded}
              ondeleted={onWoFileDeleted}
            />
          </Card>

          <p class="col-span-3 text-xs text-gray-400">Created {formatDate(wo.created_at)} by {wo.created_by_name || '—'}</p>
        </div>
      {/if}

    {:else if activeTab === 'bills'}
      <div class="space-y-3">
        <div class="flex justify-between items-center">
          <p class="text-sm text-gray-500">{subItems.length} bill{subItems.length !== 1 ? 's' : ''}</p>
          <Button variant="secondary" onclick={() => goto('/bills/new')}>+ New Bill</Button>
        </div>
        {#if subLoading}
          <div class="flex justify-center py-8"><Spinner /></div>
        {:else if subItems.length === 0}
          <p class="text-sm text-gray-400 py-6 text-center">No bills linked to this work order.</p>
        {:else}
          <div class="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
            {#each subItems as b}
              <a href="/bills/{b.id}" class="flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors">
                <div>
                  <p class="font-mono text-xs text-amber-700">{b.bill_number}</p>
                  <p class="text-sm text-gray-600 mt-0.5">{b.vendor_name} · {formatDate(b.bill_date)}</p>
                </div>
                <div class="text-right">
                  <p class="font-medium text-sm">{formatCurrency(b.total_amount)}</p>
                  <p class="text-xs text-gray-400">{b.status}</p>
                </div>
              </a>
            {/each}
          </div>
        {/if}
      </div>

    {:else if activeTab === 'invoices'}
      <div class="space-y-3">
        <div class="flex justify-between items-center">
          <p class="text-sm text-gray-500">{subItems.length} invoice{subItems.length !== 1 ? 's' : ''}</p>
          <Button variant="secondary" onclick={() => goto('/invoices/new')}>+ New Invoice</Button>
        </div>
        {#if subLoading}
          <div class="flex justify-center py-8"><Spinner /></div>
        {:else if subItems.length === 0}
          <p class="text-sm text-gray-400 py-6 text-center">No invoices linked to this work order.</p>
        {:else}
          <div class="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
            {#each subItems as inv}
              <a href="/invoices/{inv.id}" class="flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors">
                <div>
                  <p class="font-mono text-xs text-amber-700">{inv.invoice_number}</p>
                  <p class="text-sm text-gray-600 mt-0.5">{inv.client_name} · {formatDate(inv.invoice_date)}</p>
                </div>
                <div class="text-right">
                  <p class="font-medium text-sm">{formatCurrency(inv.net_payable)}</p>
                  <p class="text-xs text-gray-400">{inv.status}</p>
                </div>
              </a>
            {/each}
          </div>
        {/if}
      </div>

    {:else if activeTab === 'notes'}
      <div class="max-w-2xl">
        <NoteThread entityType="work_order" entityId={id} />
      </div>
    {/if}
  </div>

  <ConfirmDialog
    bind:open={confirmDelete}
    title="Delete Work Order"
    message="Delete this work order? All related bills, invoices, and notes will also be permanently removed. This cannot be undone."
    confirmLabel="Delete Work Order"
    variant="danger"
    onconfirm={handleDelete}
  />
{/if}
