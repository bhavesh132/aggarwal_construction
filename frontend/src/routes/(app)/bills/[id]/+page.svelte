<script>
  import { page } from '$app/stores';
  import { goto } from '$app/navigation';
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import { user } from '$lib/stores/auth.js';
  import { formatDate, formatCurrency, formatStatus, statusVariant, formatBillCategory } from '$lib/utils/format.js';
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
  let bill = $state(null);
  let loading = $state(true);
  let activeTab = $state('details');

  // Approve modal
  let approveOpen = $state(false);
  let approving = $state(false);

  // Mark paid modal
  let paidOpen = $state(false);
  let paidForm = $state({ payment_date: new Date().toISOString().split('T')[0], payment_mode: '', payment_reference: '', bank_name: '' });
  let paying = $state(false);

  // Delete confirm
  let deleteOpen = $state(false);

  async function loadBill() {
    loading = true;
    try {
      const res = await api.get(`/bills/${id}`);
      bill = res.data;
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to load bill');
      goto('/bills');
    } finally {
      loading = false;
    }
  }

  $effect(() => { if (id) loadBill(); });

  async function handleApprove() {
    approving = true;
    try {
      const res = await api.post(`/bills/${id}/approve`, {});
      bill = res.data;
      approveOpen = false;
      toast.success('Bill approved');
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to approve bill');
    } finally {
      approving = false;
    }
  }

  async function handleMarkPaid() {
    if (!paidForm.payment_mode) {
      toast.error('Please select a payment mode');
      return;
    }
    paying = true;
    try {
      await api.post(`/bills/${id}/mark-paid`, {
        payment_date: paidForm.payment_date,
        payment_mode: paidForm.payment_mode,
        payment_reference: paidForm.payment_reference || null,
        bank_name: paidForm.bank_name || null,
      });
      paidOpen = false;
      await loadBill();
      toast.success('Bill marked as paid');
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to mark as paid');
    } finally {
      paying = false;
    }
  }

  async function handleDelete() {
    try {
      await api.delete(`/bills/${id}`);
      toast.success('Bill deleted');
      goto('/bills');
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to delete bill');
    }
  }

  const canApprove = $derived(bill?.status === 'pending');
  const canMarkPaid = $derived(['pending', 'approved'].includes(bill?.status));
  const canDelete = $derived(!!bill);

  function onBillFileUploaded(data) {
    bill = { ...bill, drive_file_id: data.drive_file_id };
  }

  function onBillFileDeleted() {
    bill = { ...bill, drive_file_id: null };
  }
</script>

