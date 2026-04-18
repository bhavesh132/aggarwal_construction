<script>
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import Button from '$lib/components/ui/Button.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Select from '$lib/components/ui/Select.svelte';
  import Textarea from '$lib/components/ui/Textarea.svelte';
  import Card from '$lib/components/ui/Card.svelte';

  const STATUS_OPTIONS = [
    { value: 'draft', label: 'Draft' },
    { value: 'in_progress', label: 'In Progress' },
    { value: 'on_hold', label: 'On Hold' },
  ];

  const PRIORITY_OPTIONS = [
    { value: 'low', label: 'Low' },
    { value: 'medium', label: 'Medium' },
    { value: 'high', label: 'High' },
    { value: 'critical', label: 'Critical' },
  ];

  let form = $state({
    title: '', wo_reference: '', tender_id: '', wo_value: '',
    scope_of_work: '', boq_reference: '',
    mobilization_advance_amount: '', completion_percentage: 0,
    priority: 'medium', status: 'draft',
    assigned_engineer_id: '', site_engineer_id: '', foreman_name: '',
    start_date: '', end_date: '',
    location_name: '', location_address: '', location_city: '', location_state: '',
  });

  let saving = $state(false);
  let errors = $state({});
  let tenders = $state([]);
  let users = $state([]);

  onMount(async () => {
    try {
      const [tr, ur] = await Promise.all([
        api.get('/tenders', { params: { limit: 100, status: 'won' } }),
        api.get('/users', { params: { limit: 100, is_active: true } }),
      ]);
      tenders = (tr.data || []).map(t => ({ value: t.id, label: `${t.tender_ref} – ${t.title}` }));
      users = (ur.data || []).map(u => ({ value: u.id, label: `${u.full_name} (${u.role})` }));
    } catch {}
  });

  async function handleSubmit(e) {
    e.preventDefault();
    saving = true;
    errors = {};
    try {
      const payload = { ...form };
      payload.wo_value = Number(payload.wo_value);
      if (!payload.tender_id) payload.tender_id = null;
      if (!payload.assigned_engineer_id) payload.assigned_engineer_id = null;
      if (!payload.site_engineer_id) payload.site_engineer_id = null;
      ['mobilization_advance_amount'].forEach(k => { if (payload[k] === '') payload[k] = null; });
      ['start_date','end_date'].forEach(k => { if (!payload[k]) payload[k] = null; });
      ['wo_reference','scope_of_work','boq_reference','foreman_name','location_name','location_address','location_city','location_state'].forEach(k => {
        if (payload[k] === '') payload[k] = null;
      });

      const res = await api.post('/work-orders', payload);
      toast.success('Work order created');
      goto(`/work-orders/${res.data.id}`);
    } catch (err) {
      if (err?.error?.fields) errors = err.error.fields;
      toast.error(err?.error?.message || 'Failed to create work order');
    } finally {
      saving = false;
    }
  }
</script>

<div class="space-y-5 max-w-3xl">
  <div class="flex items-center gap-3">
    <a href="/work-orders" class="text-gray-400 hover:text-gray-600">
      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
      </svg>
    </a>
    <h2 class="text-xl font-bold text-gray-900">New Work Order</h2>
  </div>

  <form onsubmit={handleSubmit} class="space-y-5">
    <Card title="Basic Information">
      <div class="grid grid-cols-2 gap-4">
        <Input id="title" label="Title *" bind:value={form.title} required error={errors.title} class="col-span-2" />
        <Input id="wo_reference" label="Authority WO Reference" bind:value={form.wo_reference} error={errors.wo_reference} />
        <Input id="wo_value" label="WO Value (₹) *" bind:value={form.wo_value} type="number" required error={errors.wo_value} />
        <Select id="status" label="Status" bind:value={form.status} options={STATUS_OPTIONS} />
        <Select id="priority" label="Priority" bind:value={form.priority} options={PRIORITY_OPTIONS} />
        <div class="col-span-2">
          <Select
            id="tender_id" label="Linked Tender (optional)"
            bind:value={form.tender_id}
            options={tenders}
            placeholder="Not linked to a tender"
          />
        </div>
      </div>
    </Card>

    <Card title="Scope & Details">
      <div class="grid grid-cols-2 gap-4">
        <Textarea id="scope_of_work" label="Scope of Work" bind:value={form.scope_of_work} rows={4} class="col-span-2" />
        <Input id="boq_reference" label="BOQ Reference" bind:value={form.boq_reference} />
        <Input id="mobilization_advance_amount" label="Mob. Advance Amount (₹)" bind:value={form.mobilization_advance_amount} type="number" />
        <div class="col-span-2">
          <label class="block text-sm font-medium text-gray-700 mb-1">Completion % <span class="text-gray-400 font-normal">({form.completion_percentage}%)</span></label>
          <input type="range" bind:value={form.completion_percentage} min="0" max="100" step="5" class="w-full accent-amber-600" />
        </div>
      </div>
    </Card>

    <Card title="Dates">
      <div class="grid grid-cols-2 gap-4">
        <Input id="start_date" label="Start Date" bind:value={form.start_date} type="date" />
        <Input id="end_date" label="End Date" bind:value={form.end_date} type="date" />
      </div>
    </Card>

    <Card title="Assignment">
      <div class="grid grid-cols-2 gap-4">
        <Select id="assigned_engineer_id" label="Assigned Engineer" bind:value={form.assigned_engineer_id} options={users} placeholder="Select engineer…" />
        <Select id="site_engineer_id" label="Site Engineer" bind:value={form.site_engineer_id} options={users} placeholder="Select engineer…" />
        <Input id="foreman_name" label="Foreman Name" bind:value={form.foreman_name} class="col-span-2" />
      </div>
    </Card>

    <Card title="Location">
      <div class="grid grid-cols-2 gap-4">
        <Input id="location_name" label="Location Name" bind:value={form.location_name} />
        <Input id="location_state" label="State" bind:value={form.location_state} />
        <Input id="location_city" label="City" bind:value={form.location_city} />
        <Textarea id="location_address" label="Full Address" bind:value={form.location_address} rows={2} class="col-span-2" />
      </div>
    </Card>

    <div class="flex gap-3">
      <Button type="submit" loading={saving}>Create Work Order</Button>
      <Button type="button" variant="secondary" onclick={() => goto('/work-orders')}>Cancel</Button>
    </div>
  </form>
</div>
