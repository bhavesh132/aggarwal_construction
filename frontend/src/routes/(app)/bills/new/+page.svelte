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

  const CATEGORY_OPTIONS = [
    { value: 'material', label: 'Material' },
    { value: 'labour', label: 'Labour' },
    { value: 'equipment', label: 'Equipment' },
    { value: 'overhead', label: 'Overhead' },
    { value: 'professional_fee', label: 'Professional Fee' },
    { value: 'utility', label: 'Utility' },
    { value: 'other', label: 'Other' },
  ];

  let vendors = $state([]);
  let tenders = $state([]);
  let workOrders = $state([]);

  let form = $state({
    vendor_id: '',
    vendor_name: '',
    vendor_gstin: '',
    vendor_pan: '',
    vendor_invoice_number: '',
    tender_id: '',
    work_order_id: '',
    bill_date: new Date().toISOString().split('T')[0],
    due_date: '',
    receipt_date: '',
    category: '',
    narration: '',
    amount: '',
    cgst_rate: 0,
    cgst_amount: 0,
    sgst_rate: 0,
    sgst_amount: 0,
    igst_rate: 0,
    igst_amount: 0,
    tds_rate: 0,
    tds_amount: 0,
    other_deductions: 0,
    other_deductions_narration: '',
    total_amount: '',
  });

  let loading = $state(false);
  let errors = $state({});

  onMount(async () => {
    try {
      const [vRes, tRes, woRes] = await Promise.all([
        api.get('/vendors', { params: { limit: 100 } }),
        api.get('/tenders', { params: { limit: 100 } }).catch(() => ({ data: [] })),
        api.get('/work-orders', { params: { limit: 100 } }).catch(() => ({ data: [] })),
      ]);
      vendors = vRes.data;
      tenders = tRes.data;
      workOrders = woRes.data;
    } catch {}
  });

  // Auto-fill vendor name when vendor_id selected
  function onVendorChange() {
    const v = vendors.find((v) => v.id === form.vendor_id);
    if (v) {
      form.vendor_name = v.name;
      form.vendor_gstin = v.gstin || '';
      form.vendor_pan = v.pan_number || '';
    }
  }

  // Auto-calculate total
  function recalcTotal() {
    const base = Number(form.amount) || 0;
    const cgst = Number(form.cgst_amount) || 0;
    const sgst = Number(form.sgst_amount) || 0;
    const igst = Number(form.igst_amount) || 0;
    const tds = Number(form.tds_amount) || 0;
    const other = Number(form.other_deductions) || 0;
    form.total_amount = (base + cgst + sgst + igst - tds - other).toFixed(2);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    loading = true;
    errors = {};
    try {
      const payload = { ...form };
      ['vendor_id', 'tender_id', 'work_order_id', 'due_date', 'receipt_date', 'narration',
       'vendor_gstin', 'vendor_pan', 'vendor_invoice_number', 'other_deductions_narration'
      ].forEach((k) => {
        if (!payload[k]) payload[k] = null;
      });
      ['amount', 'total_amount', 'cgst_rate', 'cgst_amount', 'sgst_rate', 'sgst_amount',
       'igst_rate', 'igst_amount', 'tds_rate', 'tds_amount', 'other_deductions'
      ].forEach((k) => {
        payload[k] = Number(payload[k]) || 0;
      });

      const res = await api.post('/bills', payload);
      toast.success(`Bill ${res.data.bill_number} created`);
      goto(`/bills/${res.data.id}`);
    } catch (err) {
      if (err?.error?.fields) errors = err.error.fields;
      toast.error(err?.error?.message || 'Failed to create bill');
    } finally {
      loading = false;
    }
  }

  const vendorOptions = $derived(vendors.map((v) => ({ value: v.id, label: `${v.name} (${v.vendor_code})` })));
  const tenderOptions = $derived(tenders.map((t) => ({ value: t.id, label: `${t.tender_ref} — ${t.title}` })));
  const woOptions = $derived(workOrders.map((w) => ({ value: w.id, label: `${w.wo_number} — ${w.title}` })));
</script>

