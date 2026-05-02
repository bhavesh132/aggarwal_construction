<script>
  import { goto } from '$app/navigation';
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import Button from '$lib/components/ui/Button.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Select from '$lib/components/ui/Select.svelte';
  import Card from '$lib/components/ui/Card.svelte';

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

  const CONDITION_OPTIONS = [
    { value: 'new', label: 'New' },
    { value: 'good', label: 'Good' },
    { value: 'fair', label: 'Fair' },
    { value: 'poor', label: 'Poor' },
  ];

  const STATUS_OPTIONS = [
    { value: 'available', label: 'Available' },
    { value: 'in_maintenance', label: 'In Maintenance' },
  ];

  let form = $state({
    asset_code: '',
    name: '',
    description: '',
    category: '',
    make: '',
    model: '',
    serial_number: '',
    purchase_date: '',
    purchase_cost: '',
    vendor_name: '',
    vendor_invoice_number: '',
    depreciation_rate_pct: '',
    current_value: '',
    insurance_policy_number: '',
    insurance_company: '',
    insurance_expiry_date: '',
    last_service_date: '',
    next_service_due: '',
    service_interval_days: '',
    service_notes: '',
    condition: 'good',
    status: 'available',
    current_location: '',
  });

  let loading = $state(false);
  let errors = $state({});

  async function handleSubmit(e) {
    e.preventDefault();
    loading = true;
    errors = {};
    try {
      const payload = { ...form };
      Object.keys(payload).forEach((k) => {
        if (typeof payload[k] === 'string' && payload[k] === '') payload[k] = null;
      });
      if (form.purchase_cost) payload.purchase_cost = Number(form.purchase_cost);
      if (form.depreciation_rate_pct) payload.depreciation_rate_pct = Number(form.depreciation_rate_pct);
      if (form.current_value) payload.current_value = Number(form.current_value);
      if (form.service_interval_days) payload.service_interval_days = Number(form.service_interval_days);

      const res = await api.post('/hardware', payload);
      toast.success('Hardware item created');
      goto(`/hardware/${res.data.id}`);
    } catch (err) {
      if (err?.error?.details) {
        err.error.details.forEach((d) => { errors[d.field] = d.message; });
      }
      toast.error(err?.error?.message || 'Failed to create hardware item');
    } finally {
      loading = false;
    }
  }
</script>

<div class="max-w-3xl space-y-6">
  <div class="flex items-center gap-3">
    <button onclick={() => goto('/hardware')} class="text-gray-400 hover:text-gray-600 transition-colors">
      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
      </svg>
    </button>
    <h2 class="text-xl font-bold text-gray-900">Add Equipment / Tool</h2>
  </div>

  <form onsubmit={handleSubmit} class="space-y-5">
    <Card title="Basic Details">
      <div class="grid grid-cols-2 gap-4">
        <Input id="asset_code" label="Asset Code *" bind:value={form.asset_code} required
          placeholder="e.g. HW-001" error={errors.asset_code} />
        <Input id="name" label="Name *" bind:value={form.name} required
          placeholder="Tool or equipment name" error={errors.name} class="col-span-2" />
        <Select id="category" label="Category *" bind:value={form.category}
          options={CATEGORY_OPTIONS} required error={errors.category} />
        <Input id="make" label="Make" bind:value={form.make} placeholder="e.g. Bosch" />
        <Input id="model" label="Model" bind:value={form.model} placeholder="e.g. GBH 2-26" />
        <Input id="serial_number" label="Serial Number" bind:value={form.serial_number} />
        <Select id="condition" label="Condition" bind:value={form.condition}
          options={CONDITION_OPTIONS} />
        <Select id="status" label="Initial Status" bind:value={form.status}
          options={STATUS_OPTIONS} />
        <Input id="current_location" label="Current Location" bind:value={form.current_location}
          placeholder="e.g. Site A, Store Room" class="col-span-2" />
        <Input id="description" label="Description" bind:value={form.description}
          placeholder="Optional notes" class="col-span-2" />
      </div>
    </Card>

    <Card title="Purchase & Financials">
      <div class="grid grid-cols-2 gap-4">
        <Input id="purchase_date" label="Purchase Date" bind:value={form.purchase_date} type="date" />
        <Input id="purchase_cost" label="Purchase Cost (₹)" bind:value={form.purchase_cost}
          type="number" step="0.01" min="0" />
        <Input id="vendor_name" label="Vendor / Supplier" bind:value={form.vendor_name}
          placeholder="Vendor name" />
        <Input id="vendor_invoice_number" label="Invoice Number" bind:value={form.vendor_invoice_number} />
        <Input id="depreciation_rate_pct" label="Depreciation Rate (% p.a.)" bind:value={form.depreciation_rate_pct}
          type="number" step="0.01" min="0" max="100" />
        <Input id="current_value" label="Current Book Value (₹)" bind:value={form.current_value}
          type="number" step="0.01" min="0" />
      </div>
    </Card>

    <Card title="Insurance">
      <div class="grid grid-cols-2 gap-4">
        <Input id="insurance_policy_number" label="Policy Number" bind:value={form.insurance_policy_number} />
        <Input id="insurance_company" label="Insurance Company" bind:value={form.insurance_company} />
        <Input id="insurance_expiry_date" label="Expiry Date" bind:value={form.insurance_expiry_date} type="date" />
      </div>
    </Card>

    <Card title="Service Schedule">
      <div class="grid grid-cols-2 gap-4">
        <Input id="last_service_date" label="Last Service Date" bind:value={form.last_service_date} type="date" />
        <Input id="next_service_due" label="Next Service Due" bind:value={form.next_service_due} type="date" />
        <Input id="service_interval_days" label="Service Interval (days)" bind:value={form.service_interval_days}
          type="number" min="1" />
        <Input id="service_notes" label="Service Notes" bind:value={form.service_notes}
          placeholder="Notes on servicing" class="col-span-2" />
      </div>
    </Card>

    <div class="flex justify-end gap-3">
      <Button variant="secondary" onclick={() => goto('/hardware')}>Cancel</Button>
      <Button type="submit" {loading}>Create Equipment</Button>
    </div>
  </form>
</div>