{#if loading}
  <div class="flex justify-center py-16"><Spinner /></div>
{:else if bill}
  <div class="space-y-4">
    <!-- Header -->
    <div class="flex items-start justify-between gap-4">
      <div class="flex items-center gap-3">
        <a href="/bills" class="text-gray-400 hover:text-gray-600">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
          </svg>
        </a>
        <div>
          <div class="flex items-center gap-2 flex-wrap">
            <h2 class="text-xl font-bold text-gray-900">{bill.bill_number}</h2>
            <Badge variant={statusVariant(bill.status)} value={formatStatus(bill.status)} />
          </div>
          <p class="text-sm text-gray-500 mt-0.5">{bill.vendor_name}</p>
        </div>
      </div>
      <div class="flex items-center gap-2 shrink-0 flex-wrap justify-end">
        {#if canApprove && ['admin', 'manager'].includes($user?.role)}
          <Button variant="secondary" onclick={() => approveOpen = true}>Approve</Button>
        {/if}
        {#if canMarkPaid && ['admin', 'manager', 'accountant'].includes($user?.role)}
          <Button onclick={() => paidOpen = true}>Mark Paid</Button>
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
        <!-- Vendor & basic -->
        <Card title="Bill Information" class="col-span-2">
          <dl class="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
            <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Vendor</dt><dd class="font-medium mt-0.5">{bill.vendor_name}</dd></div>
            <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Vendor Invoice #</dt><dd class="font-mono mt-0.5">{bill.vendor_invoice_number || '—'}</dd></div>
            <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Category</dt><dd class="mt-0.5">{formatBillCategory(bill.category)}</dd></div>
            <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Bill Date</dt><dd class="mt-0.5">{formatDate(bill.bill_date)}</dd></div>
            <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Due Date</dt><dd class="mt-0.5 {bill.due_date && new Date(bill.due_date) < new Date() && bill.status !== 'paid' ? 'text-red-500 font-medium' : ''}">{formatDate(bill.due_date)}</dd></div>
            <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Receipt Date</dt><dd class="mt-0.5">{formatDate(bill.receipt_date)}</dd></div>
            {#if bill.tender_ref}
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Tender</dt><dd class="font-mono mt-0.5">{bill.tender_ref}</dd></div>
            {/if}
            {#if bill.wo_number}
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Work Order</dt><dd class="font-mono mt-0.5">{bill.wo_number}</dd></div>
            {/if}
            {#if bill.narration}
              <div class="col-span-2"><dt class="text-gray-400 text-xs uppercase tracking-wide">Narration</dt><dd class="mt-0.5">{bill.narration}</dd></div>
            {/if}
          </dl>
        </Card>

        <!-- Amounts -->
        <Card title="Amount Breakdown">
          <dl class="space-y-2 text-sm">
            <div class="flex justify-between"><dt class="text-gray-500">Base Amount</dt><dd class="font-medium">{formatCurrency(bill.amount)}</dd></div>
            {#if Number(bill.cgst_amount) > 0}
              <div class="flex justify-between"><dt class="text-gray-500">CGST ({bill.cgst_rate}%)</dt><dd>{formatCurrency(bill.cgst_amount)}</dd></div>
            {/if}
            {#if Number(bill.sgst_amount) > 0}
              <div class="flex justify-between"><dt class="text-gray-500">SGST ({bill.sgst_rate}%)</dt><dd>{formatCurrency(bill.sgst_amount)}</dd></div>
            {/if}
            {#if Number(bill.igst_amount) > 0}
              <div class="flex justify-between"><dt class="text-gray-500">IGST ({bill.igst_rate}%)</dt><dd>{formatCurrency(bill.igst_amount)}</dd></div>
            {/if}
            {#if Number(bill.tds_amount) > 0}
              <div class="flex justify-between text-red-600"><dt>TDS ({bill.tds_rate}%)</dt><dd>−{formatCurrency(bill.tds_amount)}</dd></div>
            {/if}
            {#if Number(bill.other_deductions) > 0}
              <div class="flex justify-between text-red-600"><dt>Other Deductions</dt><dd>−{formatCurrency(bill.other_deductions)}</dd></div>
            {/if}
            <div class="flex justify-between pt-2 border-t border-gray-200 font-semibold text-base">
              <dt>Total Payable</dt>
              <dd class="text-amber-700">{formatCurrency(bill.total_amount)}</dd>
            </div>
          </dl>
        </Card>

        <!-- Payment info if paid -->
        {#if bill.status === 'paid' || bill.payment_date}
          <Card title="Payment Details" class="col-span-2">
            <dl class="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Payment Date</dt><dd class="mt-0.5">{formatDate(bill.payment_date)}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Mode</dt><dd class="mt-0.5 uppercase">{bill.payment_mode || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Reference</dt><dd class="font-mono mt-0.5">{bill.payment_reference || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Bank</dt><dd class="mt-0.5">{bill.bank_name || '—'}</dd></div>
              {#if bill.approved_by_name}
                <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Approved By</dt><dd class="mt-0.5">{bill.approved_by_name}</dd></div>
                <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Approved At</dt><dd class="mt-0.5">{formatDate(bill.approved_at)}</dd></div>
              {/if}
            </dl>
          </Card>
        {/if}

        <!-- Document upload -->
        <Card title="Document" class="col-span-3">
          <FileUpload
            label="Bill Scan"
            fileKey={bill?.drive_file_id}
            uploadUrl={`/api/v1/bills/${id}/upload`}
            deleteUrl={bill?.drive_file_id ? `/api/v1/bills/${id}/file` : null}
            onuploaded={onBillFileUploaded}
            ondeleted={onBillFileDeleted}
          />
        </Card>

        <p class="col-span-3 text-xs text-gray-400">
          Created by {bill.created_by_name || '—'} on {formatDate(bill.created_at)} · Updated {formatDate(bill.updated_at)}
        </p>
      </div>

    {:else if activeTab === 'notes'}
      <div class="max-w-2xl">
        <NoteThread entityType="bill" entityId={id} />
      </div>
    {/if}
  </div>

  <!-- Approve dialog -->
  <Modal bind:open={approveOpen} title="Approve Bill" size="sm">
    <p class="text-sm text-gray-600">Approve bill <strong>{bill.bill_number}</strong> for <strong>{formatCurrency(bill.total_amount)}</strong>?</p>
    {#snippet footer()}
      <Button variant="secondary" onclick={() => approveOpen = false}>Cancel</Button>
      <Button loading={approving} onclick={handleApprove}>Approve</Button>
    {/snippet}
  </Modal>

  <!-- Mark paid modal -->
  <Modal bind:open={paidOpen} title="Mark Bill as Paid" size="sm">
    <div class="space-y-4">
      <p class="text-sm text-gray-500">Total payable: <strong>{formatCurrency(bill.total_amount)}</strong></p>
      <Input id="payment_date" label="Payment Date" bind:value={paidForm.payment_date} type="date" required />
      <Select id="payment_mode" label="Payment Mode" bind:value={paidForm.payment_mode} options={PAYMENT_MODE_OPTIONS} required placeholder="Select mode..." />
      <Input id="payment_reference" label="Reference / UTR" bind:value={paidForm.payment_reference} />
      <Input id="bank_name" label="Bank Name" bind:value={paidForm.bank_name} />
    </div>
    {#snippet footer()}
      <Button variant="secondary" onclick={() => paidOpen = false}>Cancel</Button>
      <Button loading={paying} onclick={handleMarkPaid}>Mark as Paid</Button>
    {/snippet}
  </Modal>

  <!-- Delete confirm -->
  <ConfirmDialog
    bind:open={deleteOpen}
    title="Delete Bill"
    message="Delete bill {bill.bill_number}? All related notes will also be permanently removed. This cannot be undone."
    confirmLabel="Delete"
    variant="danger"
    onconfirm={handleDelete}
  />
{/if}
