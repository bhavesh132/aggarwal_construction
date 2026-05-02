<script>
  import { page } from '$app/stores';
  import { goto } from '$app/navigation';
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import { user } from '$lib/stores/auth.js';
  import { formatDate, formatVendorType } from '$lib/utils/format.js';
  import Badge from '$lib/components/ui/Badge.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Select from '$lib/components/ui/Select.svelte';
  import Textarea from '$lib/components/ui/Textarea.svelte';
  import Card from '$lib/components/ui/Card.svelte';
  import ConfirmDialog from '$lib/components/ui/ConfirmDialog.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import NoteThread from '$lib/components/NoteThread.svelte';

  const VENDOR_TYPE_OPTIONS = [
    { value: 'supplier', label: 'Supplier' },
    { value: 'subcontractor', label: 'Subcontractor' },
    { value: 'labour_contractor', label: 'Labour Contractor' },
    { value: 'equipment_provider', label: 'Equipment Provider' },
    { value: 'consultant', label: 'Consultant' },
    { value: 'service_provider', label: 'Service Provider' },
    { value: 'transporter', label: 'Transporter' },
    { value: 'other', label: 'Other' },
  ];

  const MSME_CATEGORY_OPTIONS = [
    { value: 'micro', label: 'Micro' },
    { value: 'small', label: 'Small' },
    { value: 'medium', label: 'Medium' },
  ];

  let id = $derived($page.params.id);
  let vendor = $state(null);
  let loading = $state(true);
  let activeTab = $state('details');
  let editMode = $state(false);
  let form = $state({});
  let saving = $state(false);
  let errors = $state({});
  let confirmDelete = $state(false);

  async function loadVendor() {
    loading = true;
    try {
      const res = await api.get(`/vendors/${id}`);
      vendor = res.data;
      form = { ...vendor };
    } catch (err) {
      toast.error(err?.error?.message || 'Failed to load vendor');
      goto('/vendors');
    } finally {
      loading = false;
    }
  }

  $effect(() => { if (id) loadVendor(); });

  async function handleSave(e) {
    e.preventDefault();
    saving = true;
    errors = {};
    try {
      const payload = { ...form };
      Object.keys(payload).forEach((k) => {
        if (typeof payload[k] === 'string' && !payload[k]) payload[k] = null;
      });
      const res = await api.patch(`/vendors/${id}`, payload);
      vendor = res.data;
      form = { ...vendor };
      editMode = false;
      toast.success('Vendor updated');
    } catch (err) {
      if (err?.error?.fields) errors = err.error.fields;
      toast.error(err?.error?.message || 'Failed to update vendor');
    } finally {
      saving = false;
    }
  }

  async function handleDelete() {
    await api.delete(`/vendors/${id}`);
    toast.success('Vendor deleted');
    goto('/vendors');
  }
</script>

