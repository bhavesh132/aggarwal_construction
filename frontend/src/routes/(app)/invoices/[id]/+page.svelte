<script>
  import { page } from '$app/stores';
  import { goto } from '$app/navigation';
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import { user } from '$lib/stores/auth.js';
  import { formatDate, formatCurrency, formatStatus, statusVariant } from '$lib/utils/format.js';
  import Badge from '$lib/components/ui/Badge.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Card from '$lib/components/ui/Card.svelte';
  import Modal from '$lib/components/ui/Modal.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Select from '$lib/components/ui/Select.svelte';
  import ConfirmDialog from '$lib/components/ui/ConfirmDialog.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import NoteThread from '$lib/components/NoteThread.svelte';
  import FileUpload from '$lib/components/ui/FileUpload.svelte';

  const PAYMENT_MODE_OPTIONS = [
    { value: 'cash', label: 'Cash' },
    { value: 'cheque', label: 'Cheque' },
    { value: 'neft', label: 'NEFT' },
    { value: 'rtgs', label: 'RTGS' },
    { value: 'imps', label: 'IMPS' },
    { value: 'upi', label: 'UPI' },
    { value: 'dd', label: 'Demand Draft' },
  ];

  let id = $derived($page.params.id);
  let invoice = $state(null);
  let loading = $state(true);
  let activeTab = $state('details');

  // Record payment modal
  let paymentOpen = $state(false);
  let paymentForm = $state({
    amount_received: '',
    payment_date: new Date().toISOString().split('T')[0],
    payment_mode: '',
    payment_reference: '',
  });
  let paying = $state(false);

  // Delete confirm
  let deleteOpen = $state(false);

  async function loadInvoice() {
    loading = true;
    try {
      const res = await api.get(`/invoices/${id}`);
      invoice = res.data;
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to load invoice');
      goto('/invoices');
    } finally {
      loading = false;
    }
  }

  $effect(() => { if (id) loadInvoice(); });

  async function handleRecordPayment() {
    if (!paymentForm.amount_received || Number(paymentForm.amount_received) <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }
    if (!paymentForm.payment_mode) {
      toast.error('Please select a payment mode');
      return;
    }
    paying = true;
    try {
      const res = await api.post(`/invoices/${id}/record-payment`, {
        amount_received: Number(paymentForm.amount_received),
        payment_date: paymentForm.payment_date,
        payment_mode: paymentForm.payment_mode,
        payment_reference: paymentForm.payment_reference || null,
      });
      invoice = res.data;
      paymentOpen = false;
      toast.success('Payment recorded');
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to record payment');
    } finally {
      paying = false;
    }
  }

  async function handleDelete() {
    try {
      await api.delete(`/invoices/${id}`);
      toast.success('Invoice deleted');
      goto('/invoices');
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to delete invoice');
    }
  }

  const outstanding = $derived(
    invoice ? Math.max(0, Number(invoice.net_payable) - Number(invoice.amount_received || 0)) : 0
  );
  const canRecordPayment = $derived(!['paid', 'cancelled'].includes(invoice?.status));
  const canDelete = $derived(!!invoice);

  function onInvoiceFileUploaded(data) {
    invoice = { ...invoice, drive_file_id: data.drive_file_id };
  }

  function onInvoiceFileDeleted() {
    invoice = { ...invoice, drive_file_id: null };
  }
</script>

