<script>
  import { goto } from '$app/navigation';
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import Button from '$lib/components/ui/Button.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Select from '$lib/components/ui/Select.svelte';
  import Card from '$lib/components/ui/Card.svelte';

  const CATEGORY_OPTIONS = [
    { value: 'cement', label: 'Cement' },
    { value: 'steel', label: 'Steel' },
    { value: 'aggregate', label: 'Aggregate' },
    { value: 'bricks', label: 'Bricks' },
    { value: 'sand', label: 'Sand' },
    { value: 'timber', label: 'Timber' },
    { value: 'pipes', label: 'Pipes' },
    { value: 'electrical', label: 'Electrical' },
    { value: 'plumbing', label: 'Plumbing' },
    { value: 'paint', label: 'Paint' },
    { value: 'hardware', label: 'Hardware' },
    { value: 'safety', label: 'Safety' },
    { value: 'consumable', label: 'Consumable' },
    { value: 'others', label: 'Others' },
  ];

  const UNIT_OPTIONS = [
    { value: 'kg', label: 'kg' },
    { value: 'MT', label: 'MT (Metric Ton)' },
    { value: 'm', label: 'm (Metre)' },
    { value: 'm2', label: 'm² (Sq. Metre)' },
    { value: 'm3', label: 'm³ (Cu. Metre)' },
    { value: 'pcs', label: 'pcs (Pieces)' },
    { value: 'bag', label: 'bag' },
    { value: 'litre', label: 'litre' },
    { value: 'cubic_feet', label: 'cubic feet' },
    { value: 'running_metre', label: 'running metre' },
  ];

  let form = $state({
    item_code: '',
    name: '',
    description: '',
    category: '',
    sub_category: '',
    brand: '',
    unit: '',
    unit_cost: '',
    hsn_code: '',
    cgst_rate: '0',
    sgst_rate: '0',
    igst_rate: '0',
    reorder_level: '0',
    max_stock_level: '',
    storage_location: '',
    is_active: true,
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
      payload.unit_cost = Number(form.unit_cost);
      payload.cgst_rate = Number(form.cgst_rate) || 0;
      payload.sgst_rate = Number(form.sgst_rate) || 0;
      payload.igst_rate = Number(form.igst_rate) || 0;
      payload.reorder_level = Number(form.reorder_level) || 0;
      if (form.max_stock_level) payload.max_stock_level = Number(form.max_stock_level);

      const res = await api.post('/stock', payload);
      toast.success('Stock item created');
      goto(`/stock/${res.data.id}`);
    } catch (err) {
      if (err?.error?.details) {
        err.error.details.forEach((d) => { errors[d.field] = d.message; });
      }
      toast.error(err?.error?.message || 'Failed to create stock item');
    } finally {
      loading = false;
    }
  }
</script>

<div class="max-w-3xl space-y-6">
  <div class="flex items-center gap-3">
    <button onclick={() => goto('/stock')} class="text-gray-400 hover:text-gray-600 transition-colors">
      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
      </svg>
    </button>
    <h2 class="text-xl font-bold text-gray-900">Add Stock Item</h2>
  </div>

  <form onsubmit={handleSubmit} class="space-y-5">
    <Card title="Basic Details">
      <div class="grid grid-cols-2 gap-4">
        <Input id="item_code" label="Item Code *" bind:value={form.item_code} required
          placeholder="e.g. STL-001" error={errors.item_code} />
        <Input id="name" label="Item Name *" bind:value={form.name} required
          placeholder="Full item name" error={errors.name} class="col-span-2" />
        <Select id="category" label="Category *" bind:value={form.category}
          options={CATEGORY_OPTIONS} required error={errors.category} />
        <Input id="sub_category" label="Sub-Category" bind:value={form.sub_category}
          placeholder="e.g. TMT Bars" />
        <Input id="brand" label="Brand" bind:value={form.brand} placeholder="e.g. TISCO" />
        <Select id="unit" label="Unit *" bind:value={form.unit}
          options={UNIT_OPTIONS} required error={errors.unit} />
        <Input id="unit_cost" label="Unit Cost (₹) *" bind:value={form.unit_cost}
          type="number" step="0.01" min="0.01" required error={errors.unit_cost} />
        <Input id="description" label="Description" bind:value={form.description}
          placeholder="Optional description" class="col-span-2" />
      </div>
    </Card>

    <Card title="Stock Levels">
      <div class="grid grid-cols-2 gap-4">
        <Input id="reorder_level" label="Reorder Level" bind:value={form.reorder_level}
          type="number" step="0.0001" min="0" hint="Alert when stock falls below this" />
        <Input id="max_stock_level" label="Max Stock Level" bind:value={form.max_stock_level}
          type="number" step="0.0001" min="0" />
        <Input id="storage_location" label="Storage Location" bind:value={form.storage_location}
          placeholder="e.g. Warehouse A, Rack 3" class="col-span-2" />
      </div>
    </Card>

    <Card title="GST / Tax">
      <div class="grid grid-cols-3 gap-4">
        <Input id="hsn_code" label="HSN Code" bind:value={form.hsn_code}
          placeholder="e.g. 7213" />
        <Input id="cgst_rate" label="CGST Rate (%)" bind:value={form.cgst_rate}
          type="number" step="0.01" min="0" max="100" />
        <Input id="sgst_rate" label="SGST Rate (%)" bind:value={form.sgst_rate}
          type="number" step="0.01" min="0" max="100" />
        <Input id="igst_rate" label="IGST Rate (%)" bind:value={form.igst_rate}
          type="number" step="0.01" min="0" max="100" />
      </div>
    </Card>

    <div class="flex justify-end gap-3">
      <Button variant="secondary" onclick={() => goto('/stock')}>Cancel</Button>
      <Button type="submit" {loading}>Create Item</Button>
    </div>
  </form>
</div>
