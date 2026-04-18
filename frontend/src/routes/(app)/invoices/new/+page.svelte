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

  let tenders = $state([]);
  let workOrders = $state([]);

  let form = $state({
    running_bill_number: '',
    tender_id: '',
    work_order_id: '',
    client_name: '',
    client_gstin: '',
    billing_address: '',
    invoice_date: new Date().toISOString().split('T')[0],
    due_date: '',
    period_from: '',
    period_to: '',
    measurement_book_number: '',
    amount: '',
    cgst_rate: 0,
    cgst_amount: 0,
    sgst_rate: 0,
    sgst_amount: 0,
    igst_rate: 0,
    igst_amount: 0,
    tds_rate: 0,
    tds_amount: 0,
    retention_pct: 0,
    retention_amount: 0,
    mob_advance_deduction: 0,
    other_deductions: 0,
    other_deductions_narration: '',
    gross_amount: '',
    net_payable: '',
    status: 'draft',
  });

  let loading = $state(false);
  let errors = $state({});

  onMount(async () => {
    try {
      const [tRes, woRes] = await Promise.all([
        api.get('/tenders', { params: { limit: 100 } }).catch(() => ({ data: [] })),
        api.get('/work-orders', { params: { limit: 100 } }).catch(() => ({ data: [] })),
      ]);
      tenders = tRes.data;
      workOrders = woRes.data;
    } catch {}
  });

  function recalc() {
    const base = Number(form.amount) || 0;
    const cgst = Number(form.cgst_amount) || 0;
    const sgst = Number(form.sgst_amount) || 0;
    const igst = Number(form.igst_amount) || 0;
    const gross = base + cgst + sgst + igst;
    form.gross_amount = gross.toFixed(2);

    const tds = Number(form.tds_amount) || 0;
    const retention = Number(form.retention_amount) || 0;
    const mob = Number(form.mob_advance_deduction) || 0;
    const other = Number(form.other_deductions) || 0;
    form.net_payable = Math.max(0, gross - tds - retention - mob - other).toFixed(2);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    loading = true;
    errors = {};
    try {
      const payload = { ...form };
      ['tender_id', 'work_order_id', 'due_date', 'period_from', 'period_to',
       'client_gstin', 'billing_address', 'measurement_book_number', 'other_deductions_narration'
      ].forEach((k) => { if (!payload[k]) payload[k] = null; });
      ['running_bill_number', 'amount', 'gross_amount', 'net_payable', 'cgst_rate', 'cgst_amount',
       'sgst_rate', 'sgst_amount', 'igst_rate', 'igst_amount', 'tds_rate', 'tds_amount',
       'retention_pct', 'retention_amount', 'mob_advance_deduction', 'other_deductions'
      ].forEach((k) => { payload[k] = Number(payload[k]) || 0; });
      if (!payload.running_bill_number) payload.running_bill_number = null;

      const res = await api.post('/invoices', payload);
      toast.success(`Invoice ${res.data.invoice_number} created`);
      goto(`/invoices/${res.data.id}`);
    } catch (err) {
      if (err?.error?.fields) errors = err.error.fields;
      toast.error(err?.error?.message || 'Failed to create invoice');
    } finally {
      loading = false;
    }
  }

  const STATUS_OPTIONS = [
    { value: 'draft', label: 'Draft' },
    { value: 'submitted', label: 'Submitted' },
  ];

  const tenderOptions = $derived(tenders.map((t) => ({ value: t.id, label: `${t.tender_ref} — ${t.title}` })));
  const woOptions = $derived(workOrders.map((w) => ({ value: w.id, label: `${w.wo_number} — ${w.title}` })));
</script>

