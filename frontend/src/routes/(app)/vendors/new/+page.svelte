<script>
  import { goto } from '$app/navigation';
  import api from '$lib/api.js';
  import { toast } from '$lib/stores/toast.js';
  import Button from '$lib/components/ui/Button.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Select from '$lib/components/ui/Select.svelte';
  import Textarea from '$lib/components/ui/Textarea.svelte';
  import Card from '$lib/components/ui/Card.svelte';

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

  let form = $state({
    name: '',
    vendor_type: '',
    trade_name: '',
    contact_person: '',
    phone: '',
    alternate_phone: '',
    email: '',
    gstin: '',
    pan_number: '',
    msme_registered: false,
    msme_number: '',
    msme_category: '',
    address_line1: '',
    address_line2: '',
    city: '',
    state: '',
    pincode: '',
    bank_name: '',
    bank_account_number: '',
    bank_ifsc: '',
    bank_branch: '',
    payment_terms_days: 30,
    notes: '',
  });

  let loading = $state(false);
  let errors = $state({});

  async function handleSubmit(e) {
    e.preventDefault();
    loading = true;
    errors = {};
    try {
      const payload = { ...form };
      if (!payload.msme_registered) {
        payload.msme_number = null;
        payload.msme_category = null;
      }
      Object.keys(payload).forEach((k) => {
        if (typeof payload[k] === 'string' && !payload[k]) payload[k] = null;
      });
      payload.msme_registered = form.msme_registered;
      payload.payment_terms_days = form.payment_terms_days || null;

      const res = await api.post('/vendors', payload);
      toast.success('Vendor created successfully');
      goto(`/vendors/${res.data.id}`);
    } catch (err) {
      if (err?.error?.fields) errors = err.error.fields;
      toast.error(err?.error?.message || 'Failed to create vendor');
    } finally {
      loading = false;
    }
  }
</script>

<div class="max-w-3xl space-y-6">
  <div class="flex items-center gap-3">
    <a href="/vendors" class="text-gray-400 hover:text-gray-600">
      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
      </svg>
    </a>
    <h2 class="text-xl font-bold text-gray-900">Add Vendor</h2>
  </div>

  <form onsubmit={handleSubmit} class="space-y-5">
    <Card title="Basic Information">
      <div class="grid grid-cols-2 gap-4">
        <Input id="name" label="Vendor Name" bind:value={form.name} required error={errors.name} class="col-span-2" />
        <Select id="vendor_type" label="Vendor Type" bind:value={form.vendor_type} options={VENDOR_TYPE_OPTIONS} required placeholder="Select type..." error={errors.vendor_type} />
        <Input id="trade_name" label="Trade Name" bind:value={form.trade_name} placeholder="Optional" />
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
        <Input id="gstin" label="GSTIN" bind:value={form.gstin} placeholder="22AAAAA0000A1Z5" error={errors.gstin} />
        <Input id="pan_number" label="PAN Number" bind:value={form.pan_number} placeholder="AAAAA0000A" />
        <div class="col-span-2">
          <label class="flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer">
            <input type="checkbox" bind:checked={form.msme_registered} class="rounded" />
            MSME Registered
          </label>
        </div>
        {#if form.msme_registered}
          <Input id="msme_number" label="MSME / Udyam Number" bind:value={form.msme_number} />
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
        <Input id="pincode" label="Pincode" bind:value={form.pincode} placeholder="6 digits" />
      </div>
    </Card>

    <Card title="Banking Details">
      <div class="grid grid-cols-2 gap-4">
        <Input id="bank_name" label="Bank Name" bind:value={form.bank_name} />
        <Input id="bank_account_number" label="Account Number" bind:value={form.bank_account_number} />
        <Input id="bank_ifsc" label="IFSC Code" bind:value={form.bank_ifsc} placeholder="SBIN0001234" />
        <Input id="bank_branch" label="Branch" bind:value={form.bank_branch} />
        <Input id="payment_terms_days" label="Payment Terms (Days)" bind:value={form.payment_terms_days} type="number" />
      </div>
    </Card>

    <Card title="Notes">
      <Textarea id="notes" bind:value={form.notes} placeholder="Any additional notes about this vendor..." rows={3} />
    </Card>

    <div class="flex justify-end gap-3">
      <Button variant="secondary" onclick={() => goto('/vendors')}>Cancel</Button>
      <Button type="submit" {loading}>Create Vendor</Button>
    </div>
  </form>
</div>