{#if loading}
  <div class="flex justify-center py-16"><Spinner /></div>
{:else if invoice}
  <div class="space-y-4">
    <!-- Header -->
    <div class="flex items-start justify-between gap-4">
      <div class="flex items-center gap-3">
        <a href="/invoices" class="text-gray-400 hover:text-gray-600">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
          </svg>
        </a>
        <div>
          <div class="flex items-center gap-2 flex-wrap">
            <h2 class="text-xl font-bold text-gray-900">{invoice.invoice_number}</h2>
            {#if invoice.running_bill_number}
              <span class="text-sm text-gray-400">RB #{invoice.running_bill_number}</span>
            {/if}
            <Badge variant={statusVariant(invoice.status)} value={formatStatus(invoice.status)} />
          </div>
          <p class="text-sm text-gray-500 mt-0.5">{invoice.client_name}</p>
        </div>
      </div>
      <div class="flex items-center gap-2 shrink-0 flex-wrap justify-end">
        {#if canRecordPayment && ['admin', 'manager', 'accountant'].includes($user?.role)}
          <Button onclick={() => { paymentForm.amount_received = outstanding.toFixed(2); paymentOpen = true; }}>
            Record Payment
          </Button>
        {/if}
        {#if canDelete && $user?.role === 'admin'}
          <Button variant="danger" onclick={() => deleteOpen = true}>Delete</Button>
        {/if}
      </div>
    </div>

    <!-- Tabs -->
    <div class="border-b border-gray-200">
      <nav class="-mb-px flex gap-1">
        {#each [{ id: 'details', label: 'Details' }, { id: 'notes', label: 'Notes' }] as tab}
          <button
            onclick={() => activeTab = tab.id}
            class="px-4 py-2.5 text-sm font-medium border-b-2 transition-colors {activeTab === tab.id
              ? 'border-amber-600 text-amber-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'}"
          >
            {tab.label}
          </button>
        {/each}
      </nav>
    </div>

    {#if activeTab === 'details'}
      <div class="grid grid-cols-3 gap-5 max-w-5xl">
        <!-- Invoice info -->
        <Card title="Invoice Information" class="col-span-2">
          <dl class="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
            <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Client</dt><dd class="font-medium mt-0.5">{invoice.client_name}</dd></div>
            <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Client GSTIN</dt><dd class="font-mono mt-0.5">{invoice.client_gstin || '—'}</dd></div>
            <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Invoice Date</dt><dd class="mt-0.5">{formatDate(invoice.invoice_date)}</dd></div>
            <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Due Date</dt><dd class="mt-0.5 {invoice.due_date && new Date(invoice.due_date) < new Date() && invoice.status !== 'paid' ? 'text-red-500 font-medium' : ''}">{formatDate(invoice.due_date)}</dd></div>
            {#if invoice.period_from}
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Work Period</dt><dd class="mt-0.5">{formatDate(invoice.period_from)} — {formatDate(invoice.period_to)}</dd></div>
            {/if}
            {#if invoice.measurement_book_number}
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Measurement Book #</dt><dd class="mt-0.5">{invoice.measurement_book_number}</dd></div>
            {/if}
            {#if invoice.tender_ref}
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Tender</dt><dd class="font-mono mt-0.5">{invoice.tender_ref}</dd></div>
            {/if}
            {#if invoice.wo_number}
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Work Order</dt><dd class="font-mono mt-0.5">{invoice.wo_number}</dd></div>
            {/if}
            {#if invoice.billing_address}
              <div class="col-span-2"><dt class="text-gray-400 text-xs uppercase tracking-wide">Billing Address</dt><dd class="mt-0.5 whitespace-pre-wrap">{invoice.billing_address}</dd></div>
            {/if}
          </dl>
        </Card>

        <!-- Summary card -->
        <Card title="Payment Summary">
          <dl class="space-y-2 text-sm">
            <div class="flex justify-between"><dt class="text-gray-500">Net Payable</dt><dd class="font-semibold">{formatCurrency(invoice.net_payable)}</dd></div>
            <div class="flex justify-between"><dt class="text-gray-500">Received</dt><dd class="text-green-600">{formatCurrency(invoice.amount_received)}</dd></div>
            <div class="flex justify-between pt-2 border-t border-gray-200 font-semibold">
              <dt>Outstanding</dt>
              <dd class="{outstanding > 0 ? 'text-red-600' : 'text-green-600'}">{formatCurrency(outstanding)}</dd>
            </div>
          </dl>
        </Card>

        <!-- Amount breakdown -->
        <Card title="Amount Breakdown" class="col-span-2">
          <dl class="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
            <div class="flex justify-between"><dt class="text-gray-500">Work Value</dt><dd>{formatCurrency(invoice.amount)}</dd></div>
            {#if Number(invoice.cgst_amount) > 0}
              <div class="flex justify-between"><dt class="text-gray-500">CGST ({invoice.cgst_rate}%)</dt><dd>{formatCurrency(invoice.cgst_amount)}</dd></div>
            {/if}
            {#if Number(invoice.sgst_amount) > 0}
              <div class="flex justify-between"><dt class="text-gray-500">SGST ({invoice.sgst_rate}%)</dt><dd>{formatCurrency(invoice.sgst_amount)}</dd></div>
            {/if}
            {#if Number(invoice.igst_amount) > 0}
              <div class="flex justify-between"><dt class="text-gray-500">IGST ({invoice.igst_rate}%)</dt><dd>{formatCurrency(invoice.igst_amount)}</dd></div>
            {/if}
            <div class="flex justify-between font-medium border-t border-gray-100 pt-1 col-span-2"><dt>Gross Amount</dt><dd>{formatCurrency(invoice.gross_amount)}</dd></div>
            {#if Number(invoice.tds_amount) > 0}
              <div class="flex justify-between text-red-600"><dt>TDS ({invoice.tds_rate}%)</dt><dd>−{formatCurrency(invoice.tds_amount)}</dd></div>
            {/if}
            {#if Number(invoice.retention_amount) > 0}
              <div class="flex justify-between text-red-600"><dt>Retention ({invoice.retention_pct}%)</dt><dd>−{formatCurrency(invoice.retention_amount)}</dd></div>
            {/if}
            {#if Number(invoice.mob_advance_deduction) > 0}
              <div class="flex justify-between text-red-600"><dt>Mob. Advance</dt><dd>−{formatCurrency(invoice.mob_advance_deduction)}</dd></div>
            {/if}
            {#if Number(invoice.other_deductions) > 0}
              <div class="flex justify-between text-red-600"><dt>Other Deductions</dt><dd>−{formatCurrency(invoice.other_deductions)}</dd></div>
            {/if}
            <div class="flex justify-between font-semibold text-base border-t border-gray-200 pt-2 col-span-2">
              <dt>Net Payable</dt><dd class="text-amber-700">{formatCurrency(invoice.net_payable)}</dd>
            </div>
          </dl>
        </Card>

        <!-- Payment history -->
        {#if invoice.payment_date}
          <Card title="Last Payment">
            <dl class="space-y-3 text-sm">
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Date</dt><dd class="mt-0.5">{formatDate(invoice.payment_date)}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Mode</dt><dd class="mt-0.5 uppercase">{invoice.payment_mode || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Reference</dt><dd class="font-mono mt-0.5">{invoice.payment_reference || '—'}</dd></div>
            </dl>
          </Card>
        {/if}

        <!-- Document upload -->
        <Card title="Document" class="col-span-3">
          <FileUpload
            label="Invoice Document"
            fileKey={invoice?.drive_file_id}
            uploadUrl={`/api/v1/invoices/${id}/upload`}
            deleteUrl={invoice?.drive_file_id ? `/api/v1/invoices/${id}/file` : null}
            onuploaded={onInvoiceFileUploaded}
            ondeleted={onInvoiceFileDeleted}
          />
        </Card>

        <p class="col-span-3 text-xs text-gray-400">
          Created by {invoice.created_by_name || '—'} on {formatDate(invoice.created_at)} · Updated {formatDate(invoice.updated_at)}
        </p>
      </div>

    {:else if activeTab === 'notes'}
      <div class="max-w-2xl">
        <NoteThread entityType="invoice" entityId={id} />
      </div>
    {/if}
  </div>

  <!-- Record payment modal -->
  <Modal bind:open={paymentOpen} title="Record Payment" size="sm">
    <div class="space-y-4">
      <div class="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm">
        <p class="text-amber-800">Outstanding: <strong>{formatCurrency(outstanding)}</strong></p>
      </div>
      <Input id="amount_received" label="Amount Received (₹)" bind:value={paymentForm.amount_received} type="number" required />
      <Input id="payment_date" label="Payment Date" bind:value={paymentForm.payment_date} type="date" required />
      <Select id="payment_mode" label="Payment Mode" bind:value={paymentForm.payment_mode} options={PAYMENT_MODE_OPTIONS} required placeholder="Select mode..." />
      <Input id="payment_reference" label="Reference / UTR" bind:value={paymentForm.payment_reference} />
    </div>
    {#snippet footer()}
      <Button variant="secondary" onclick={() => paymentOpen = false}>Cancel</Button>
      <Button loading={paying} onclick={handleRecordPayment}>Record Payment</Button>
    {/snippet}
  </Modal>

  <!-- Delete confirm -->
  <ConfirmDialog
    bind:open={deleteOpen}
    title="Delete Invoice"
    message="Delete invoice {invoice.invoice_number}? All related notes will also be permanently removed. This cannot be undone."
    confirmLabel="Delete"
    variant="danger"
    onconfirm={handleDelete}
  />
{/if}