<div class="max-w-3xl space-y-6">
  <div class="flex items-center gap-3">
    <a href="/invoices" class="text-gray-400 hover:text-gray-600">
      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
      </svg>
    </a>
    <h2 class="text-xl font-bold text-gray-900">New Invoice</h2>
  </div>

  <form onsubmit={handleSubmit} class="space-y-5">
    <!-- Client -->
    <Card title="Client Details">
      <div class="grid grid-cols-2 gap-4">
        <Input id="client_name" label="Client Name" bind:value={form.client_name} required error={errors.client_name} class="col-span-2" />
        <Input id="client_gstin" label="Client GSTIN" bind:value={form.client_gstin} />
        <Input id="running_bill_number" label="Running Bill Number" bind:value={form.running_bill_number} type="number" placeholder="Optional" />
        <Textarea id="billing_address" label="Billing Address" bind:value={form.billing_address} rows={2} class="col-span-2" />
      </div>
    </Card>

    <!-- Linkage -->
    <Card title="Linked To (optional)">
      <div class="grid grid-cols-2 gap-4">
        <Select id="tender_id" label="Tender" bind:value={form.tender_id} options={tenderOptions} placeholder="None" />
        <Select id="work_order_id" label="Work Order" bind:value={form.work_order_id} options={woOptions} placeholder="None" />
      </div>
    </Card>

    <!-- Dates -->
    <Card title="Invoice Details">
      <div class="grid grid-cols-2 gap-4">
        <Select id="status" label="Status" bind:value={form.status} options={STATUS_OPTIONS} />
        <Input id="invoice_date" label="Invoice Date" bind:value={form.invoice_date} type="date" required />
        <Input id="due_date" label="Due Date" bind:value={form.due_date} type="date" />
        <Input id="measurement_book_number" label="Measurement Book #" bind:value={form.measurement_book_number} />
        <Input id="period_from" label="Work Period From" bind:value={form.period_from} type="date" />
        <Input id="period_to" label="Work Period To" bind:value={form.period_to} type="date" />
      </div>
    </Card>

    <!-- Amounts -->
    <Card title="Amount & Tax">
      <div class="grid grid-cols-3 gap-4">
        <Input id="amount" label="Work Value / Base Amount (₹)" bind:value={form.amount} type="number" required error={errors.amount} oninput={recalc} />

        <div class="col-span-3 grid grid-cols-3 gap-4 pt-2 border-t border-gray-100">
          <div class="text-xs font-semibold text-gray-500 uppercase tracking-wide col-span-3">GST</div>
          <Input id="cgst_rate" label="CGST Rate (%)" bind:value={form.cgst_rate} type="number" oninput={recalc} />
          <Input id="cgst_amount" label="CGST Amount (₹)" bind:value={form.cgst_amount} type="number" oninput={recalc} />
          <div></div>
          <Input id="sgst_rate" label="SGST Rate (%)" bind:value={form.sgst_rate} type="number" oninput={recalc} />
          <Input id="sgst_amount" label="SGST Amount (₹)" bind:value={form.sgst_amount} type="number" oninput={recalc} />
          <div></div>
          <Input id="igst_rate" label="IGST Rate (%)" bind:value={form.igst_rate} type="number" oninput={recalc} />
          <Input id="igst_amount" label="IGST Amount (₹)" bind:value={form.igst_amount} type="number" oninput={recalc} />
          <div></div>
        </div>

        <div class="col-span-3 pt-2 border-t border-gray-100">
          <Input id="gross_amount" label="Gross Amount (₹)" bind:value={form.gross_amount} type="number" required error={errors.gross_amount} />
          <p class="text-xs text-gray-400 mt-1">= Base + GST (auto-calculated)</p>
        </div>

        <div class="col-span-3 grid grid-cols-3 gap-4 pt-2 border-t border-gray-100">
          <div class="text-xs font-semibold text-gray-500 uppercase tracking-wide col-span-3">Deductions</div>
          <Input id="tds_rate" label="TDS Rate (%)" bind:value={form.tds_rate} type="number" oninput={recalc} />
          <Input id="tds_amount" label="TDS Amount (₹)" bind:value={form.tds_amount} type="number" oninput={recalc} />
          <div></div>
          <Input id="retention_pct" label="Retention (%)" bind:value={form.retention_pct} type="number" oninput={recalc} />
          <Input id="retention_amount" label="Retention Amount (₹)" bind:value={form.retention_amount} type="number" oninput={recalc} />
          <div></div>
          <Input id="mob_advance_deduction" label="Mob. Advance Deduction (₹)" bind:value={form.mob_advance_deduction} type="number" oninput={recalc} />
          <Input id="other_deductions" label="Other Deductions (₹)" bind:value={form.other_deductions} type="number" oninput={recalc} />
          <Input id="other_deductions_narration" label="Deduction Reason" bind:value={form.other_deductions_narration} />
        </div>

        <div class="col-span-3 pt-2 border-t border-gray-100">
          <Input id="net_payable" label="Net Payable (₹)" bind:value={form.net_payable} type="number" required error={errors.net_payable} />
          <p class="text-xs text-gray-400 mt-1">= Gross − TDS − Retention − Mob Advance − Other Deductions</p>
        </div>
      </div>
    </Card>

    <div class="flex justify-end gap-3">
      <Button variant="secondary" onclick={() => goto('/invoices')}>Cancel</Button>
      <Button type="submit" {loading}>Create Invoice</Button>
    </div>
  </form>
</div>