<div class="max-w-3xl space-y-6">
  <div class="flex items-center gap-3">
    <a href="/bills" class="text-gray-400 hover:text-gray-600">
      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
      </svg>
    </a>
    <h2 class="text-xl font-bold text-gray-900">Add Bill</h2>
  </div>

  <form onsubmit={handleSubmit} class="space-y-5">
    <!-- Vendor -->
    <Card title="Vendor Details">
      <div class="grid grid-cols-2 gap-4">
        <Select
          id="vendor_id"
          label="Vendor (optional)"
          bind:value={form.vendor_id}
          options={vendorOptions}
          placeholder="Select vendor..."
          class="col-span-2"
          onchange={onVendorChange}
        />
        <Input id="vendor_name" label="Vendor Name" bind:value={form.vendor_name}
          required={!form.vendor_id}
          readonly={!!form.vendor_id}
          hint={form.vendor_id ? 'Auto-filled from selected vendor' : ''}
          error={errors.vendor_name} class="col-span-2" placeholder="Or type manually" />
        <Input id="vendor_gstin" label="Vendor GSTIN" bind:value={form.vendor_gstin} />
        <Input id="vendor_invoice_number" label="Vendor Invoice #" bind:value={form.vendor_invoice_number} />
      </div>
    </Card>

    <!-- Linkage -->
    <Card title="Linked To (optional)">
      <div class="grid grid-cols-2 gap-4">
        <Select id="tender_id" label="Tender" bind:value={form.tender_id} options={tenderOptions} placeholder="None" />
        <Select id="work_order_id" label="Work Order" bind:value={form.work_order_id} options={woOptions} placeholder="None" />
      </div>
    </Card>

    <!-- Basic details -->
    <Card title="Bill Details">
      <div class="grid grid-cols-2 gap-4">
        <Select id="category" label="Category" bind:value={form.category} options={CATEGORY_OPTIONS} required placeholder="Select..." error={errors.category} />
        <Input id="bill_date" label="Bill Date" bind:value={form.bill_date} type="date" required error={errors.bill_date} />
        <Input id="due_date" label="Due Date" bind:value={form.due_date} type="date" />
        <Input id="receipt_date" label="Receipt Date" bind:value={form.receipt_date} type="date" />
        <Textarea id="narration" label="Narration / Description" bind:value={form.narration} rows={2} class="col-span-2" />
      </div>
    </Card>

    <!-- Amounts -->
    <Card title="Amount & Tax">
      <div class="grid grid-cols-3 gap-4">
        <Input id="amount" label="Base Amount (₹)" bind:value={form.amount} type="number" required error={errors.amount} oninput={recalcTotal} />

        <div class="col-span-3 grid grid-cols-3 gap-4 pt-2 border-t border-gray-100">
          <div class="text-xs font-semibold text-gray-500 uppercase tracking-wide col-span-3">GST (choose CGST+SGST for intra-state, IGST for inter-state)</div>
          <Input id="cgst_rate" label="CGST Rate (%)" bind:value={form.cgst_rate} type="number" oninput={recalcTotal} />
          <Input id="cgst_amount" label="CGST Amount (₹)" bind:value={form.cgst_amount} type="number" oninput={recalcTotal} />
          <div></div>
          <Input id="sgst_rate" label="SGST Rate (%)" bind:value={form.sgst_rate} type="number" oninput={recalcTotal} />
          <Input id="sgst_amount" label="SGST Amount (₹)" bind:value={form.sgst_amount} type="number" oninput={recalcTotal} />
          <div></div>
          <Input id="igst_rate" label="IGST Rate (%)" bind:value={form.igst_rate} type="number" oninput={recalcTotal} />
          <Input id="igst_amount" label="IGST Amount (₹)" bind:value={form.igst_amount} type="number" oninput={recalcTotal} />
          <div></div>
        </div>

        <div class="col-span-3 grid grid-cols-3 gap-4 pt-2 border-t border-gray-100">
          <div class="text-xs font-semibold text-gray-500 uppercase tracking-wide col-span-3">Deductions</div>
          <Input id="tds_rate" label="TDS Rate (%)" bind:value={form.tds_rate} type="number" oninput={recalcTotal} />
          <Input id="tds_amount" label="TDS Amount (₹)" bind:value={form.tds_amount} type="number" oninput={recalcTotal} />
          <div></div>
          <Input id="other_deductions" label="Other Deductions (₹)" bind:value={form.other_deductions} type="number" oninput={recalcTotal} />
          <Input id="other_deductions_narration" label="Deduction Reason" bind:value={form.other_deductions_narration} class="col-span-2" />
        </div>

        <div class="col-span-3 pt-2 border-t border-gray-100">
          <Input id="total_amount" label="Total Payable (₹)" bind:value={form.total_amount} type="number" required error={errors.total_amount} />
          <p class="text-xs text-gray-400 mt-1">= Base + GST − TDS − Deductions (auto-calculated)</p>
        </div>
      </div>
    </Card>

    <div class="flex justify-end gap-3">
      <Button variant="secondary" onclick={() => goto('/bills')}>Cancel</Button>
      <Button type="submit" {loading}>Create Bill</Button>
    </div>
  </form>
</div>
