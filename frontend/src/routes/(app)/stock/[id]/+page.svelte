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

  const id = $derived($pageStore.params.id);

  let item = $state(null);
  let loading = $state(true);
  let activeTab = $state('details');

  let transactions = $state([]);
  let txTotal = $state(0);
  let txPage = $state(1);
  let txLoading = $state(false);
  const TX_LIMIT = 20;

  let showTxModal = $state(false);
  let txForm = $state({
    transaction_type: 'receipt',
    quantity: '',
    unit_cost: '',
    transaction_date: new Date().toISOString().slice(0, 10),
    reference_number: '',
    remarks: '',
  });
  let txSubmitting = $state(false);

  const TRANSACTION_TYPES = [
    { value: 'receipt', label: 'Receipt (In)', inbound: true },
    { value: 'issue', label: 'Issue (Out)', inbound: false },
    { value: 'transfer_in', label: 'Transfer In', inbound: true },
    { value: 'transfer_out', label: 'Transfer Out', inbound: false },
    { value: 'return', label: 'Return (In)', inbound: true },
    { value: 'adjustment', label: 'Adjustment', inbound: true },
    { value: 'write_off', label: 'Write Off (Out)', inbound: false },
  ];

  function txBadgeVariant(type) {
    const inbound = ['receipt', 'transfer_in', 'return', 'adjustment'];
    return inbound.includes(type) ? 'success' : 'danger';
  }

  function formatCurrency(val) {
    if (val == null) return '—';
    return '₹' + Number(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function isLowStock() {
    if (!item) return false;
    return Number(item.reorder_level) > 0 && Number(item.current_stock) <= Number(item.reorder_level);
  }

  async function loadItem() {
    loading = true;
    try {
      const res = await api.get(`/stock/${id}`);
      item = res.data;
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to load item');
      goto('/stock');
    } finally {
      loading = false;
    }
  }

  async function loadTransactions() {
    txLoading = true;
    try {
      const res = await api.get(`/stock/${id}/transactions`, { params: { page: txPage, limit: TX_LIMIT } });
      transactions = res.data;
      txTotal = res.pagination.total;
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to load transactions');
    } finally {
      txLoading = false;
    }
  }

  $effect(() => {
    if (id) {
      loadItem();
      loadTransactions();
    }
  });

  function onTxPageChange(p) { txPage = p; loadTransactions(); }

  async function submitTransaction() {
    txSubmitting = true;
    try {
      const payload = {
        stock_item_id: id,
        transaction_type: txForm.transaction_type,
        quantity: Number(txForm.quantity),
        transaction_date: txForm.transaction_date,
      };
      if (txForm.unit_cost) payload.unit_cost = Number(txForm.unit_cost);
      if (txForm.reference_number) payload.reference_number = txForm.reference_number;
      if (txForm.remarks) payload.remarks = txForm.remarks;

      await api.post('/stock/transactions', payload);
      toast.success('Transaction recorded');
      showTxModal = false;
      txForm = { transaction_type: 'receipt', quantity: '', unit_cost: '', transaction_date: new Date().toISOString().slice(0, 10), reference_number: '', remarks: '' };
      await Promise.all([loadItem(), loadTransactions()]);
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to record transaction');
    } finally {
      txSubmitting = false;
    }
  }
</script>

{#if loading}
  <div class="flex justify-center py-24"><Spinner /></div>
{:else if item}
  <div class="space-y-4">
    <div class="flex items-center gap-3">
      <button onclick={() => goto('/stock')} class="text-gray-400 hover:text-gray-600 transition-colors">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
        </svg>
      </button>
      <div>
        <h2 class="text-xl font-bold text-gray-900">{item.name}</h2>
        <p class="text-sm text-gray-500 font-mono">{item.item_code}</p>
      </div>
      <div class="ml-auto flex items-center gap-2">
        <Badge variant={item.is_active ? 'success' : 'neutral'} value={item.is_active ? 'Active' : 'Inactive'} />
        <button
          onclick={() => { activeTab = 'transactions'; showTxModal = true; }}
          class="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-lg transition-colors"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          Add Transaction
        </button>
      </div>
    </div>

    <div class="border-b border-gray-200">
      <nav class="flex gap-1">
        {#each [{ id: 'details', label: 'Details' }, { id: 'transactions', label: `Transactions (${txTotal})` }] as tab}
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
      <div class="bg-white rounded-xl border border-gray-200 p-6">
        <div class="grid grid-cols-2 md:grid-cols-3 gap-6">
          <div>
            <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Category</p>
            <p class="mt-1 text-sm text-gray-900 capitalize">{item.category}</p>
          </div>
          {#if item.sub_category}
            <div>
              <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Sub-Category</p>
              <p class="mt-1 text-sm text-gray-900">{item.sub_category}</p>
            </div>
          {/if}
          {#if item.brand}
            <div>
              <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Brand</p>
              <p class="mt-1 text-sm text-gray-900">{item.brand}</p>
            </div>
          {/if}
          <div>
            <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Unit</p>
            <p class="mt-1 text-sm text-gray-900">{item.unit}</p>
          </div>
          <div>
            <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Unit Cost</p>
            <p class="mt-1 text-sm text-gray-900">{formatCurrency(item.unit_cost)}</p>
          </div>
          <div>
            <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Current Stock</p>
            <p class="mt-1 text-sm font-semibold {isLowStock() ? 'text-red-600' : 'text-gray-900'}">
              {item.current_stock} {item.unit}
              {#if isLowStock()}<span class="text-xs font-normal ml-1">(Low)</span>{/if}
            </p>
          </div>
          <div>
            <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Reorder Level</p>
            <p class="mt-1 text-sm text-gray-900">{item.reorder_level || '—'} {item.reorder_level ? item.unit : ''}</p>
          </div>
          {#if item.max_stock_level}
            <div>
              <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Max Stock Level</p>
              <p class="mt-1 text-sm text-gray-900">{item.max_stock_level} {item.unit}</p>
            </div>
          {/if}
          {#if item.storage_location}
            <div>
              <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Storage Location</p>
              <p class="mt-1 text-sm text-gray-900">{item.storage_location}</p>
            </div>
          {/if}
          {#if item.hsn_code}
            <div>
              <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">HSN Code</p>
              <p class="mt-1 text-sm font-mono text-gray-900">{item.hsn_code}</p>
            </div>
          {/if}
          {#if item.cgst_rate || item.sgst_rate || item.igst_rate}
            <div>
              <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">GST Rates</p>
              <p class="mt-1 text-sm text-gray-900">
                CGST {item.cgst_rate}% / SGST {item.sgst_rate}% / IGST {item.igst_rate}%
              </p>
            </div>
          {/if}
          {#if item.preferred_vendor_name}
            <div>
              <p class="text-xs font-medium text-gray-500 uppercase tracking-wide">Preferred Vendor</p>
              <p class="mt-1 text-sm text-gray-900">{item.preferred_vendor_name}</p>
            </div>
          {/if}
        </div>
        {#if item.description}
          <div class="mt-6 pt-6 border-t border-gray-100">
            <p class="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">Description</p>
            <p class="text-sm text-gray-700">{item.description}</p>
          </div>
        {/if}
      </div>
    {/if}

    {#if activeTab === 'transactions'}
      <div class="space-y-3">
        <div class="flex justify-end">
          <button
            onclick={() => showTxModal = true}
            class="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-lg transition-colors"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
            </svg>
            Add Transaction
          </button>
        </div>

        <div class="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {#if txLoading}
            <div class="flex justify-center py-12"><Spinner /></div>
          {:else if transactions.length === 0}
            <div class="text-center py-12 text-gray-500 text-sm">No transactions yet</div>
          {:else}
            <div class="overflow-x-auto">
              <table class="w-full text-sm">
                <thead>
                  <tr class="border-b border-gray-100 bg-gray-50">
                    <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Date</th>
                    <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Type</th>
                    <th class="text-right px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Quantity</th>
                    <th class="text-right px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Unit Cost</th>
                    <th class="text-right px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Total Value</th>
                    <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Reference</th>
                    <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Remarks</th>
                    <th class="text-left px-4 py-3 font-medium text-gray-500 text-xs uppercase tracking-wide">Recorded By</th>
                  </tr>
                </thead>
                <tbody>
                  {#each transactions as tx (tx.id)}
                    <tr class="border-b border-gray-50">
                      <td class="px-4 py-3 text-gray-600">{formatDate(tx.transaction_date)}</td>
                      <td class="px-4 py-3">
                        <Badge variant={txBadgeVariant(tx.transaction_type)} value={tx.transaction_type} />
                      </td>
                      <td class="px-4 py-3 text-right font-medium text-gray-900">{tx.quantity}</td>
                      <td class="px-4 py-3 text-right text-gray-600">{formatCurrency(tx.unit_cost)}</td>
                      <td class="px-4 py-3 text-right text-gray-900">{formatCurrency(tx.total_value)}</td>
                      <td class="px-4 py-3 font-mono text-xs text-gray-500">{tx.reference_number || '—'}</td>
                      <td class="px-4 py-3 text-gray-600 max-w-xs truncate">{tx.remarks || '—'}</td>
                      <td class="px-4 py-3 text-gray-500">{tx.created_by_name || '—'}</td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
            <div class="px-4 py-3 border-t border-gray-100">
              <Pagination total={txTotal} page={txPage} limit={TX_LIMIT} onchange={onTxPageChange} />
            </div>
          {/if}
        </div>
      </div>
    {/if}
  </div>

  <Modal bind:open={showTxModal} title="Add Stock Transaction">
      <form onsubmit={(e) => { e.preventDefault(); submitTransaction(); }} class="space-y-4">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Transaction Type</label>
          <select bind:value={txForm.transaction_type} class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500">
            {#each TRANSACTION_TYPES as opt}
              <option value={opt.value}>{opt.label}</option>
            {/each}
          </select>
        </div>
        <div class="grid grid-cols-2 gap-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Quantity *</label>
            <input type="number" step="0.0001" min="0.0001" bind:value={txForm.quantity} required
              class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500" />
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Unit Cost</label>
            <input type="number" step="0.01" min="0" bind:value={txForm.unit_cost}
              class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500" />
          </div>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Date *</label>
          <input type="date" bind:value={txForm.transaction_date} required
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Reference Number</label>
          <input type="text" bind:value={txForm.reference_number} placeholder="Challan / GRN number"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Remarks</label>
          <textarea bind:value={txForm.remarks} rows="2"
            class="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none"></textarea>
        </div>
        <div class="flex justify-end gap-3 pt-2">
          <button type="button" onclick={() => showTxModal = false}
            class="px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50">
            Cancel
          </button>
          <button type="submit" disabled={txSubmitting}
            class="px-4 py-2 text-sm font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-lg disabled:opacity-50">
            {txSubmitting ? 'Saving…' : 'Save Transaction'}
          </button>
        </div>
      </form>
    </Modal>
{/if}