{#if loading}
  <div class="flex justify-center py-16"><Spinner /></div>
{:else if vendor}
  <div class="space-y-4">
    <!-- Header -->
    <div class="flex items-start justify-between gap-4">
      <div class="flex items-center gap-3">
        <a href="/vendors" class="text-gray-400 hover:text-gray-600">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
          </svg>
        </a>
        <div>
          <div class="flex items-center gap-2 flex-wrap">
            <h2 class="text-xl font-bold text-gray-900">{vendor.name}</h2>
            <Badge variant="neutral" value={formatVendorType(vendor.vendor_type)} />
          </div>
          <p class="text-sm text-gray-500 font-mono mt-0.5">{vendor.vendor_code}</p>
        </div>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        {#if !editMode}
          <Button variant="secondary" onclick={() => { editMode = true; form = { ...vendor }; errors = {}; }}>Edit</Button>
          {#if $user?.role === 'admin'}
            <Button variant="danger" onclick={() => confirmDelete = true}>Delete</Button>
          {/if}
        {:else}
          <Button variant="secondary" onclick={() => { editMode = false; errors = {}; }}>Cancel</Button>
          <Button loading={saving} onclick={handleSave}>Save Changes</Button>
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

    <!-- Details tab -->
    {#if activeTab === 'details'}
      {#if editMode}
        <form onsubmit={handleSave} class="space-y-5 max-w-3xl">
          <Card title="Basic Information">
            <div class="grid grid-cols-2 gap-4">
              <Input id="name" label="Vendor Name" bind:value={form.name} required error={errors.name} class="col-span-2" />
              <Select id="vendor_type" label="Vendor Type" bind:value={form.vendor_type} options={VENDOR_TYPE_OPTIONS} required error={errors.vendor_type} />
              <Input id="trade_name" label="Trade Name" bind:value={form.trade_name} />
            </div>
          </Card>
          <Card title="Contact Details">
            <div class="grid grid-cols-2 gap-4">
              <Input id="contact_person" label="Contact Person" bind:value={form.contact_person} />
              <Input id="phone" label="Phone" bind:value={form.phone} type="tel" />
              <Input id="alternate_phone" label="Alternate Phone" bind:value={form.alternate_phone} type="tel" />
              <Input id="email" label="Email" bind:value={form.email} type="email" />
            </div>
          </Card>
          <Card title="Tax & Compliance">
            <div class="grid grid-cols-2 gap-4">
              <Input id="gstin" label="GSTIN" bind:value={form.gstin} />
              <Input id="pan_number" label="PAN Number" bind:value={form.pan_number} />
              <div class="col-span-2">
                <label class="flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer">
                  <input type="checkbox" bind:checked={form.msme_registered} class="rounded" />
                  MSME Registered
                </label>
              </div>
              {#if form.msme_registered}
                <Input id="msme_number" label="MSME Number" bind:value={form.msme_number} />
                <Select id="msme_category" label="MSME Category" bind:value={form.msme_category} options={MSME_CATEGORY_OPTIONS} placeholder="Select..." />
              {/if}
            </div>
          </Card>
          <Card title="Address">
            <div class="grid grid-cols-2 gap-4">
              <Input id="address_line1" label="Address Line 1" bind:value={form.address_line1} class="col-span-2" />
              <Input id="address_line2" label="Address Line 2" bind:value={form.address_line2} class="col-span-2" />
              <Input id="city" label="City" bind:value={form.city} />
              <Input id="state_val" label="State" bind:value={form.state} />
              <Input id="pincode" label="Pincode" bind:value={form.pincode} />
            </div>
          </Card>
          <Card title="Banking">
            <div class="grid grid-cols-2 gap-4">
              <Input id="bank_name" label="Bank Name" bind:value={form.bank_name} />
              <Input id="bank_account_number" label="Account Number" bind:value={form.bank_account_number} />
              <Input id="bank_ifsc" label="IFSC Code" bind:value={form.bank_ifsc} />
              <Input id="bank_branch" label="Branch" bind:value={form.bank_branch} />
              <Input id="payment_terms_days" label="Payment Terms (Days)" bind:value={form.payment_terms_days} type="number" />
            </div>
          </Card>
          <Card title="Notes">
            <Textarea id="notes" bind:value={form.notes} rows={3} />
          </Card>
        </form>
      {:else}
        <!-- Read-only view -->
        <div class="grid grid-cols-3 gap-5 max-w-5xl">
          <Card title="Basic Information" class="col-span-2">
            <dl class="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Name</dt><dd class="font-medium mt-0.5">{vendor.name}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Trade Name</dt><dd class="mt-0.5">{vendor.trade_name || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Type</dt><dd class="mt-0.5">{formatVendorType(vendor.vendor_type)}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Payment Terms</dt><dd class="mt-0.5">{vendor.payment_terms_days || 30} days</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">GSTIN</dt><dd class="font-mono mt-0.5">{vendor.gstin || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">PAN</dt><dd class="font-mono mt-0.5">{vendor.pan_number || '—'}</dd></div>
              <div>
                <dt class="text-gray-400 text-xs uppercase tracking-wide">MSME</dt>
                <dd class="mt-0.5">
                  {#if vendor.msme_registered}
                    <span class="text-green-600 font-medium">{vendor.msme_category ? vendor.msme_category.charAt(0).toUpperCase() + vendor.msme_category.slice(1) : 'Registered'}</span>
                    {#if vendor.msme_number}<span class="text-gray-400 ml-1 font-mono text-xs">({vendor.msme_number})</span>{/if}
                  {:else}
                    <span class="text-gray-400">Not registered</span>
                  {/if}
                </dd>
              </div>
            </dl>
          </Card>

          <Card title="Contact">
            <dl class="space-y-3 text-sm">
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Contact Person</dt><dd class="font-medium mt-0.5">{vendor.contact_person || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Phone</dt><dd class="mt-0.5">{vendor.phone || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Alternate</dt><dd class="mt-0.5">{vendor.alternate_phone || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Email</dt><dd class="mt-0.5 break-all">{vendor.email || '—'}</dd></div>
            </dl>
          </Card>

          <Card title="Address">
            <dl class="text-sm">
              <dt class="text-gray-400 text-xs uppercase tracking-wide">Address</dt>
              <dd class="mt-1">
                {#if vendor.address_line1}
                  <p>{vendor.address_line1}</p>
                  {#if vendor.address_line2}<p>{vendor.address_line2}</p>{/if}
                  <p class="text-gray-500">{[vendor.city, vendor.state, vendor.pincode].filter(Boolean).join(', ')}</p>
                {:else}
                  <span class="text-gray-400">—</span>
                {/if}
              </dd>
            </dl>
          </Card>

          <Card title="Banking Details" class="col-span-2">
            <dl class="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Bank</dt><dd class="mt-0.5">{vendor.bank_name || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Account Number</dt><dd class="font-mono mt-0.5">{vendor.bank_account_number || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">IFSC</dt><dd class="font-mono mt-0.5">{vendor.bank_ifsc || '—'}</dd></div>
              <div><dt class="text-gray-400 text-xs uppercase tracking-wide">Branch</dt><dd class="mt-0.5">{vendor.bank_branch || '—'}</dd></div>
            </dl>
          </Card>

          {#if vendor.notes}
            <Card title="Notes" class="col-span-3">
              <p class="text-sm text-gray-700 whitespace-pre-wrap">{vendor.notes}</p>
            </Card>
          {/if}

          <p class="col-span-3 text-xs text-gray-400">
            Added {formatDate(vendor.created_at)} · Updated {formatDate(vendor.updated_at)}
          </p>
        </div>
      {/if}

    <!-- Notes tab -->
    {:else if activeTab === 'notes'}
      <div class="max-w-2xl">
        <NoteThread entityType="vendor" entityId={id} />
      </div>
    {/if}
  </div>

  <ConfirmDialog
    bind:open={confirmDelete}
    title="Delete Vendor"
    message="Delete {vendor.name}? All related notes will also be permanently removed. This cannot be undone."
    confirmLabel="Delete Vendor"
    variant="danger"
    onconfirm={handleDelete}
  />
{/if}
